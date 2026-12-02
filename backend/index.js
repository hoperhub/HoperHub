import 'reflect-metadata';
import { Controller, Get, Module, Patch, Post, Put, Req, Res } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase, bootstrap, databaseUrl, loadLocalEnv } from './db.js';
import { createApi, HttpError } from './api.js';

const openApi = JSON.parse(readFileSync(new URL('../docs/openapi.json', import.meta.url), 'utf8'));
const methods = { GET: Get, POST: Post, PATCH: Patch, PUT: Put };

function apiController(api) {
  class HubController {}
  Controller('/api/v1')(HubController);
  for (const [index, route] of api.routes.entries()) {
    const name = 'endpoint' + index;
    const path = route.path.replaceAll(/:[a-z]+/g, (_, offset) => ':value' + offset);
    Object.defineProperty(HubController.prototype, name, {
      configurable: true,
      value: async (request, response) => {
        const url = new URL(request.originalUrl, 'http://localhost');
        const result = await api(request, response, url, route);
        response.status(result.status || 200);
        return result.body;
      }
    });
    const descriptor = Object.getOwnPropertyDescriptor(HubController.prototype, name);
    Req()(HubController.prototype, name, 0);
    Res({ passthrough:true })(HubController.prototype, name, 1);
    methods[route.method](path)(HubController.prototype, name, descriptor);
  }
  return HubController;
}

class ContractController {
  contract() { return openApi; }
}
Controller()(ContractController);
Get('/openapi.json')(ContractController.prototype, 'contract', Object.getOwnPropertyDescriptor(ContractController.prototype, 'contract'));

class ApiErrors {
  catch(error, host) {
    const response = host.switchToHttp().getResponse();
    if (error instanceof HttpError) {
      response.status(error.status).json({ code:error.code, message:error.message });
      return;
    }
    if (error.getStatus?.() === 404) {
      response.status(404).json({ code:'NOT_FOUND', message:'Không tìm thấy API.' });
      return;
    }
    console.error('Request failed:', error.code || error.name);
    response.status(500).json({ code:'SERVER_ERROR', message:'Máy chủ gặp lỗi. Vui lòng thử lại.' });
  }
}

function lifecycle(store, api) {
  let worker;
  let pending;
  return {
    onApplicationBootstrap() {
      worker = setInterval(() => {
        if (pending) return;
        pending = api.tick()
          .catch(error => console.error('Notification worker failed:', error.code || error.name))
          .finally(() => { pending = undefined; });
      }, 60_000);
      worker.unref();
    },
    async onApplicationShutdown() {
      clearInterval(worker);
      await pending;
      await store.close();
    }
  };
}

export async function createApp({ database, demo = false, adminEmail, adminPassword, secure = false, origin } = {}) {
  const store = await openDatabase(database ?? databaseUrl(demo ? 'HOPER_MYSQL_DEMO_URL' : 'HOPER_MYSQL_URL'));
  try {
    await bootstrap(store, { demo, adminEmail, adminPassword });
    const api = createApi(store, { secure, origin, demo });
    class HubModule {}
    Module({
      controllers: [apiController(api), ContractController],
      providers: [{ provide:'HOPER_APPLICATION_LIFECYCLE', useValue:lifecycle(store, api) }]
    })(HubModule);
    const app = await NestFactory.create(HubModule, { bodyParser:false, logger:['error','warn'], abortOnError:false });
    const server = app.getHttpAdapter().getInstance();
    server.enable('case sensitive routing');
    server.enable('strict routing');
    server.disable('x-powered-by');
    app.use((_req, res, next) => {
      res.setHeader('X-Content-Type-Options','nosniff');
      res.setHeader('Referrer-Policy','no-referrer');
      res.setHeader('Cache-Control','no-store');
      next();
    });
    app.useGlobalFilters(new ApiErrors());
    return app;
  } catch (error) {
    await store.close();
    throw error;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  loadLocalEnv();
  const demo = process.argv.includes('--demo');
  if (demo && !process.env.HOPER_DEMO_PASSWORD) throw new Error('Set HOPER_DEMO_PASSWORD before starting the demo.');
  const host = process.env.HOPER_BACKEND_HOST || '127.0.0.1';
  if (demo && !['127.0.0.1','localhost','::1'].includes(host)) throw new Error('The demo binds to loopback only.');
  const port = Number(process.env.HOPER_BACKEND_PORT || 4000);
  const origin = process.env.HOPER_ORIGIN || 'http://127.0.0.1:3000';
  const app = await createApp({
    demo, origin, secure:origin.startsWith('https:'),
    adminEmail:process.env.HOPER_ADMIN_EMAIL, adminPassword:process.env.HOPER_ADMIN_PASSWORD
  });
  app.enableShutdownHooks();
  await app.listen(port, host);
  console.log('NestJS API: ' + await app.getUrl());
}
