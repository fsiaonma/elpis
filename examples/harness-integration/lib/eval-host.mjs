import { createRequire } from 'node:module';
import path from 'node:path';

const lab = process.env.HARNESS_LAB;
if (!lab || !process.env.EVAL_DATA_DIR) {
  process.exit(1);
}
const root = path.join(lab, 'elpis-eval');
process.chdir(root);
process.env.IP = '127.0.0.1';
process.env.PORT = '0';
process.env._ENV = 'test';
const req = createRequire(path.join(root, 'package.json'));
const write = process.stdout.write.bind(process.stdout);
process.stdout.write = () => true;
let app;
try {
  app = await req('@fsiaonma/elpis').serverStart({ name: 'Elpis Eval' });
} finally {
  process.stdout.write = write;
}
try {
  createRequire(req.resolve('@fsiaonma/elpis'))('log4js').configure({
    appenders: { console: { type: 'console' } },
    categories: { default: { appenders: ['console'], level: 'off' } },
  });
} catch {
  // Keep host output limited to the ready line.
}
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
