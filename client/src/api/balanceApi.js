const BASE_URL = '/api/balance';

function getHeaders(token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

export async function fetchAccountBalance(token, accountId, asOf) {
  const query = asOf ? `?asOf=${encodeURIComponent(asOf)}` : '';
  const res = await fetch(`${BASE_URL}/accounts/${accountId}/balance${query}`, {
    headers: getHeaders(token),
  });
  return res.json();
}

export async function fetchAccountStatement(token, accountId, params = {}) {
  const query = new URLSearchParams(params).toString();
  const res = await fetch(`${BASE_URL}/accounts/${accountId}/statement?${query}`, {
    headers: getHeaders(token),
  });
  return res.json();
}

export async function fetchBusinessSummary(token, from, to) {
  const params = {};
  if (from) params.from = from;
  if (to) params.to = to;
  const query = new URLSearchParams(params).toString();
  const res = await fetch(`${BASE_URL}/summary?${query}`, {
    headers: getHeaders(token),
  });
  return res.json();
}

export async function submitReconciliation(token, payload) {
  const res = await fetch(`${BASE_URL}/reconciliations`, {
    method: 'POST',
    headers: getHeaders(token),
    body: JSON.stringify(payload),
  });
  return res.json();
}

export async function fetchReconciliations(token, accountId) {
  const query = accountId ? `?accountId=${accountId}` : '';
  const res = await fetch(`${BASE_URL}/reconciliations${query}`, {
    headers: getHeaders(token),
  });
  return res.json();
}

export function getExportCsvUrl(token, params = {}) {
  const query = new URLSearchParams(params).toString();
  return `${BASE_URL}/export-csv?${query}`;
}
