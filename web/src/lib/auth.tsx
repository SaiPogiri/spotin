import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { analytics } from "./analytics/AnalyticsProvider";
import { createAuthProvider, type UserRole } from "./auth/AuthProvider";
import type { AuthUser } from "../types/spotin";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const GUEST_MODE_STORAGE_KEY = "spotin-guest-mode";

function readGuestMode(): boolean {
  try {
    return window.localStorage.getItem(GUEST_MODE_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function writeGuestMode(enabled: boolean): void {
  try {
    if (enabled) {
      window.localStorage.setItem(GUEST_MODE_STORAGE_KEY, "true");
    } else {
      window.localStorage.removeItem(GUEST_MODE_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

interface AuthContextValue {
  user: AuthUser | null;
  isGuest: boolean;
  role: UserRole;
  loading: boolean;
  isConfigured: boolean;
  continueAsGuest: () => void;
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
  const provider = useMemo(() => createAuthProvider(), []);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [guestPreferred, setGuestPreferred] = useState<boolean>(() => readGuestMode());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    provider
      .getSession()
      .then((accountUser) => {
        if (active) {
          setUser(accountUser);
          if (accountUser) {
            setGuestPreferred(false);
            writeGuestMode(false);
          }
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [provider]);

  const continueAsGuest = useCallback(() => {
    setGuestPreferred(true);
    writeGuestMode(true);
    analytics.track("auth_continue_guest");
  }, []);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const cleanEmail = validateEmail(email);
      const cleanPassword = validatePassword(password);
      try {
        const signedIn = await provider.signIn(cleanEmail, cleanPassword);
        setUser(signedIn);
        setGuestPreferred(false);
        writeGuestMode(false);
        analytics.identify(signedIn.$id);
        analytics.track("auth_sign_in");
        return signedIn;
      } catch (error) {
        throw toFriendlyAuthError(error);
      }
    },
    [provider]
  );

  const signUp = useCallback(
    async (name: string, email: string, password: string) => {
      const cleanName = name.trim().slice(0, 128);
      if (cleanName.length < 2) {
        throw new Error("Please enter a display name (at least 2 characters).");
      }
      const cleanEmail = validateEmail(email);
      const cleanPassword = validatePassword(password);
      try {
        const created = await provider.signUp(cleanName, cleanEmail, cleanPassword);
        setUser(created);
        setGuestPreferred(false);
        writeGuestMode(false);
        analytics.identify(created.$id);
        analytics.track("auth_sign_up");
        return created;
      } catch (error) {
        throw toFriendlyAuthError(error);
      }
    },
    [provider]
  );

  const signOut = useCallback(async () => {
    await provider.signOut();
    setUser(null);
    setGuestPreferred(true);
    writeGuestMode(true);
    analytics.reset();
  }, [provider]);

  const role = useMemo(() => provider.getRole(user), [provider, user]);
  const isGuest = !user && (guestPreferred || !loading);

  return (
    <AuthContext.Provider
      value={{
        user,
        isGuest,
        role,
        loading,
        isConfigured: provider.isConfigured,
        continueAsGuest,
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
