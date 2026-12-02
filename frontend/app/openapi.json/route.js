import { proxy } from '../../server-api.js';
export const dynamic = 'force-dynamic';
export const GET = request => proxy(request, '/openapi.json');
