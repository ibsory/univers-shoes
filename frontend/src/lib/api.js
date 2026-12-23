export const API_URL = import.meta.env.VITE_API_URL || '/api';

export async function api(route, { method = 'GET', body, token, timeout = 9000 } = {}) {
  let response;
  try {
    response = await fetch(API_URL + route, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: 'Bearer ' + token } : {})
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(timeout)
    });
  } catch {
    throw Object.assign(new Error('Connexion au serveur indisponible.'), { offline: true });
  }
  const result = await response.json().catch(() => null);
  if (!result || !response.ok || !result.success) {
    throw Object.assign(new Error(result?.message || 'Service indisponible.'), {
      status: response.status, offline: !result || response.status === 503
    });
  }
  return result.data;
}
