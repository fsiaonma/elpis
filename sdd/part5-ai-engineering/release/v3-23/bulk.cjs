// V3-23 仅本地生成和核对。无网络调用，只接受人工复核过的两份锁。
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const semver = require('semver');
const pin = require('../v3-23-results.json');
const digest = data => createHash('sha256').update(data).digest('hex');

function rows(packages) {
  const list = [];
  for (const [key, p] of Object.entries(packages)) {
    if (!key || p.dev) continue;
    const name = p.name || key.split('node_modules/').pop();
    assert.match(name, /^(?:@[a-z0-9._-]+\/)?[a-z0-9][a-z0-9._-]*$/);
    assert.ok(!p.private && !p.link && !name.startsWith('@fsiaonma/') && name !== 'standalone-consumer');
    assert.ok(semver.valid(p.version) && semver.valid(p.version) === p.version);
    assert.equal(p.resolved, 'https://registry.npmjs.org/' + name + '/-/' + name.split('/').pop() + '-' + p.version + '.tgz');
    assert.match(p.integrity, /^sha512-[A-Za-z0-9+/]{86}==$/);
    list.push([name, p.version]);
  }
  assert.ok(list.length);
  return list;
}

function inventory(bytes, expected, consumer = false) {
  assert.equal(digest(bytes), expected, 'unexpected lock digest');
  const { packages } = JSON.parse(bytes);
  if (consumer) {
    const key = 'node_modules/' + pin.archive.name;
    const own = packages[key];
    assert.equal(own.integrity, pin.archive.integrity);
    assert.equal(own.version, pin.archive.version);
    assert.equal(own.resolved, 'file:vendor/' + pin.archive.filename);
    delete packages[key];
  }
  return rows(packages);
}

function payload(items) {
  const versions = new Map();
  for (const [name, version] of items) {
    if (!versions.has(name)) versions.set(name, new Set());
    versions.get(name).add(version);
  }
  return Object.fromEntries([...versions.keys()].sort().map(name => [name, [...versions.get(name)].sort()]));
}

function inspect(report, items) {
  assert.ok(report && Object.getPrototypeOf(report) === Object.prototype);
  const hits = [];
  const versions = payload(items);
  for (const [name, advisories] of Object.entries(report)) {
    assert.ok(Object.hasOwn(versions, name) && Array.isArray(advisories));
    for (const { id, name: subject, severity, vulnerable_versions: range } of advisories) {
      assert.equal(subject, name);
      assert.ok(Number.isSafeInteger(id) && ['critical', 'high', 'moderate', 'low', 'info'].includes(severity));
      assert.ok(typeof range === 'string' && range.trim() && semver.validRange(range));
      for (const version of versions[name]) {
        if (semver.satisfies(version, range, { includePrerelease: true })) hits.push({ name, version, id, severity });
      }
    }
  }
  return hits;
}

if (require.main === module) {
  const root = path.resolve(__dirname, '../../../..');
  const read = file => fs.readFileSync(path.join(root, file));
  const source = inventory(read('package-lock.json'), pin.sourceLockSha256);
  const consumer = inventory(read('outputs/verification/v3-23/consumer/package-lock.json'), pin.consumerLockSha256, true);
  const all = [...source, ...consumer];
  const body = JSON.stringify(payload(all));
  const summary = list => {
    const groups = Object.values(payload(list));
    return { entries: list.length, names: groups.length, pairs: groups.flat().length };
  };
  const stats = { source: summary(source), consumer: summary(consumer), merged: summary(all), sha256: digest(body) };
  const [action, file, ...extra] = process.argv.slice(2);
  assert.equal(extra.length, 0);
  if (action === 'prepare') {
    fs.writeFileSync(file, body, { flag: 'wx', mode: 0o600 });
  } else {
    assert.equal(action, 'check');
    const bytes = fs.readFileSync(file);
    const report = JSON.parse(bytes);
    inspect(report, all);
    const forLock = list => inspect(Object.fromEntries(Object.entries(report).filter(([name]) =>
      list.some(([key]) => key === name))), list);
    stats.responseSha256 = digest(bytes);
    stats.hits = { source: forLock(source), consumer: forLock(consumer) };
    if (stats.hits.source.length || stats.hits.consumer.length) process.exitCode = 1;
  }
  console.log(JSON.stringify(stats));
}

module.exports = { rows, inventory, payload, inspect };
