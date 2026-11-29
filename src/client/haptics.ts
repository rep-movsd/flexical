// Short haptic buzz on supported devices (Android Chrome/Firefox). iOS Safari
// ignores navigator.vibrate, so this is a no-op there.

/** Buzz for `ms` milliseconds; silently ignored where unsupported. */
export function buzz(ms = 8): void {
  try {
    navigator.vibrate?.(ms);
  } catch {
    // ignore (unsupported, blocked, …)
  }
}
