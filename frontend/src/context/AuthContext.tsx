import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { UserProfile } from '../types';
import {
  fetchCurrentUser,
  loginAccount,
  registerAccount,
  verifyPhoneOtp
} from '../services/authService';
import {
  getSecureItem,
  removeSecureItem,
  setSecureItem,
  STORAGE_KEYS
} from '../services/storage';
import { isApiConfigured } from '../services/api';

interface AuthContextValue {
  user: UserProfile | null;
  token: string | null;
  loading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  loginWithPhone: (phone: string, code: string, name?: string) => Promise<{ isNewUser: boolean }>;
  logout: () => Promise<void>;
  setUser: (user: UserProfile) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    async function restoreSession() {
      try {
        const storedToken = await getSecureItem(STORAGE_KEYS.TOKEN_KEY);
        if (!storedToken) {
          return;
        }
        if (!isApiConfigured()) {
          await removeSecureItem(STORAGE_KEYS.TOKEN_KEY);
          return;
        }
        setToken(storedToken);
        const { user: fetchedUser } = await fetchCurrentUser();
        if (mounted) {
          setUser(fetchedUser);
        }
      } catch {
        await removeSecureItem(STORAGE_KEYS.TOKEN_KEY);
        if (mounted) {
          setToken(null);
          setUser(null);
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }
    restoreSession();
    return () => {
      mounted = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await loginAccount({ email, password });
    await setSecureItem(STORAGE_KEYS.TOKEN_KEY, res.token);
    setToken(res.token);
    setUser(res.user);
  }, []);

  const register = useCallback(async (name: string, email: string, password: string) => {
    const res = await registerAccount({ name, email, password });
    await setSecureItem(STORAGE_KEYS.TOKEN_KEY, res.token);
    setToken(res.token);
    setUser(res.user);
  }, []);

  const loginWithPhone = useCallback(async (phone: string, code: string, name?: string) => {
    const res = await verifyPhoneOtp({ phone, code, name });
    await setSecureItem(STORAGE_KEYS.TOKEN_KEY, res.token);
    setToken(res.token);
    setUser(res.user);
    return { isNewUser: res.isNewUser };
  }, []);

  const logout = useCallback(async () => {
    await removeSecureItem(STORAGE_KEYS.TOKEN_KEY);
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(user && token),
        login,
        register,
        loginWithPhone,
        logout,
        setUser
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
