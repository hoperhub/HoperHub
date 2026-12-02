import { createApp } from './index.js';
import { loadLocalEnv } from './db.js';
import { serveFrontend } from './web-process.js';

loadLocalEnv();
const demo = process.argv.includes('--demo');
if (demo && !process.env.HOPER_DEMO_PASSWORD) throw new Error('Set HOPER_DEMO_PASSWORD before starting the demo.');
const host = process.env.HOPER_HOST || '127.0.0.1';
if (demo && !['127.0.0.1','localhost','::1'].includes(host)) throw new Error('The demo binds to loopback only.');
const port = Number(process.env.PORT || 3000);
const backendPort = Number(process.env.HOPER_BACKEND_PORT || 4000);
const localOrigin = 'http://' + (host.includes(':') ? '[' + host + ']' : host) + ':' + port;
const origin = process.env.HOPER_ORIGIN || localOrigin;
const app = await createApp({
  demo, origin, secure:origin.startsWith('https:'),
  adminEmail:process.env.HOPER_ADMIN_EMAIL, adminPassword:process.env.HOPER_ADMIN_PASSWORD
});
try {
  await app.listen(backendPort, '127.0.0.1');
  const apiUrl = await app.getUrl();
  console.log('NestJS API: ' + apiUrl);
  await serveFrontend({ apiUrl, host, port, dev:demo });
} finally {
  await app.close();
}
