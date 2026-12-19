import { PROVIDER_CONFIG } from "../../config/appConfig";
import { isAppwriteConfigured } from "../appwrite";
import {
  getCurrentUser,
  signInWithEmail,
  signOutCurrentUser,
  signUpWithEmail,
} from "../../services/spotinService";
import type { AuthUser } from "../../types/spotin";

export type UserRole = "user" | "organizer" | "admin";

/**
 * Swappable authentication provider contract.
 * Replace the default Appwrite implementation below with Supabase Auth,
 * Firebase Auth, Clerk, Auth0, or a custom JWT/cookie backend without
 * modifying any React components.
 */
export interface IAuthProvider {
  readonly id: string;
  readonly isConfigured: boolean;
  getSession(): Promise<AuthUser | null>;
  getRole(user: AuthUser | null): UserRole;
  signIn(email: string, password: string): Promise<AuthUser>;
  signUp(name: string, email: string, password: string): Promise<AuthUser>;
  signOut(): Promise<void>;
}

function resolveUserRole(user: AuthUser | null): UserRole {
  if (!user) return "user";
  const labels = Array.isArray((user as { labels?: string[] }).labels)
    ? ((user as { labels?: string[] }).labels ?? []).map((l) => l.toLowerCase())
    : [];
  if (labels.includes("admin")) return "admin";
  if (labels.includes("organizer")) return "organizer";
  return "user";
}

const AppwriteAuthProvider: IAuthProvider = {
  id: "appwrite",
  isConfigured: isAppwriteConfigured,
  getSession: getCurrentUser,
  getRole: resolveUserRole,
  signIn: signInWithEmail,
  signUp: signUpWithEmail,
  signOut: signOutCurrentUser,
};

export function createAuthProvider(): IAuthProvider {
  switch (PROVIDER_CONFIG.AUTH_PROVIDER) {
    case "supabase":
    case "firebase":
    case "custom":
      // Buyer plug-in point: return your custom IAuthProvider implementation here.
      return AppwriteAuthProvider;
    case "appwrite":
    default:
      return AppwriteAuthProvider;
  }
}
