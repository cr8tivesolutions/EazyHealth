import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { getMe, type User } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { readStoredToken, setSessionToken } from "@/lib/auth-session";

type AuthContextValue = {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (user: User, token: string) => void;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const sessionCheck = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    sessionCheck.current = controller;
    const storedToken = readStoredToken();
    if (!storedToken) {
      setIsLoading(false);
      return;
    }

    // A cached profile is not proof of a valid session. Ask the server first.
    getMe({ headers: { Authorization: `Bearer ${storedToken}` }, signal: controller.signal })
      .then((verifiedUser) => {
        if (controller.signal.aborted) return;
        setSessionToken(storedToken);
        setUser(verifiedUser);
        setToken(storedToken);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const status = (error as { status?: number })?.status;
        if (status === 401 || status === 403) setSessionToken(null);
        queryClient.clear();
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, [queryClient]);

  const login = (newUser: User, newToken: string) => {
    sessionCheck.current?.abort();
    queryClient.clear();
    setSessionToken(newToken);
    setUser(newUser);
    setToken(newToken);
    setIsLoading(false);
  };

  const logout = () => {
    sessionCheck.current?.abort();
    setSessionToken(null);
    setUser(null);
    setToken(null);
    setIsLoading(false);
    queryClient.clear();
  };

  return (
    <AuthContext.Provider value={{ user, token, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
