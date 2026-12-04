import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { loadEventsFile, parseEventsText } from '../lib/event-io.mjs';

describe('JSON and JSONL event loader', () => {
  it('parses JSON arrays, bundle objects, single-line JSONL, multi-line JSONL and empty input', () => {
    assert.deepEqual(parseEventsText(''), []);
    assert.equal(parseEventsText('[{"type":"budget_set"}]').length, 1);
    assert.equal(parseEventsText('{"events":[{"type":"budget_set"}]}').length, 1);
    assert.equal(parseEventsText('{"type":"proposal_created","id":1}\n').length, 1);

    const jsonl = '{"type":"budget_set","budget":"10"}\n\n{"type":"project_funded","amount":"5"}\n';
    const parsed = parseEventsText(jsonl, 'events.jsonl');
    assert.equal(parsed.length, 2);
    assert.equal(parsed[0].type, 'budget_set');
    assert.equal(parsed[1].type, 'project_funded');
  });

  it('reports line numbers for malformed single-record JSONL files', () => {
    assert.throws(
      () => parseEventsText('{not-json}', 'single-event.jsonl'),
      /single-event\.jsonl:1: invalid JSONL record/,
    );
    assert.throws(
      () => parseEventsText('{not-json}', 'single-event.ndjson'),
      /single-event\.ndjson:1: invalid JSONL record/,
    );
  });

  it('recognizes JSONL extensions case-insensitively and ignores dots in parent paths', () => {
    assert.throws(
      () => parseEventsText('{broken}', '/tmp/archive.v2/events.JSONL'),
      /events.JSONL:1: invalid JSONL record/,
    );
    assert.throws(
      () => parseEventsText('{broken}', 'C:\\data\\events.NDJSON'),
      /events.NDJSON:1: invalid JSONL record/,
    );
  });

  it('loads JSONL files from disk and reports line numbers on malformed records', () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-io-'));
    try {
      const okPath = join(dir, 'ok.jsonl');
      writeFileSync(okPath, '{"type":"budget_set"}\n{"type":"expense_recorded"}\n');
      assert.equal(loadEventsFile(okPath).length, 2);

      const badPath = join(dir, 'bad.jsonl');
      writeFileSync(badPath, '{"type":"budget_set"}\nnot-json\n');
      assert.throws(() => loadEventsFile(badPath), /:2: invalid JSONL record/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
