// Read an OSV npm/all.zip snapshot locally. This script never connects or extracts files.
const { spawnSync } = require('node:child_process');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const semver = require('semver');

function inventory({ packages }) {
  const rows = [];
  for (const [path, entry] of Object.entries(packages)) {
    if (!path) continue;
    if (path === 'node_modules/@fsiaonma/elpis' && entry.resolved?.startsWith('file:vendor/')) continue;
    const url = new URL(entry.resolved);
    assert.ok(url.protocol === 'https:' && ['registry.npmjs.org', 'registry.npmmirror.com'].includes(url.host));
    const name = entry.name || path.split('node_modules/').at(-1);
    assert.ok(semver.valid(entry.version));
    assert.match(entry.integrity, /^sha512-[A-Za-z0-9+/]{86}==$/);
    rows.push({ name, version: entry.version, dev: !!entry.dev });
  }
  return rows;
}

function matches(version, { versions = [], ranges = [] }) {
  if (versions.includes(version)) return true;
  assert.ok(ranges.length || versions.length);
  for (const { type, events } of ranges) {
    if (type !== 'SEMVER') {
      assert.ok(versions.length, 'unresolved range ' + type);
      continue;
    }
    let start = null;
    for (const e of events) {
      if (e.introduced !== undefined) {
        assert.equal(start, null);
        start = e.introduced;
        continue;
      }
      assert.notEqual(start, null);
      const bound = e.fixed || e.limit || e.last_affected;
      assert.ok(bound);
      if ((start === '0' || semver.gte(version, start)) &&
          (bound === '*' || (e.last_affected ? semver.lte(version, bound) : semver.lt(version, bound)))) return true;
      start = null;
    }
    if (start !== null && (start === '0' || semver.gte(version, start))) return true;
  }
  return false;
}

function scan(file, locks) {
  assert.ok(locks.length);
  const inputs = locks.map(lock => inventory(JSON.parse(fs.readFileSync(lock, 'utf8'))));
  const names = [...new Set(inputs.flat().map(x => x.name))];
  const filter = `
import sys, json, zipfile, hashlib
names=set(json.load(sys.stdin))
found={}
with open(sys.argv[1],'rb') as f:
  digest=hashlib.sha256(f.read()).hexdigest()
with zipfile.ZipFile(sys.argv[1]) as z:
  count=0
  for item in z.infolist():
    if not item.filename.endswith('.json'): continue
    if item.file_size>16*1024*1024: raise ValueError('oversize')
    row=json.loads(z.read(item))
    count+=1
    if row.get('withdrawn'): continue
    for a in row.get('affected', []):
      p=a.get('package',{})
      if p.get('ecosystem')!='npm' or p.get('name') not in names: continue
      found.setdefault(p['name'],[]).append(dict(id=row['id'],ranges=a.get('ranges',[]),versions=a.get('versions',[])))
  if count==0: raise ValueError('empty archive')
print(json.dumps(dict(sha256=digest,count=count,found=found)))
`;
  const result = spawnSync('python3', ['-c', filter, file], {
    input: JSON.stringify(names), encoding: 'utf8', maxBuffer: 32 * 1024 * 1024
  });
  if (result.status !== 0) throw result.error || Error(result.stderr);
  const { sha256, count, found } = JSON.parse(result.stdout);
  return { sha256, records: count, locks: inputs.map(entries => {
    const hits = [];
    for (const entry of entries) {
      for (const item of found[entry.name] || []) {
        if (matches(entry.version, item)) hits.push({ ...entry, id: item.id });
      }
    }
    return { registryEntries: entries.length, production: entries.filter(e => !e.dev).length, hits };
  }) };
}

module.exports = { inventory, matches };
if (require.main === module) console.log(JSON.stringify(scan(process.argv[2], process.argv.slice(3)), null, 2));
