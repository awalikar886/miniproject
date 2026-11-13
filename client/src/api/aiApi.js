const BASE_URL = '/api/ai';

function getHeaders(token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

export async function fetchAiExplanation(token, from, to) {
  const params = {};
  if (from) params.from = from;
  if (to) params.to = to;
  const query = new URLSearchParams(params).toString();
  const res = await fetch(`${BASE_URL}/explain-summary?${query}`, {
    headers: getHeaders(token),
  });
  return res.json();
}
