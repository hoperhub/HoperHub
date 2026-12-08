export function localDatabaseUrl(value = process.env.HOPER_DATABASE_URL) {
  if (process.env.NODE_ENV === 'production' || !value) {
    throw new Error('Set HOPER_DATABASE_URL for a local development or test database.');
  }
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error('HOPER_DATABASE_URL must be a valid URL.');
  }
  if (url.protocol !== 'mysql:'
      || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
      || !['/hoper_dev', '/hoper_test'].includes(url.pathname)
      || url.search || url.hash) {
    throw new Error('Database scripts are limited to local hoper_dev and hoper_test schemas.');
  }
  return value;
}
