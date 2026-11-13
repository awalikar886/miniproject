import React, { createContext, useContext, useState, useEffect } from 'react';
import { loginUser, fetchProfile } from '../api/authApi';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('token') || null);
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('user');
    return saved ? JSON.parse(saved) : null;
  });
  const [business, setBusiness] = useState(() => {
    const saved = localStorage.getItem('business');
    return saved ? JSON.parse(saved) : null;
  });
  const [accounts, setAccounts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  // Load profile when token exists
  useEffect(() => {
    if (token) {
      fetchProfile(token)
        .then((res) => {
          if (res.success) {
            setUser(res.user);
            setBusiness(res.business);
            setAccounts(res.accounts || []);
            setCategories(res.categories || []);
            localStorage.setItem('user', JSON.stringify(res.user));
            if (res.business) localStorage.setItem('business', JSON.stringify(res.business));
          } else {
            logout();
          }
        })
        .catch(() => logout())
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [token]);

  const login = async (email, password) => {
    const res = await loginUser(email, password);
    if (res.success) {
      setToken(res.token);
      setUser(res.user);
      setBusiness(res.business);
      setAccounts(res.accounts || []);
      localStorage.setItem('token', res.token);
      localStorage.setItem('user', JSON.stringify(res.user));
      if (res.business) localStorage.setItem('business', JSON.stringify(res.business));
      return { success: true };
    }
    return { success: false, error: res.error || 'Login failed' };
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    setBusiness(null);
    setAccounts([]);
    setCategories([]);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('business');
  };

  const refreshAccounts = async () => {
    if (!token) return;
    try {
      const res = await fetchProfile(token);
      if (res.success) {
        setAccounts(res.accounts || []);
        setCategories(res.categories || []);
      }
    } catch (e) {
      console.warn('Could not refresh accounts', e);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        business,
        accounts,
        categories,
        loading,
        login,
        logout,
        refreshAccounts,
        isAuthenticated: !!token,
        isOwner: user?.role === 'OWNER',
        isStaff: user?.role === 'STAFF',
        isAdmin: user?.role === 'ADMIN',
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
