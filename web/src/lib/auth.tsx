import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { isAppwriteConfigured } from "./appwrite";
import {
  getCurrentUser,
  signInWithEmail,
  signOutCurrentUser,
  signUpWithEmail,
} from "../services/spotinService";
import type { AuthUser } from "../types/spotin";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  isConfigured: boolean;
  signIn: (email: string, password: string) => Promise<AuthUser>;
  signUp: (name: string, email: string, password: string) => Promise<AuthUser>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function validateEmail(email: string): string {
  const clean = email.trim();
  if (!EMAIL_PATTERN.test(clean)) {
    throw new Error("Please enter a valid email address.");
  }
  return clean;
}

function validatePassword(password: string): string {
  if (password.length < 8) {
    throw new Error("Password must be at least 8 characters long.");
  }
  return password;
}

function toFriendlyAuthError(err: unknown): Error {
  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    if (msg.includes("valid email") || msg.includes("at least 8 characters")) {
      return err;
    }
    if (msg.includes("invalid credentials") || msg.includes("401")) {
      return new Error("Incorrect email or password. Please try again.");
    }
    if (msg.includes("already exists") || msg.includes("409")) {
      return new Error("An account with this email already exists. Try signing in.");
    }
    if (msg.includes("rate limit") || msg.includes("429")) {
      return new Error("Too many attempts. Please wait a moment and try again.");
    }
    if (msg.includes("display name")) {
      return err;
    }
  }
  return new Error("Could not complete authentication. Please verify your details and try again.");
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getCurrentUser()
      .then((accountUser) => {
        if (active) setUser(accountUser);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const cleanEmail = validateEmail(email);
    const cleanPassword = validatePassword(password);
    try {
      const signedIn = await signInWithEmail(cleanEmail, cleanPassword);
      setUser(signedIn);
      return signedIn;
    } catch (error) {
      throw toFriendlyAuthError(error);
    }
  }, []);

  const signUp = useCallback(
    async (name: string, email: string, password: string) => {
      const cleanName = name.trim().slice(0, 128);
      if (cleanName.length < 2) {
        throw new Error("Please enter a display name (at least 2 characters).");
      }
      const cleanEmail = validateEmail(email);
      const cleanPassword = validatePassword(password);
      try {
        const created = await signUpWithEmail(cleanName, cleanEmail, cleanPassword);
        setUser(created);
        return created;
      } catch (error) {
        throw toFriendlyAuthError(error);
      }
    },
    []
  );

  const signOut = useCallback(async () => {
    await signOutCurrentUser();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isConfigured: isAppwriteConfigured,
        signIn,
        signUp,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside <AuthProvider>.");
  }
  return ctx;
}
