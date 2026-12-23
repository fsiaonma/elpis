import path from 'node:path';
import { pathToFileURL } from 'node:url';

const lab = process.env.HARNESS_LAB;
if (!lab || !process.env.DATABASE_PATH) {
  process.exit(1);
}
process.chdir(path.join(lab, 'elpis-observe'));
const { createApp } = await import(pathToFileURL(path.join(lab, 'elpis-observe/server/dist/src/bootstrap.js')).href);
const app = await createApp(undefined, { logger: false });
await app.listen(0, '127.0.0.1');
const address = app.getHttpServer().address();
if (!address || address.address !== '127.0.0.1') {
  await app.close();
  process.exit(1);
}
process.stdout.write(`${JSON.stringify({ address: address.address, port: address.port })}\n`);
const shutdown = async () => {
  try { await app.close(); } catch { /* ignore */ }
  process.exit(0);
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
