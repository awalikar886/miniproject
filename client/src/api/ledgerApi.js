const BASE_URL = '/api/ledger';

function getHeaders(token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

export async function postTransaction(token, payload) {
  const res = await fetch(`${BASE_URL}/transactions`, {
    method: 'POST',
    headers: getHeaders(token),
    body: JSON.stringify(payload),
  });
  return res.json();
}

export async function postTransfer(token, payload) {
  const res = await fetch(`${BASE_URL}/transfers`, {
    method: 'POST',
    headers: getHeaders(token),
    body: JSON.stringify(payload),
  });
  return res.json();
}

export async function reverseTransaction(token, id, reason) {
  const res = await fetch(`${BASE_URL}/transactions/${id}/reverse`, {
    method: 'POST',
    headers: getHeaders(token),
    body: JSON.stringify({ reason }),
  });
  return res.json();
}

export async function adjustTransaction(token, id, payload) {
  const res = await fetch(`${BASE_URL}/transactions/${id}/adjust`, {
    method: 'POST',
    headers: getHeaders(token),
    body: JSON.stringify(payload),
  });
  return res.json();
}

export async function settleTransaction(token, id, payload) {
  const res = await fetch(`${BASE_URL}/transactions/${id}/settle`, {
    method: 'POST',
    headers: getHeaders(token),
    body: JSON.stringify(payload),
  });
  return res.json();
}

export async function fetchTransactions(token, params = {}) {
  const query = new URLSearchParams(params).toString();
  const res = await fetch(`${BASE_URL}/transactions?${query}`, {
    headers: getHeaders(token),
  });
  return res.json();
}

export async function fetchTransactionDetails(token, id) {
  const res = await fetch(`${BASE_URL}/transactions/${id}`, {
    headers: getHeaders(token),
  });
  return res.json();
}

export async function fetchAccounts(token) {
  const res = await fetch(`${BASE_URL}/accounts`, {
    headers: getHeaders(token),
  });
  return res.json();
}

export async function createAccount(token, payload) {
  const res = await fetch(`${BASE_URL}/accounts`, {
    method: 'POST',
    headers: getHeaders(token),
    body: JSON.stringify(payload),
  });
  return res.json();
}

export async function fetchCategories(token) {
  const res = await fetch(`${BASE_URL}/categories`, {
    headers: getHeaders(token),
  });
  return res.json();
}

export async function createCategory(token, payload) {
  const res = await fetch(`${BASE_URL}/categories`, {
    method: 'POST',
    headers: getHeaders(token),
    body: JSON.stringify(payload),
  });
  return res.json();
}
