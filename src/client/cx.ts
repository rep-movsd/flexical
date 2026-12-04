/** Join truthy class names: `cx("a", active && "b")` → `"a b"`. */
export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}
