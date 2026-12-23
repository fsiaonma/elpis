export async function readJsonResponse(response) {
  const body = await response.json();
  return { status: response.status, body };
}

export async function getJson(url, headers = {}) {
  const response = await fetch(url, { headers, redirect: 'error' });
  return readJsonResponse(response);
}

export async function postJson(url, payload, headers = {}) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(payload),
    redirect: 'error',
  });
  return readJsonResponse(response);
}
