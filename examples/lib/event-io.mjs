import { readFileSync } from 'node:fs';

/**
 * Parses Proof of Spend events from either:
 * - a JSON array (`[...]`),
 * - a JSON object with an `events` array (`{ "events": [...] }`), or
 * - newline-delimited JSON (`.jsonl` / NDJSON, as written by `index-events.mjs`).
 */
export function parseEventsText(text, source = '<input>') {
  if (typeof text !== 'string') {
    throw new Error(`Expected text content for ${source}.`);
  }
  const trimmed = text.trim();
  if (trimmed === '') {
    return [];
  }

  // Try standard JSON first if the document looks like a single JSON array or object
  try {
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed)) {
      return parsed;
    }
    if (parsed && typeof parsed === 'object') {
      if (Array.isArray(parsed.events)) {
        return parsed.events;
      }
      // Single JSON object line (e.g. a 1-line JSONL file containing a single event)
      if (typeof parsed.type === 'string') {
        return [parsed];
      }
    }
    throw new Error(`${source}: JSON root must be an array or an object with an "events" array.`);
  } catch (jsonErr) {
    // Fall back to NDJSON / JSONL parsing when multiple lines exist
    const rawLines = text.split(/\r?\n/);
    const nonEmpty = rawLines
      .map((line, idx) => ({ line: line.trim(), lineno: idx + 1 }))
      .filter((entry) => entry.line.length > 0);

    const isJsonLinesFile = /\\.(?:jsonl|ndjson)$/i.test(source);
    if (nonEmpty.length <= 1 && !isJsonLinesFile) {
      throw new Error(`${source}: ${jsonErr.message}`);
    }

    const events = [];
    for (const { line, lineno } of nonEmpty) {
      let item;
      try {
        item = JSON.parse(line);
      } catch (lineErr) {
        throw new Error(`${source}:${lineno}: invalid JSONL record (${lineErr.message})`);
      }
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        throw new Error(`${source}:${lineno}: JSONL record must be a JSON object.`);
      }
      events.push(item);
    }
    return events;
  }
}

/**
 * Reads and parses a Proof of Spend events file (JSON array, bundle object, or JSONL).
 */
export function loadEventsFile(filePath) {
  const text = readFileSync(filePath, 'utf8');
  return parseEventsText(text, filePath);
}
