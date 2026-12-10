import { Hono } from "hono";
import type { AppEnv } from "../env";
import type { Definition } from "../../shared/types";
import { rateLimit } from "../rate-limit";

export const defineRoutes = new Hono<AppEnv>();

/** The free, key-less dictionary we proxy. */
const UPSTREAM = "https://api.dictionaryapi.dev/api/v2/entries/en";

/** How many senses to return — enough to be useful, short enough to read. */
const MAX_DEFINITIONS = 4;

// This proxies a third-party service, so it's an amplification target: cap how
// often one caller can fan out, and don't hold the request open too long.
const defineLimit = rateLimit({ scope: "define", limit: 30, windowMs: 60_000 });

interface UpstreamEntry {
  meanings?: {
    partOfSpeech?: string;
    definitions?: { definition?: string; example?: string }[];
  }[];
}

/**
 * Look a word up in a public dictionary and return a few brief definitions.
 * Proxied through the Worker so the client needs no CORS/key handling, and
 * cached at the edge for a day.
 */
defineRoutes.get("/", defineLimit, async (c) => {
  const word = (c.req.query("word") ?? "").trim().toLowerCase();
  if (!/^[a-z]{2,32}$/.test(word)) {
    return c.json({ error: "bad_word", message: "Enter a single word." }, 400);
  }

  let response: Response;
  try {
    response = await fetch(`${UPSTREAM}/${encodeURIComponent(word)}`, {
      cf: { cacheTtl: 86400, cacheEverything: true },
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    return c.json({ error: "upstream", message: "Could not look that up." }, 502);
  }

  // Unknown words come back as 404 — not an error, just no definitions.
  if (response.status === 404) return c.json({ word, definitions: [] });
  if (!response.ok) {
    return c.json({ error: "upstream", message: "Could not look that up." }, 502);
  }

  const data = (await response.json().catch(() => null)) as UpstreamEntry[] | null;
  const definitions: Definition[] = [];
  for (const entry of data ?? []) {
    for (const meaning of entry.meanings ?? []) {
      for (const sense of meaning.definitions ?? []) {
        const definition = sense.definition?.trim();
        if (!definition) continue;
        definitions.push({
          partOfSpeech: meaning.partOfSpeech ?? "",
          definition,
          ...(sense.example ? { example: sense.example } : {}),
        });
        if (definitions.length >= MAX_DEFINITIONS) break;
      }
      if (definitions.length >= MAX_DEFINITIONS) break;
    }
    if (definitions.length >= MAX_DEFINITIONS) break;
  }

  c.header("Cache-Control", "public, max-age=86400");
  return c.json({ word, definitions });
});
