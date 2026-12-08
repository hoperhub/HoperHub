function parseUrl(value: string, label: string) {
  try {
    return new URL(value);
  } catch {
    throw new Error(label + ' must be a valid URL.');
  }
}

function readConfig() {
  const origin = parseUrl(process.env.HOPER_ORIGIN ?? 'http://localhost:3000', 'HOPER_ORIGIN');
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname);
  if ((!local || process.env.NODE_ENV === 'production') && origin.protocol !== 'https:') {
    throw new Error('HOPER_ORIGIN must use HTTPS outside local development.');
  }
  if (origin.username || origin.password || origin.pathname !== '/' || origin.search || origin.hash
    || !['http:', 'https:'].includes(origin.protocol)) {
    throw new Error('HOPER_ORIGIN must be a bare HTTP origin.');
  }
  const port = Number(process.env.HOPER_API_PORT ?? '4000');
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid HOPER_API_PORT.');
  const csrfSecret = process.env.HOPER_CSRF_SECRET;
  if (!csrfSecret || !/^[0-9a-f]{64}$/i.test(csrfSecret)) {
    throw new Error('Set HOPER_CSRF_SECRET to 32 random bytes encoded as hex.');
  }
  const databaseUrl = process.env.HOPER_DATABASE_URL;
  if (!databaseUrl) throw new Error('Set HOPER_DATABASE_URL.');
  const database = parseUrl(databaseUrl, 'HOPER_DATABASE_URL');
  if (database.protocol !== 'mysql:' || !database.hostname || database.pathname.length < 2) {
    throw new Error('HOPER_DATABASE_URL must identify a MySQL schema.');
  }
  const trialDemo = process.env.HOPER_TRIAL_DEMO === '1';
  if (trialDemo && (!local || process.env.NODE_ENV === 'production'
    || !['localhost', '127.0.0.1', '[::1]'].includes(database.hostname)
    || !['/hoper_dev', '/hoper_test'].includes(database.pathname)
    || database.search || database.hash)) {
    throw new Error('Trial demo requires a local development or test database and origin.');
  }
  return { origin: origin.origin, secure: origin.protocol === 'https:', port, csrfSecret, databaseUrl, trialDemo };
}

export const config = readConfig();
