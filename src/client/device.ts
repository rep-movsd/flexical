// A stable, anonymous per-device id, used to cap feedback submissions.
// (Note: signing in resets it — a soft limit.)

import { getString, hasStorage, removeKey, setString } from "./storage";

const KEY = "flexical:device";

/** The current device's id, generated and persisted on first use. */
export function deviceId(): string {
  const existing = getString(KEY);
  if (existing) return existing;
  if (!hasStorage()) return "anonymous";
  const id =
    crypto.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  setString(KEY, id);
  return id;
}

/** Forget the stored device id (called when signing in). */
export function resetDevice(): void {
  removeKey(KEY);
}
