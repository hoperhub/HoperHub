import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const frontend = fileURLToPath(new URL('../frontend/', import.meta.url));

export async function serveFrontend({ apiUrl, host, port, dev, distDir }) {
  const child = spawn(process.execPath, [
    require.resolve('next/dist/bin/next'), dev ? 'dev' : 'start',
    '--hostname', host, '--port', String(port)
  ], {
    cwd:frontend,
    stdio:'inherit',
    env:{ ...process.env, HOPER_BACKEND_URL:apiUrl, ...(distDir ? { HOPER_NEXT_DIST_DIR:distDir } : {}) }
  });
  const stop = () => { if (child.exitCode === null && child.signalCode === null) child.kill(); };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
  try {
    await new Promise((resolve, reject) => {
      child.once('error', reject);
      child.once('exit', (code, signal) => {
        if (code && !signal) reject(new Error('Next.js exited with code ' + code));
        else resolve();
      });
    });
  } finally {
    process.removeListener('SIGINT', stop);
    process.removeListener('SIGTERM', stop);
  }
}
