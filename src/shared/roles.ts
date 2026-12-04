// ---------------------------------------------------------------------------
// User roles
// ---------------------------------------------------------------------------
// A bitfield on the user row, so roles can be added without another schema
// change. Grant/revoke them with the db:set-tester / db:set-admin scripts.

export const ROLES = {
  /** Early testers / collaborators: can flag words for the dictionary. */
  tester: 1,
  /** Admins: can review and clear anonymous feedback. */
  admin: 2,
} as const;

/** True if `roles` includes every bit in `mask`. */
export function hasRole(roles: number, mask: number): boolean {
  return (roles & mask) === mask;
}
