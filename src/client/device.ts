// A stable, anonymous per-device id, used to cap feedback submissions.
// (Note: signing in clears localStorage, so this resets — a soft limit.)

const KEY = "flexical:device";

/** The current device's id, generated and persisted on first use. */
export function deviceId(): string {
  try {
    let id = localStorage.getItem(KEY);
    if (!id) {
      id =
        crypto.randomUUID?.() ??
        `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    return "anonymous";
  }
}
