const config = {
  distDir: process.env.HOPER_NEXT_DIST_DIR || '.next',
  poweredByHeader: false,
  agentRules: false,
  devIndicators: false,
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key:'X-Content-Type-Options', value:'nosniff' },
        { key:'Referrer-Policy', value:'no-referrer' },
        { key:'X-Frame-Options', value:'DENY' },
        { key:'Content-Security-Policy', value:"frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'" }
      ]
    }];
  }
};
export default config;
