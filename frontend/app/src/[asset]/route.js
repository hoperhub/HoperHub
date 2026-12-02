import { demoAsset } from '../../../demo-assets.js';
export const dynamic = 'force-dynamic';
export async function GET(_request,{ params }) {
  return demoAsset('src/' + (await params).asset);
}
