const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');

const workspace = resolve(__dirname, '../..');

function mysqlOptions(uri, caFile = process.env.HOPER_MYSQL_CA_FILE) {
  const url = new URL(uri);
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (!caFile && !local) throw new Error('Set HOPER_MYSQL_CA_FILE for a non-local MySQL connection.');
  const ssl = caFile ? {
    ca: readFileSync(resolve(workspace, caFile), 'utf8'),
    rejectUnauthorized: true,
    // An isolated local server uses its own CA and the generated default server name.
    verifyIdentity: !local,
  } : undefined;
  return { uri, ssl, connectTimeout: 5000 };
}

module.exports = { mysqlOptions };
