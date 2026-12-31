// Run from a checkout matching the Pages deployment, with no credentials.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const curl = promisify(execFile);
const { homepage } = require('../../../package.json');
const root = path.resolve(__dirname,'../../../docs');
const read = file => fs.readFileSync(path.join(root,file));
const versions = [...read('index.html').toString().matchAll(/(?:src|href)="\.\/([^"]+\?v=[^"]+)"/g)].map(m=>m[1]);
const targets = [
  '','index.html','applications/','en/home/','en/applications/','en/','read/',
  'sitemap.xml','robots.txt','index.md','guide/quick-start.md','guide/collaboration.md',
  'assets/favicon.svg','vendor/marked-17.0.1.js','site/rings.webp','site/rings-tall.webp',...versions,
  ...fs.readdirSync(path.join(root,'site/previews')).filter(f=>f.endsWith('.webp')).map(f=>'site/previews/'+f)
];
const mismatches = [];
let next = 0;
async function worker() {
  while (next < targets.length) {
    const url = targets[next++];
    const name = url.split('?')[0];
    const expected = read(!name || name.endsWith('/') ? name+'index.html' : name);
    try {
      const {stdout} = await curl('curl',['-q','-fsS','--max-time','30','--retry','2',homepage+url],
        {encoding:'buffer',maxBuffer:5*1024*1024});
      if (!stdout.equals(expected)) throw Error('Content mismatch');
      console.log('OK',url || '/',stdout.length);
    } catch (error) {
      mismatches.push([url,error.message]);
    }
  }
}
Promise.all([worker(),worker(),worker()]).then(()=>{
  console.log(targets.length-mismatches.length+'/'+targets.length,'identical');
  assert.deepEqual(mismatches,[]);
}).catch(error=>{console.error(error);process.exitCode=1;});
