import React, { createContext, useContext, useState, useCallback } from "react";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(() => {
    const token = localStorage.getItem("token");
    const rol = localStorage.getItem("rol");
    const usuario = localStorage.getItem("usuario");
    return token ? { token, rol, usuario } : null;
  });

  const login = useCallback(({ token, rol, usuario }) => {
    localStorage.setItem("token", token);
    localStorage.setItem("rol", rol);
    localStorage.setItem("usuario", usuario);
    setAuth({ token, rol, usuario });
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem("token");
    localStorage.removeItem("rol");
    localStorage.removeItem("usuario");
    setAuth(null);
  }, []);

  const isOwner = auth?.rol === "owner";
  const isStaff = auth?.rol === "owner" || auth?.rol === "oficial";

  return (
    <AuthContext.Provider value={{ auth, login, logout, isOwner, isStaff }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
