// 使用包外登记的完整性复验已审核的本地文件。不要从待验文件生成预期值。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { candidateArchive } = require('../../../../scripts/compat/candidate-archive');
const { drill } = require('../v3-20/recover.cjs');

function checkArchive(file, pin) {
  const actual = candidateArchive(file);
  assert.equal(pin.name, '@fsiaonma/elpis');
  assert.equal(pin.version, require('../../../../package.json').version);
  assert.equal(actual.version, pin.version);
  assert.equal(actual.integrity, pin.integrity, 'Unexpected archive integrity');
  return actual;
}

if (require.main === module) {
  assert.equal(process.argv.length, 3, 'verify.cjs <reviewed-local-archive.tgz>');
  const pin = require('../v3-1-0.json').archive;
  const source = checkArchive(process.argv[2], pin);
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'ep23-')));
  try {
    const copy = path.join(tmp, 'verified.tgz');
    fs.copyFileSync(source.file, copy, fs.constants.COPYFILE_EXCL);
    const candidate = checkArchive(copy, pin);
    execFileSync(process.execPath, [require.resolve('../../../../scripts/verify-release'), copy], { stdio: 'inherit' });
    console.log(JSON.stringify(drill(tmp, candidate)));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 });
  }
}

module.exports = { checkArchive };
