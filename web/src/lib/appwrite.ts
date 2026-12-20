import { Account, Client, Permission, Role, TablesDB } from "appwrite";

const endpoint = (import.meta.env.VITE_APPWRITE_ENDPOINT ?? "").trim();
const projectId = (import.meta.env.VITE_APPWRITE_PROJECT_ID ?? "").trim();
const databaseId = (import.meta.env.VITE_APPWRITE_DATABASE_ID ?? "spotin_db").trim();

export const APPWRITE_CONFIG = {
  endpoint,
  projectId,
  databaseId,
} as const;

export const TABLE_IDS = {
  entertainmentItems: "entertainment_items",
  watchlists: "watchlists",
  localEvents: "local_events",
  eventMembers: "event_members",
  eventMessages: "event_messages",
  promotions: "promotions",
  newsFeed: "news_feed",
  posts: "posts",
} as const;

export const isAppwriteConfigured: boolean = Boolean(
  endpoint &&
    projectId &&
    databaseId &&
    projectId !== "your_appwrite_project_id"
);

export const client = new Client();

if (endpoint && projectId) {
  client.setEndpoint(endpoint).setProject(projectId);
}

export const account = new Account(client);
export const tablesDB = new TablesDB(client);

export function createWatchlistOwnerPermissions(userId: string): string[] {
  return [
    Permission.read(Role.user(userId)),
    Permission.update(Role.user(userId)),
    Permission.delete(Role.user(userId)),
  ];
}

export function createPublicEventOwnerPermissions(userId: string): string[] {
  return [
    Permission.read(Role.any()),
    Permission.update(Role.user(userId)),
    Permission.delete(Role.user(userId)),
  ];
}

export function createEventMemberPermissions(
  memberUserId: string,
  hostUserId?: string | null
): string[] {
  const perms = [
    Permission.read(Role.any()),
    Permission.update(Role.user(memberUserId)),
    Permission.delete(Role.user(memberUserId)),
  ];
  if (hostUserId && hostUserId !== memberUserId) {
    perms.push(Permission.update(Role.user(hostUserId)));
    perms.push(Permission.delete(Role.user(hostUserId)));
  }
  return perms;
}

export function createEventMessagePermissions(
  authorUserId: string,
  hostUserId?: string | null
): string[] {
  const perms = [
    Permission.read(Role.any()),
    Permission.delete(Role.user(authorUserId)),
  ];
  if (hostUserId && hostUserId !== authorUserId) {
    perms.push(Permission.delete(Role.user(hostUserId)));
  }
  return perms;
}
