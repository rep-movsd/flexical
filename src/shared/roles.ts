// ---------------------------------------------------------------------------
// User roles
// ---------------------------------------------------------------------------
// A bitfield on the user row. Only "tester" exists for now; it's a bitmask so
// more roles can be added later without another schema change.

export const ROLES = {
  /** Early testers / collaborators: can flag words for the dictionary. */
  tester: 1,
} as const;

/** True if `roles` includes every bit in `mask`. */
export function hasRole(roles: number, mask: number): boolean {
  return (roles & mask) === mask;
}
