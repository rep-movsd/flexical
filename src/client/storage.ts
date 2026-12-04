// localStorage access that never throws: private mode, disabled storage and
// quota errors all degrade to a no-op instead of crashing the app.

/** True if localStorage is usable. */
export function hasStorage(): boolean {
  try {
    const probe = "__flexical_probe__";
    localStorage.setItem(probe, "1");
    localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

/** Read a string, or null if missing or unavailable. */
export function getString(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Write a string; ignores failures. */
export function setString(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore (private mode, quota, …)
  }
}

/** Read and JSON-parse a value, or null if missing or invalid. */
export function getJSON<T>(key: string): T | null {
  const raw = getString(key);
  if (raw === null) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/** JSON-stringify and write a value; ignores failures. */
export function setJSON(key: string, value: unknown): void {
  try {
    setString(key, JSON.stringify(value));
  } catch {
    // ignore (circular value, …)
  }
}

/** Remove a key; ignores failures. */
export function removeKey(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

/** Every stored key (empty when storage is unavailable). */
export function keys(): string[] {
  try {
    const out: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key !== null) out.push(key);
    }
    return out;
  } catch {
    return [];
  }
}
