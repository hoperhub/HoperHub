export const homeFor = role => ({ teacher:'/teacher', parent:'/parent' }[role] || '/hub');

export async function api(endpoint, { method = 'GET', body, key } = {}) {
  const headers = {};
  if (method !== 'GET') headers['Content-Type'] = 'application/json';
  if (key) headers['Idempotency-Key'] = key;
  const response = await fetch('/api/v1' + endpoint, {
    method, headers, body:method === 'GET' ? undefined : JSON.stringify(body || {})
  });
  const payload = await response.json();
  if (!response.ok) throw Object.assign(new Error(payload.message), { code:payload.code });
  return payload;
}

export const uniq = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
