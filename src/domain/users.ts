import type { Role } from "../supabaseClient";

// Pure logic for the admin user-management view (no UI/storage deps).

export interface UserProfile {
  id: string;
  email: string;
  display_name?: string | null;
  role: Role;
  created_at?: string | null;
}

export type RoleChangeDecision =
  | { allowed: true; needsConfirm: boolean }
  | { allowed: false; reason: "last-admin" | "unknown-user" | "no-change" };

/**
 * Decide whether `currentUserId` may set `targetId`'s role to `newRole`.
 * - The last remaining admin cannot be demoted (by themselves or anyone),
 *   otherwise nobody could manage users/roles any more.
 * - Demoting another admin (when at least one other admin remains)
 *   is allowed but should be confirmed first.
 */
export function decideRoleChange(
  profiles: UserProfile[],
  currentUserId: string | null,
  targetId: string,
  newRole: Role,
): RoleChangeDecision {
  const target = profiles.find((p) => p.id === targetId);
  if (!target) return { allowed: false, reason: "unknown-user" };
  if (target.role === newRole) return { allowed: false, reason: "no-change" };
  const adminCount = profiles.filter((p) => p.role === "admin").length;
  if (target.role === "admin" && newRole !== "admin" && adminCount <= 1) {
    return { allowed: false, reason: "last-admin" };
  }
  const needsConfirm =
    target.role === "admin" && newRole !== "admin" && targetId !== currentUserId;
  return { allowed: true, needsConfirm };
}

/** Trimmed display name, or null when empty/missing. */
export function cleanDisplayName(name: string | null | undefined): string | null {
  const trimmed = (name ?? "").trim().replace(/\s+/g, " ");
  return trimmed ? trimmed.slice(0, 100) : null;
}

/** Name first, email as fallback (admin list / header). */
export function profileLabel(p: { display_name?: string | null; email: string }): string {
  return cleanDisplayName(p.display_name) ?? p.email;
}

/** True when a PostgREST error means display_name column/RPC not migrated yet. */
export function isDisplayNameMissing(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  const msg = (error.message ?? "").toLowerCase();
  return msg.includes("display_name") || msg.includes("set_display_name");
}
