import { proxy } from '../../../../server-api.js';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

async function handle(request, { params }) {
  const { segments } = await params;
  if (segments.some(segment => segment === '.' || segment === '..')) {
    return Response.json({ code:'NOT_FOUND', message:'Không tìm thấy API.' }, { status:404 });
  }
  return proxy(request, '/api/v1/' + segments.map(encodeURIComponent).join('/'));
}

export { handle as GET, handle as HEAD, handle as POST, handle as PUT, handle as PATCH };
