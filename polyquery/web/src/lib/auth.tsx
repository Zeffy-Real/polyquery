"use client";
import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import { api } from "./api";

interface User { id: string; email: string; name: string; }

interface AuthContextType {
  user: User | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType>(null!);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem("polyquery_user");
    if (stored) {
      const u = JSON.parse(stored);
      setUser(u);
      api.setToken(localStorage.getItem("polyquery_token"));
    }
    setLoading(false);
  }, []);

  async function login(email: string, password: string) {
    const data = await api.post<{ token: string; user: User }>("/admin/auth/login", { email, password });
    api.setToken(data.token);
    localStorage.setItem("polyquery_token", data.token);
    localStorage.setItem("polyquery_user", JSON.stringify(data.user));
    setUser(data.user);
  }

  function logout() {
    api.setToken(null);
    localStorage.removeItem("polyquery_token");
    localStorage.removeItem("polyquery_user");
    setUser(null);
  }

  return <AuthContext.Provider value={{ user, login, logout, loading }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
