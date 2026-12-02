import 'server-only';

export const backend = () => process.env.HOPER_BACKEND_URL || 'http://127.0.0.1:4000';

export async function backendGet(path, cookie) {
  return fetch(new URL(path, backend()), {
    cache:'no-store',
    headers:cookie ? { Cookie:cookie } : undefined
  });
}

export async function publicConfig() {
  const response = await backendGet('/api/v1/public/config');
  if (!response.ok) throw new Error('Không tải được cấu hình Hoper Hub.');
  return response.json();
}

export async function proxy(request, path) {
  const url = new URL(path, backend());
  url.search = new URL(request.url).search;
  const headers = new Headers();
  for (const name of ['cookie','content-type','content-length','idempotency-key','origin']) {
    const value = request.headers.get(name);
    if (value !== null) headers.set(name, value);
  }
  const hasBody = request.method !== 'GET' && request.method !== 'HEAD' && request.body !== null;
  try {
    const upstream = await fetch(url, {
      cache:'no-store', redirect:'manual', method:request.method, headers,
      ...(hasBody ? { body:request.body, duplex:'half' } : {})
    });
    const output = new Headers({ 'Cache-Control':'no-store' });
    const contentType = upstream.headers.get('content-type');
    if (contentType) output.set('Content-Type',contentType);
    for (const cookie of upstream.headers.getSetCookie()) output.append('Set-Cookie',cookie);
    return new Response(upstream.body, { status:upstream.status, headers:output });
  } catch {
    return Response.json({ code:'API_UNAVAILABLE', message:'Không kết nối được với API Hoper Hub.' }, { status:502 });
  }
}
