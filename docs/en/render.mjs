import { readerHeader } from '../site/render.mjs';
import { readFile, writeFile } from 'node:fs/promises';

const load = file => readFile(new URL(file, import.meta.url), 'utf8');
const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export async function buildEnglish(bundle, version, preview, siteStyle) {
  const style = await load('guide.css');
  const script = await load('guide.js');
  const template = await load('guide.html.in');
  const chapters = [...template.matchAll(/<article id="([\w./-]+)" data-title="([^"]+)">/g)];
  const ids = chapters.map(m => m[1]);
  if (!ids.length || new Set(ids).size !== ids.length || ids.some(id => !bundle[id])) {
    throw new Error('English guide has a missing or duplicate counterpart');
  }
  const nav = chapters.map(([, id, title]) => `<a href="#${id}">${escape(title)}</a>`).join('\n');
  const html = template.replace('{{version}}', version + (preview ? ' preview' : ''))
    .replace('{{siteStyle}}', siteStyle)
    .replace('{{header}}', () => readerHeader(true))
    .replace('{{nav}}', nav)
    .replace(/\{\{([\w./-]+):(\d+):(\w+)\}\}/g, (_, path, index, lang) => {
      const source = bundle[path + '.md'];
      const block = [...source.matchAll(/^\`\`\`(\w+)\n([\s\S]*?)^\`\`\`$/gm)][Number(index)];
      if (!block || block[1] !== lang) throw new Error('Check English example ' + path + ' ' + index);
      return '<pre><code>' + escape(block[2].trimEnd()) + '</code></pre>';
    })
    .replace('{{style}}', () => style)
    .replace('{{script}}', () => script);
  await writeFile(new URL('index.html', import.meta.url), html);
  return ids;
}
