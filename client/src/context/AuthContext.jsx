import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { authApi } from "../api/endpoints";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pendingDemoOtp, setPendingDemoOtp] = useState(() => {
    return sessionStorage.getItem("bc_demo_otp") || "";
  });

  const setDemoOtp = useCallback((code) => {
    if (code) {
      sessionStorage.setItem("bc_demo_otp", code);
      setPendingDemoOtp(code);
    } else {
      sessionStorage.removeItem("bc_demo_otp");
      setPendingDemoOtp("");
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const data = await authApi.me();
      setUser(data.user);
      return data.user;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
      setDemoOtp("");
      queryClient.clear();
    }
  }, [queryClient, setDemoOtp]);

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        loading,
        refreshUser,
        logout,
        pendingDemoOtp,
        setDemoOtp,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
};
