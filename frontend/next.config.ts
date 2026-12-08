import type { NextConfig } from 'next';

const api = process.env.HOPER_API_URL ?? 'http://127.0.0.1:4000';
const config: NextConfig = {
  async rewrites() {
    return [
      { source: '/api/v1/:path*', destination: api + '/api/v1/:path*' },
      { source: '/api/v2/:path*', destination: api + '/api/v2/:path*' },
    ];
  },
};

export default config;
