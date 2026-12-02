import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { publicConfig } from './server-api.js';

const assets = {
  'index.html':'text/html',
  'src/styles.css':'text/css',
  'src/app.js':'text/javascript',
  'src/data.js':'text/javascript'
};

export async function demoAsset(name) {
  if (!Object.hasOwn(assets, name) || !(await publicConfig()).demo) return new Response(null,{ status:404 });
  const cwd = process.cwd();
  const root = existsSync(resolve(cwd, 'demo/index.html')) ? cwd : resolve(cwd, 'frontend');
  const content = await readFile(resolve(root, 'demo', name));
  return new Response(content, { headers:{ 'Content-Type':assets[name] + '; charset=utf-8', 'Cache-Control':'no-store' } });
}
