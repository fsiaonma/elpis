// Run only inside replay's temporary Radar checkout. No real feed or model.
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
async function create() {
  const root = fs.mkdtempSync(path.resolve('test-feed-'));
  const seed = path.join(root,'seed');
  fs.mkdirSync(seed);
  fs.writeFileSync(path.join(seed,'curated.json'),'[]');
  const { makePages } = await import(pathToFileURL(path.resolve('scripts/pages.mjs')).href);
  const options = { seed, dir:path.join(root,'work'), out:path.resolve('site-fixture'),
    now:Date.parse('2026-12-16T00:00:00+08:00') };
  if (fs.existsSync(options.out)) throw Error('Refuse to overwrite an existing site');
  await makePages({ ...options, collector: async () => ({
    items:[{title:'Fixture news',url:'https://example.org/story',sourceId:'deepseek',
      publishedAt:'2026-12-15',summary:'One sample story'}],
    status:[{id:'deepseek',ok:true,count:1}]
  }) });
  await makePages({ ...options, offline:true });
}
create().catch(error => { console.error(error); process.exitCode=1; });
