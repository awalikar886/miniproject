const BASE_URL = '/api/auth';

function getHeaders(token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

export async function loginUser(email, password, storeName) {
  const payload = { email, password };
  if (storeName && storeName.trim()) {
    payload.storeName = storeName.trim();
  }
  const res = await fetch(`${BASE_URL}/login`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify(payload),
  });
  return res.json();
}

export async function registerUser(payload) {
  const res = await fetch(`${BASE_URL}/register`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify(payload),
  });
  return res.json();
}

export async function fetchProfile(token) {
  const res = await fetch(`${BASE_URL}/profile`, {
    headers: getHeaders(token),
  });
  return res.json();
}

export async function fetchStaffList(token, month) {
  const query = month ? `?month=${encodeURIComponent(month)}` : '';
  const res = await fetch(`${BASE_URL}/staff${query}`, {
    headers: getHeaders(token),
  });
  return res.json();
}

export async function createStaffMember(token, payload) {
  const res = await fetch(`${BASE_URL}/staff`, {
    method: 'POST',
    headers: getHeaders(token),
    body: JSON.stringify(payload),
  });
  return res.json();
}

export async function updateStaffStatus(token, staffId, status) {
  const res = await fetch(`${BASE_URL}/staff/${staffId}/status`, {
    method: 'PATCH',
    headers: getHeaders(token),
    body: JSON.stringify({ status }),
  });
  return res.json();
}

export async function updateStaffSalary(token, staffId, payload) {
  const res = await fetch(`${BASE_URL}/staff/${staffId}/salary`, {
    method: 'PATCH',
    headers: getHeaders(token),
    body: JSON.stringify(payload),
  });
  return res.json();
}

export async function payStaffSalary(token, staffId, payload) {
  const res = await fetch(`${BASE_URL}/staff/${staffId}/pay-salary`, {
    method: 'POST',
    headers: getHeaders(token),
    body: JSON.stringify(payload),
  });
  return res.json();
}

export async function fetchStaffSalaryHistory(token, staffId) {
  const res = await fetch(`${BASE_URL}/staff/${staffId}/salary-history`, {
    headers: getHeaders(token),
  });
  return res.json();
}
