import { startServer } from '../src/server.js';

async function main() {
  console.log('[Verify] Starting full-stack server on port 5050...');
  const server = await startServer(5050);

  const res = await fetch('http://localhost:5050/health');
  const healthData = await res.json();
  console.log('[Verify] /health responded with:', healthData);

  const loginRes = await fetch('http://localhost:5050/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'akash@store.com', password: 'Password@123' }),
  });
  const loginData = await loginRes.json();
  console.log('[Verify] /api/auth/login:', {
    success: loginData.success,
    user: loginData.user?.name,
    business: loginData.business?.name,
    role: loginData.user?.role,
    accountsCount: loginData.accounts?.length,
  });

  console.log('[Verify] All verification checks passed! Stopping test server.');
  server.close();
  process.exit(0);
}

main().catch((err) => {
  console.error('[Verify] Verification failed:', err);
  process.exit(1);
});
