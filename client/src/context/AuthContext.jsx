import { createContext, useContext, useEffect, useState } from 'react';
import api from '../api';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext); 

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  
  const [loading, setLoading] = useState(!!localStorage.getItem('token'));

  useEffect(() => {
    if (!localStorage.getItem('token')) return;
    api
      .get('/auth/me')
      .then((res) => setUser(res.data))
      .catch(() => {}) 
      .finally(() => setLoading(false));
  }, []);

  const saveSession = ({ token, user }) => {
    localStorage.setItem('token', token);
    setUser(user);
    return user;
  };

  const login = async (loginId, password) =>
    saveSession((await api.post('/auth/login', { loginId, password })).data);

  const signup = async (form) => saveSession((await api.post('/auth/signup', form)).data);

  const logout = () => {
    localStorage.removeItem('token');
    setUser(null);
  };
  const changePassword = async (currentPassword, newPassword) =>
  saveSession((await api.patch('/auth/password', { currentPassword, newPassword })).data);

  return (
    <AuthContext.Provider value={{ user, loading, login, signup, logout, changePassword }}>
      {children}
    </AuthContext.Provider>
  );
}