import { createContext, useContext, useEffect, useState, useCallback } from "react";
import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

//TAMBAHKAN BARIS INI UNTUK DEBUG:
console.log("=== DEBUG BACKEND URL ===", BACKEND_URL);
console.log("=== DEBUG API URL ===", API);

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem("alumni_token"));
  const [loading, setLoading] = useState(true);

  const authAxios = useCallback((t) => {
    return axios.create({
      baseURL: API,
      headers: t ? { Authorization: `Bearer ${t}` } : {},
      withCredentials: true,
    });
  }, []);

  const fetchMe = useCallback(async (t) => {
    try {
      const res = await axios.get(`${API}/auth/me`, {
        headers: t ? { Authorization: `Bearer ${t}` } : {},
        withCredentials: true,
      });
      setUser(res.data);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (window.location.hash?.includes("session_id=")) {
      setLoading(false);
      return;
    }
    fetchMe(token);
  }, [token, fetchMe]);

  const login = async (email, password) => {
    const res = await axios.post(`${API}/auth/login`, { email, password });
    localStorage.setItem("alumni_token", res.data.token);
    setToken(res.data.token);
    setUser(res.data.user);
    return res.data.user;
  };

  const register = async (name, email, password) => {
    const res = await axios.post(`${API}/auth/register`, { name, email, password });
    localStorage.setItem("alumni_token", res.data.token);
    setToken(res.data.token);
    setUser(res.data.user);
    return res.data.user;
  };


  const loginWithGoogle = () => {
    console.warn("Google Login belum dikonfigurasi.");
  };

  
  const logout = async () => {
    try { await axios.post(`${API}/auth/logout`, {}, { withCredentials: true }); } catch {}
    localStorage.removeItem("alumni_token");
    setToken(null);
    setUser(null);
  };

  const refresh = () => fetchMe(token);
  const api = authAxios(token);

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, loginWithGoogle, logout, refresh, api, setUser, setToken }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
