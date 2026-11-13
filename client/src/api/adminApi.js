const BASE_URL = '/api/admin';

function getHeaders(token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

export async function fetchAllBusinesses(token) {
  const res = await fetch(`${BASE_URL}/businesses`, {
    headers: getHeaders(token),
  });
  return res.json();
}

export async function updateBusinessStatus(token, businessId, status) {
  const res = await fetch(`${BASE_URL}/businesses/${businessId}/status`, {
    method: 'PATCH',
    headers: getHeaders(token),
    body: JSON.stringify({ status }),
  });
  return res.json();
}

export async function fetchAuditLogs(token, params = {}) {
  const query = new URLSearchParams(params).toString();
  const res = await fetch(`${BASE_URL}/audit-events?${query}`, {
    headers: getHeaders(token),
  });
  return res.json();
}
