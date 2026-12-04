import wordsText from "./words.txt?raw";
import { parseDictionary, type Dictionary } from "../shared/engine";

// words.txt is inlined into the Worker bundle at build time (Vite's `?raw`
// import). It is deliberately NOT served to the client: the browser only ever
// learns which words are valid by asking the server, so the full list can't be
// downloaded or casually read. Parse it once per isolate and reuse.
let cached: Dictionary | null = null;

export function getDictionary(): Dictionary {
  if (!cached) cached = parseDictionary(wordsText);
  return cached;
}
