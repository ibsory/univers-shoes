import { API_URL } from './config.js';

export async function api(route, { method = 'GET', body, token } = {}) {
  let response;
  try {
    response = await fetch(API_URL + route, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: 'Bearer ' + token } : {})
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(8000)
    });
  } catch {
    throw Object.assign(new Error("Connexion au serveur indisponible."), { offline: true });
  }
  const result = await response.json().catch(() => null);
  if (!result || !response.ok || !result.success) {
    throw Object.assign(new Error(result?.message || 'Service indisponible.'), {
      status: response.status, offline: !result || response.status === 503
    });
  }
  return result.data;
}
