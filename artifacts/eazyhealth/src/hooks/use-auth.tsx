import { useState, useEffect } from "react";
import { User } from "@workspace/api-client-react";

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const storedUser = localStorage.getItem("eazyhealth_user");
    const storedToken = localStorage.getItem("eazyhealth_token");

    if (storedUser && storedToken) {
      try {
        setUser(JSON.parse(storedUser));
        setToken(storedToken);
      } catch (e) {
        console.error("Failed to parse stored user", e);
        localStorage.removeItem("eazyhealth_user");
        localStorage.removeItem("eazyhealth_token");
      }
    }
    setIsLoading(false);
  }, []);

  const login = (newUser: User, newToken: string) => {
    setUser(newUser);
    setToken(newToken);
    localStorage.setItem("eazyhealth_user", JSON.stringify(newUser));
    localStorage.setItem("eazyhealth_token", newToken);
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem("eazyhealth_user");
    localStorage.removeItem("eazyhealth_token");
  };

  return { user, token, login, logout, isLoading };
}
