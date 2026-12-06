import { createContext, useContext, useState, useEffect } from "react";
import { authApi } from "../api/auth";
import { orderApi } from "../features/customer/api/orderApi";

const AuthContext = createContext(null);

async function claimPendingGuestOrder() {
  try {
    const raw = sessionStorage.getItem("osmaki_last_guest_order");
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed?.guestToken) {
      await orderApi.claimGuestOrders(parsed.guestToken);
    }
    sessionStorage.removeItem("osmaki_last_guest_order");
  } catch (err) {
    console.warn("Guest order claim skipped:", err.message);
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check for saved session on mount
    const savedUser = localStorage.getItem("osmaki_user");
    if (savedUser) {
      try {
        setUser(JSON.parse(savedUser));
      } catch (err) {
        console.error("Failed to parse saved user session:", err);
        localStorage.removeItem("osmaki_user");
      }
    }
    setLoading(false);
  }, []);

  const login = async (email, password) => {
    try {
      const authenticatedUser = await authApi.login(email, password);
      // Ensure we store it as a parsed object
      const userObj = typeof authenticatedUser === "string" ? JSON.parse(authenticatedUser) : authenticatedUser;
      setUser(userObj);
      localStorage.setItem("osmaki_user", JSON.stringify(userObj));
      await claimPendingGuestOrder();
      return userObj;
    } catch (err) {
      throw err;
    }
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem("osmaki_user");
  };

  const signUpLogin = async (registeredUser) => {
    const userObj = typeof registeredUser === "string" ? JSON.parse(registeredUser) : registeredUser;
    setUser(userObj);
    localStorage.setItem("osmaki_user", JSON.stringify(userObj));
    await claimPendingGuestOrder();
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, signUpLogin }}>
      {!loading && children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
