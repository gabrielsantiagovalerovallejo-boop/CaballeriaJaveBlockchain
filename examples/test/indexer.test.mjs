import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

import { createIndexerQueryFingerprint, loadCheckpoint, saveCheckpoint, syncProofOfSpendEvents } from '../lib/indexer.mjs';
import { encodeScValSymbol } from '../lib/proof-of-spend.mjs';

function requireDirectoryEntries(path) { return readdirSync(path).sort(); }

function xdrI32(n) {
  const b = Buffer.alloc(4);
  b.writeInt32BE(n, 0);
  return b;
}

function xdrU32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n, 0);
  return b;
}

function xdrU64(n) {
  const b = Buffer.alloc(12);
  b.writeInt32BE(6, 0);
  b.writeBigUInt64BE(BigInt(n), 4);
  return b;
}

function xdrSymbol(name) {
  const raw = Buffer.from(name, 'ascii');
  const pad = (4 - (raw.length % 4)) % 4;
  return Buffer.concat([xdrI32(15), xdrU32(raw.length), raw, Buffer.alloc(pad)]);
}

function xdrMap(entries) {
  const chunks = [xdrI32(17), xdrU32(1), xdrU32(entries.length)];
  for (const [k, v] of entries) {
    chunks.push(xdrSymbol(k), v);
  }
  return Buffer.concat(chunks);
}

describe('index-events CLI argument validation', () => {
  const script = resolve(dirname(fileURLToPath(import.meta.url)), '../index-events.mjs');

  it('rejects start-ledger values outside JavaScript safe-integer range', () => {
    for (const value of ['9007199254740992', '999999999999999999999']) {
      const result = spawnSync(process.execPath, [script, '--out', 'events.jsonl', '--start-ledger', value], {
        encoding: 'utf8',
      });
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, /--start-ledger must be a positive safe integer/);
    }
  });

  it('rejects limits above the Soroban RPC maximum', () => {
    for (const value of ['1001', '9007199254740992']) {
      const result = spawnSync(process.execPath, [script, '--out', 'events.jsonl', '--limit', value], {
        encoding: 'utf8',
      });
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, /--limit must be an integer between 1 and 1000/);
    }
  });
});

describe('Proof of Spend reference indexer', () => {
  it('rejects empty or unsupported event filters before making RPC calls', async () => {
    let calls = 0;
    const fetchImpl = async () => { calls += 1; throw new Error('RPC must not be called'); };
    for (const eventNames of [[], ['unknown_event']]) {
      await assert.rejects(
        () => syncProofOfSpendEvents({
          rpcUrl: 'https://rpc.example.org',
          contractId: 'CTEST123',
          eventNames,
          fetchImpl,
        }),
        /eventNames must be a non-empty array|Unsupported Proof of Spend event/,
      );
    }
    assert.equal(calls, 0);
  });

  it('rejects malformed checkpoints instead of silently resetting the resume cursor', () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-idx-checkpoint-'));
    try {
      const checkpointPath = join(dir, 'cursor.json');
      for (const value of [
        [],
        { lastLedger: '100', seenIds: [], updatedAt: null },
        { lastLedger: 100, seenIds: ['ok', 7], updatedAt: null },
        { lastLedger: 100, seenIds: [], updatedAt: 123 },
      ]) {
        writeFileSync(checkpointPath, JSON.stringify(value));
        assert.throws(() => loadCheckpoint(checkpointPath), /Invalid checkpoint JSON/);
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
  it('fingerprints the query scope independent of event filter ordering', () => {
    const base = { rpcUrl: 'https://rpc.example.org', contractId: 'CTEST123' };
    assert.equal(
      createIndexerQueryFingerprint({ ...base, eventNames: ['budget_set', 'expense_recorded'] }),
      createIndexerQueryFingerprint({ ...base, eventNames: ['expense_recorded', 'budget_set'] }),
    );
    assert.notEqual(
      createIndexerQueryFingerprint({ ...base, eventNames: ['budget_set'] }),
      createIndexerQueryFingerprint({ ...base, eventNames: ['expense_recorded'] }),
    );
  });

  it('uses one shared lookback start when the latest ledger changes between filters', async () => {
    let latestLedgerCalls = 0;
    const eventStarts = [];
    await syncProofOfSpendEvents({
      rpcUrl: 'https://rpc.example.org',
      contractId: 'CTEST123',
      eventNames: ['proposal_created', 'expense_recorded'],
      lookbackLedgers: 100,
      fetchImpl: async (_url, options) => {
        const body = JSON.parse(options.body);
        if (body.method === 'getLatestLedger') {
          latestLedgerCalls += 1;
          return {
            ok: true,
            json: async () => ({
              jsonrpc: '2.0',
              id: 1,
              result: { sequence: latestLedgerCalls === 1 ? 1000 : 1010 },
            }),
          };
        }
        eventStarts.push(body.params.startLedger);
        return {
          ok: true,
          json: async () => ({
            jsonrpc: '2.0',
            id: 1,
            result: { latestLedger: eventStarts.length === 1 ? 1000 : 1010, events: [] },
          }),
        };
      },
    });
    assert.equal(latestLedgerCalls, 1);
    assert.deepEqual(eventStarts, [900, 900]);
  });

  it('queries each distinct event filter only once', async () => {
    let calls = 0;
    await syncProofOfSpendEvents({
      rpcUrl: 'https://rpc.example.org',
      contractId: 'CTEST123',
      eventNames: ['proposal_created', 'proposal_created'],
      startLedger: 1,
      fetchImpl: async () => {
        calls += 1;
        return {
          ok: true,
          json: async () => ({ jsonrpc: '2.0', id: 1, result: { latestLedger: 100, events: [] } }),
        };
      },
    });
    assert.equal(calls, 1);
  });

  it('requires an explicit starting ledger before migrating a legacy checkpoint', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-idx-legacy-scope-'));
    try {
      const checkpointPath = join(dir, 'cursor.json');
      writeFileSync(checkpointPath, JSON.stringify({ lastLedger: 500, seenIds: [], updatedAt: null }));
      await assert.rejects(() => syncProofOfSpendEvents({
        rpcUrl: 'https://rpc.example.org',
        contractId: 'CTEST123',
        eventNames: ['proposal_created'],
        checkpointPath,
        fetchImpl: async () => { throw new Error('RPC must not be called'); },
      }), /Legacy indexer state has no query fingerprint/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('does not trust legacy checkpoint event IDs when migrating with a fresh output', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-idx-legacy-ids-'));
    try {
      const checkpointPath = join(dir, 'legacy-cursor.json');
      const outputPath = join(dir, 'fresh-events.jsonl');
      writeFileSync(checkpointPath, JSON.stringify({
        lastLedger: 500,
        seenIds: ['event-from-unknown-query'],
        updatedAt: null,
      }));
      await syncProofOfSpendEvents({
        rpcUrl: 'https://rpc.example.org',
        contractId: 'CTEST123',
        eventNames: ['proposal_created'],
        checkpointPath,
        outputPath,
        startLedger: 100,
        fetchImpl: async () => ({
          ok: true,
          json: async () => ({ jsonrpc: '2.0', id: 1, result: { latestLedger: 101, events: [] } }),
        }),
      });
      assert.deepEqual(loadCheckpoint(checkpointPath).seenIds, []);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('refuses to migrate a legacy checkpoint alongside an existing unscoped JSONL output', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-idx-legacy-output-'));
    try {
      const checkpointPath = join(dir, 'legacy-cursor.json');
      const outputPath = join(dir, 'old-events.jsonl');
      writeFileSync(checkpointPath, JSON.stringify({ lastLedger: 500, seenIds: [], updatedAt: null }));
      writeFileSync(outputPath, '{"eventId":"unknown-scope"}\n');
      await assert.rejects(() => syncProofOfSpendEvents({
        rpcUrl: 'https://rpc.example.org',
        contractId: 'CTEST123',
        eventNames: ['proposal_created'],
        checkpointPath,
        outputPath,
        startLedger: 100,
        fetchImpl: async () => { throw new Error('RPC must not be called'); },
      }), /cannot safely reuse an existing JSONL output/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('refuses to resume a checkpoint under a different contract or event filter', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-idx-scope-'));
    try {
      const outputPath = join(dir, 'events.jsonl');
      const checkpointPath = join(dir, 'cursor.json');
      writeFileSync(checkpointPath, JSON.stringify({
        lastLedger: 500,
        seenIds: [],
        updatedAt: null,
        queryFingerprint: createIndexerQueryFingerprint({
          rpcUrl: 'https://rpc.example.org',
          contractId: 'CTEST123',
          eventNames: ['proposal_created'],
        }),
      }));
      let calls = 0;
      await assert.rejects(() => syncProofOfSpendEvents({
        rpcUrl: 'https://rpc.example.org',
        contractId: 'CTEST123',
        eventNames: ['expense_recorded'],
        checkpointPath,
        outputPath,
        fetchImpl: async () => { calls += 1; throw new Error('RPC must not be called'); },
      }), /different RPC endpoint, contract or event filter/);
      assert.equal(calls, 0);
      assert.equal(loadCheckpoint(checkpointPath).lastLedger, 500);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('reconstructs deduplication state across JSONL chunk boundaries', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-idx-chunk-boundary-'));
    try {
      const outputPath = join(dir, 'events.jsonl');
      const checkpointPath = join(dir, 'cursor.json');
      const records = Array.from({ length: 2500 }, (_, i) => ({
        eventId: 'event-' + i,
        ledger: i + 1,
        type: 'proposal_created',
        payload: 'x'.repeat(40),
      }));
      writeFileSync(outputPath, records.map((record) => JSON.stringify(record)).join('\n') + '\n');
      writeFileSync(checkpointPath, JSON.stringify({
        lastLedger: null,
        seenIds: [],
        updatedAt: null,
        queryFingerprint: createIndexerQueryFingerprint({
          rpcUrl: 'https://rpc.example.org',
          contractId: 'CTEST123',
          eventNames: ['proposal_created'],
        }),
      }));
      let calls = 0;
      const result = await syncProofOfSpendEvents({
        rpcUrl: 'https://rpc.example.org',
        contractId: 'CTEST123',
        eventNames: ['proposal_created'],
        checkpointPath,
        outputPath,
        startLedger: 1,
        fetchImpl: async () => {
          calls += 1;
          return {
            ok: true,
            json: async () => ({
              jsonrpc: '2.0',
              id: 1,
              result: {
                latestLedger: 2501,
                events: [],
              },
            }),
          };
        },
      });
      assert.equal(calls, 1);
      assert.equal(result.indexedCount, 0);
      assert.equal(readFileSync(outputPath, 'utf8').split('\n').filter(Boolean).length, 2500);
      assert.equal(loadCheckpoint(checkpointPath).seenIds.length, 2500);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('recovers deduplication state from JSONL after a checkpoint write is interrupted', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-idx-recovery-'));
    try {
      const outputPath = join(dir, 'events.jsonl');
      const checkpointPath = join(dir, 'cursor.json');
      const existing = { eventId: 'event-100', ledger: 100, type: 'proposal_created' };
      writeFileSync(outputPath, `${JSON.stringify(existing)}\n{"eventId":`);
      writeFileSync(checkpointPath, JSON.stringify({
        lastLedger: 100,
        seenIds: [],
        updatedAt: null,
        queryFingerprint: createIndexerQueryFingerprint({ rpcUrl: 'https://rpc.example.org', contractId: 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4', eventNames: ['proposal_created'] }),
      }));

      const rpcEvent = {
        id: 'event-100',
        ledger: 100,
        txHash: 'tx-100',
        contractId: 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4',
        topic: [encodeScValSymbol('proposal_created'), xdrU64(1).toString('base64')],
        value: xdrMap([['kind', xdrSymbol('budget')]]).toString('base64'),
      };
      const fetchImpl = async (_url, opts) => {
        const body = JSON.parse(opts.body);
        assert.equal(body.method, 'getEvents');
        return {
          ok: true,
          json: async () => ({
            jsonrpc: '2.0',
            id: 1,
            result: { latestLedger: 101, events: [rpcEvent] },
          }),
        };
      };

      const result = await syncProofOfSpendEvents({
        rpcUrl: 'https://rpc.example.org',
        contractId: rpcEvent.contractId,
        eventNames: ['proposal_created'],
        checkpointPath,
        outputPath,
        startLedger: 100,
        fetchImpl,
      });

      assert.equal(result.indexedCount, 0);
      assert.equal(readFileSync(outputPath, 'utf8'), `${JSON.stringify(existing)}\n`);
      assert.deepEqual(loadCheckpoint(checkpointPath).seenIds, ['event-100']);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('preserves a complete final JSONL record that lacks only its newline', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-idx-no-newline-'));
    try {
      const outputPath = join(dir, 'events.jsonl');
      const checkpointPath = join(dir, 'cursor.json');
      const existing = { eventId: 'event-100', ledger: 100, type: 'proposal_created' };
      writeFileSync(outputPath, JSON.stringify(existing));
      writeFileSync(checkpointPath, JSON.stringify({
        lastLedger: 100,
        seenIds: [],
        updatedAt: null,
        queryFingerprint: createIndexerQueryFingerprint({ rpcUrl: 'https://rpc.example.org', contractId: 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4', eventNames: ['proposal_created'] }),
      }));
      const rpcEvent = {
        id: 'event-100',
        ledger: 100,
        txHash: 'tx-100',
        contractId: 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4',
        topic: [encodeScValSymbol('proposal_created'), xdrU64(1).toString('base64')],
        value: xdrMap([['kind', xdrSymbol('budget')]]).toString('base64'),
      };
      const fetchImpl = async () => ({
        ok: true,
        json: async () => ({
          jsonrpc: '2.0',
          id: 1,
          result: { latestLedger: 101, events: [rpcEvent] },
        }),
      });

      const result = await syncProofOfSpendEvents({
        rpcUrl: 'https://rpc.example.org',
        contractId: rpcEvent.contractId,
        eventNames: ['proposal_created'],
        checkpointPath,
        outputPath,
        startLedger: 100,
        fetchImpl,
      });

      assert.equal(result.indexedCount, 0);
      assert.equal(readFileSync(outputPath, 'utf8'), JSON.stringify(existing) + '\n');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('uses collision-resistant fallback IDs and protects generated eventId fields', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-idx-fingerprint-'));
    try {
      const outputPath = join(dir, 'events.jsonl');
      const base = {
        ledger: 100,
        txHash: 'tx-shared',
        contractId: 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4',
        topic: [encodeScValSymbol('proposal_created'), xdrU64(7).toString('base64')],
      };
      const events = [
        { ...base, value: xdrMap([['kind', xdrSymbol('budget')], ['eventId', xdrSymbol('spoofed')]]).toString('base64') },
        { ...base, value: xdrMap([['kind', xdrSymbol('expense')], ['eventId', xdrSymbol('spoofed')]]).toString('base64') },
      ];
      const fetchImpl = async () => ({
        ok: true,
        json: async () => ({
          jsonrpc: '2.0',
          id: 1,
          result: { latestLedger: 100, events },
        }),
      });

      const result = await syncProofOfSpendEvents({
        rpcUrl: 'https://rpc.example.org',
        contractId: base.contractId,
        eventNames: ['proposal_created'],
        outputPath,
        startLedger: 100,
        fetchImpl,
      });

      assert.equal(result.indexedCount, 2);
      assert.notEqual(result.events[0].eventId, result.events[1].eventId);
      assert.ok(result.events.every((event) => event.eventId.startsWith('sha256:')));
      assert.ok(result.events.every((event) => event.eventId !== 'spoofed'));
      assert.deepEqual(result.events.map((event) => event.kind), ['budget', 'expense']);
      const persisted = readFileSync(outputPath, 'utf8').trim().split('\n').map((line) => JSON.parse(line));
      assert.equal(persisted.length, 2);
      assert.deepEqual(persisted.map((event) => event.eventId), result.events.map((event) => event.eventId));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('rejects non-string RPC event IDs instead of coercing them', async () => {
    const event = {
      id: { opaque: 'not-a-string' },
      ledger: 100,
      txHash: 'tx-invalid-id',
      contractId: 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4',
      topic: [encodeScValSymbol('proposal_created'), xdrU64(1).toString('base64')],
      value: xdrMap([['kind', xdrSymbol('budget')]]).toString('base64'),
    };
    await assert.rejects(
      () => syncProofOfSpendEvents({
        rpcUrl: 'https://rpc.example.org',
        contractId: event.contractId,
        eventNames: ['proposal_created'],
        startLedger: 100,
        fetchImpl: async () => ({
          ok: true,
          json: async () => ({ jsonrpc: '2.0', id: 1, result: { latestLedger: 100, events: [event] } }),
        }),
      }),
      /event id must be a non-empty string/,
    );
  });

  it('persists checkpoints through unique temporary files and leaves no temp file behind', () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-idx-atomic-checkpoint-'));
    try {
      const checkpointPath = join(dir, 'nested', 'cursor.json');
      const checkpoint = { lastLedger: 123, seenIds: ['event-123'], updatedAt: '2026-12-04T00:00:00.000Z' };
      saveCheckpoint(checkpointPath, checkpoint);
      assert.deepEqual(loadCheckpoint(checkpointPath), { ...checkpoint, queryFingerprint: null });
      assert.deepEqual(readdirSync(dirname(checkpointPath)), ['cursor.json']);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  it('truncates an interrupted UTF-8 JSONL tail without rewriting earlier records', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-idx-utf8-recovery-'));
    try {
      const outputPath = join(dir, 'events.jsonl');
      const checkpointPath = join(dir, 'cursor.json');
      const previous = { eventId: 'prior-event', memo: 'donación café ☕️' };
      const durablePrefix = JSON.stringify(previous) + '\n';
      writeFileSync(outputPath, durablePrefix + '{"eventId":"partial-');
      writeFileSync(checkpointPath, JSON.stringify({
        lastLedger: 100,
        seenIds: [],
        updatedAt: null,
        queryFingerprint: createIndexerQueryFingerprint({ rpcUrl: 'https://rpc.example.org', contractId: 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4', eventNames: ['proposal_created'] }),
      }));
      const rpcEvent = {
        id: 'prior-event', ledger: 100, txHash: 'tx-prior',
        contractId: 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4',
        topic: [encodeScValSymbol('proposal_created'), xdrU64(1).toString('base64')],
        value: xdrMap([['kind', xdrSymbol('budget')]]).toString('base64'),
      };
      await syncProofOfSpendEvents({
        rpcUrl: 'https://rpc.example.org', contractId: rpcEvent.contractId,
        eventNames: ['proposal_created'], checkpointPath, outputPath, startLedger: 100,
        fetchImpl: async () => ({ ok: true, json: async () => ({ jsonrpc: '2.0', id: 1, result: { latestLedger: 101, events: [rpcEvent] } }) }),
      });
      assert.equal(readFileSync(outputPath, 'utf8'), durablePrefix);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
  it('fails closed on invalid UTF-8 inside a complete JSONL record', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-idx-invalid-utf8-'));
    try {
      const outputPath = join(dir, 'events.jsonl');
      const validPrefix = Buffer.from('{"eventId":"first"}\n');
      const invalidRecord = Buffer.concat([
        Buffer.from('{"eventId":"second","memo":"'),
        Buffer.from([0xc3, 0x28]),
        Buffer.from('"}\n'),
      ]);
      writeFileSync(outputPath, Buffer.concat([validPrefix, invalidRecord]));
      const checkpointPath = join(dir, 'cursor.json');
      writeFileSync(checkpointPath, JSON.stringify({
        lastLedger: 100,
        seenIds: [],
        updatedAt: null,
        queryFingerprint: createIndexerQueryFingerprint({ rpcUrl: 'https://rpc.example.org', contractId: 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4', eventNames: ['proposal_created'] }),
      }));
      await assert.rejects(() => syncProofOfSpendEvents({
        rpcUrl: 'https://rpc.example.org',
        contractId: 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4',
        eventNames: ['proposal_created'],
        outputPath,
        checkpointPath,
        startLedger: 100,
        fetchImpl: async () => { throw new Error('RPC must not be called for a corrupt JSONL file'); },
      }), /Invalid UTF-8 in JSONL record/);
      assert.equal(readFileSync(outputPath).equals(Buffer.concat([validPrefix, invalidRecord])), true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('rejects output and checkpoint paths that resolve to the same file', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-idx-same-path-'));
    try {
      const sharedPath = join(dir, 'shared.jsonl');
      await assert.rejects(() => syncProofOfSpendEvents({
        rpcUrl: 'https://rpc.example.org',
        contractId: 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4',
        eventNames: ['proposal_created'],
        outputPath: sharedPath,
        checkpointPath: sharedPath,
        startLedger: 100,
        fetchImpl: async () => { throw new Error('RPC must not be called for aliased persistence paths'); },
      }), /outputPath and checkpointPath must refer to different files/);
      assert.equal(existsSync(sharedPath), false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('prevents concurrent writers from sharing the same JSONL output', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-idx-lock-'));
    try {
      const outputPath = join(dir, 'events.jsonl');
      const checkpointPath = join(dir, 'cursor.json');
      const contractId = 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4';
      let announceFetch;
      const fetchStarted = new Promise((resolve) => { announceFetch = resolve; });
      let finishFetch;
      const fetchGate = new Promise((resolve) => { finishFetch = resolve; });
      const fetchImpl = async () => {
        announceFetch();
        await fetchGate;
        return { ok: true, json: async () => ({ jsonrpc: '2.0', id: 1, result: { latestLedger: 100, events: [] } }) };
      };
      const relativeOutputPath = relative(process.cwd(), outputPath);
      const firstRun = syncProofOfSpendEvents({ rpcUrl: 'https://rpc.example.org', contractId, eventNames: ['proposal_created'], checkpointPath, outputPath: relativeOutputPath, startLedger: 1, fetchImpl });
      await fetchStarted;
      await assert.rejects(() => syncProofOfSpendEvents({
        rpcUrl: 'https://rpc.example.org', contractId, eventNames: ['proposal_created'], checkpointPath, outputPath,
        startLedger: 1,
        fetchImpl: async () => { throw new Error('Second run must not reach RPC'); },
      }), /Another indexer is already running/);
      finishFetch();
      const result = await firstRun;
      assert.equal(result.indexedCount, 0);
      assert.equal(existsSync(outputPath + '.lock'), false);
      assert.equal(loadCheckpoint(checkpointPath).lastLedger, 100);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  it('normalizes symlink aliases before acquiring output locks', { skip: process.platform === 'win32' }, async () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-idx-symlink-lock-'));
    try {
      const realOutputPath = join(dir, 'events.jsonl');
      const aliasOutputPath = join(dir, 'events-alias.jsonl');
      const firstCheckpoint = join(dir, 'first-cursor.json');
      const secondCheckpoint = join(dir, 'second-cursor.json');
      writeFileSync(realOutputPath, '');
      symlinkSync(realOutputPath, aliasOutputPath);
      const contractId = 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4';
      writeFileSync(firstCheckpoint, JSON.stringify({
        lastLedger: null,
        seenIds: [],
        updatedAt: null,
        queryFingerprint: createIndexerQueryFingerprint({
          rpcUrl: 'https://rpc.example.org', contractId, eventNames: ['proposal_created'],
        }),
      }));
      let announceFetch;
      const fetchStarted = new Promise((resolve) => { announceFetch = resolve; });
      let finishFetch;
      const fetchGate = new Promise((resolve) => { finishFetch = resolve; });
      const firstRun = syncProofOfSpendEvents({
        rpcUrl: 'https://rpc.example.org', contractId, eventNames: ['proposal_created'],
        checkpointPath: firstCheckpoint, outputPath: realOutputPath,
        startLedger: 1,
        fetchImpl: async () => {
          announceFetch(); await fetchGate;
          return { ok: true, json: async () => ({ jsonrpc: '2.0', id: 1, result: { latestLedger: 100, events: [] } }) };
        },
      });
      await fetchStarted;
      await assert.rejects(() => syncProofOfSpendEvents({
        rpcUrl: 'https://rpc.example.org', contractId, eventNames: ['proposal_created'],
        checkpointPath: secondCheckpoint, outputPath: aliasOutputPath,
        startLedger: 1,
        fetchImpl: async () => { throw new Error('RPC must not be called through a symlink alias'); },
      }), /Another indexer is already running/);
      finishFetch();
      await firstRun;
      assert.equal(existsSync(realOutputPath + '.lock'), false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('also prevents concurrent runs that share only the checkpoint path', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-idx-checkpoint-lock-'));
    try {
      const checkpointPath = join(dir, 'cursor.json');
      const firstOutput = join(dir, 'first.jsonl');
      const secondOutput = join(dir, 'second.jsonl');
      const contractId = 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4';
      let announceFetch;
      const fetchStarted = new Promise((resolve) => { announceFetch = resolve; });
      let finishFetch;
      const fetchGate = new Promise((resolve) => { finishFetch = resolve; });
      const firstRun = syncProofOfSpendEvents({
        rpcUrl: 'https://rpc.example.org', contractId, eventNames: ['proposal_created'],
        checkpointPath, outputPath: firstOutput, startLedger: 1,
        fetchImpl: async () => {
          announceFetch(); await fetchGate;
          return { ok: true, json: async () => ({ jsonrpc: '2.0', id: 1, result: { latestLedger: 100, events: [] } }) };
        },
      });
      await fetchStarted;
      await assert.rejects(() => syncProofOfSpendEvents({
        rpcUrl: 'https://rpc.example.org', contractId, eventNames: ['proposal_created'],
        checkpointPath, outputPath: secondOutput, startLedger: 1,
        fetchImpl: async () => { throw new Error('Second run must not reach RPC'); },
      }), /Another indexer is already running/);
      finishFetch();
      await firstRun;
      assert.equal(existsSync(firstOutput + '.lock'), false);
      assert.equal(existsSync(checkpointPath + '.lock'), false);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
  it('fails closed on stale locks instead of racing to reclaim them', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-idx-stale-lock-'));
    try {
      const outputPath = join(dir, 'events.jsonl');
      const checkpointPath = join(dir, 'cursor.json');
      const lockPath = outputPath + '.lock';
      writeFileSync(lockPath, JSON.stringify({ pid: 2147483647, token: 'abandoned-owner', startedAt: '2026-01-01T00:00:00.000Z' }));
      await assert.rejects(() => syncProofOfSpendEvents({
        rpcUrl: 'https://rpc.example.org', contractId: 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4',
        eventNames: ['proposal_created'], checkpointPath, outputPath,
        fetchImpl: async () => { throw new Error('RPC must not be called while a lock exists'); },
      }), /already exists.*recorded PID 2147483647/);
      assert.equal(existsSync(lockPath), true);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
  it('does not persist a checkpoint or output when a later RPC page fails', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-idx-page-failure-'));
    try {
      const checkpointPath = join(dir, 'cursor.json');
      const outputPath = join(dir, 'events.jsonl');
      const contractId = 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4';
      writeFileSync(checkpointPath, JSON.stringify({
        lastLedger: 100,
        seenIds: [],
        updatedAt: null,
        queryFingerprint: createIndexerQueryFingerprint({
          rpcUrl: 'https://rpc.example.org',
          contractId,
          eventNames: ['proposal_created'],
        }),
      }));
      let calls = 0;
      await assert.rejects(() => syncProofOfSpendEvents({
        rpcUrl: 'https://rpc.example.org',
        contractId,
        eventNames: ['proposal_created'],
        checkpointPath,
        outputPath,
        fetchImpl: async () => {
          calls += 1;
          if (calls === 1) {
            return {
              ok: true,
              json: async () => ({
                jsonrpc: '2.0',
                id: 1,
                result: { latestLedger: 120, events: [], cursor: 'next-page' },
              }),
            };
          }
          return { ok: false, status: 503 };
        },
      }), /HTTP 503/);
      assert.equal(calls, 2);
      assert.equal(loadCheckpoint(checkpointPath).lastLedger, 100);
      assert.equal(existsSync(outputPath), false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('uses the minimum ledger watermark across event filters before advancing the checkpoint', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-idx-watermark-'));
    try {
      const checkpointPath = join(dir, 'cursor.json');
      const outputPath = join(dir, 'events.jsonl');
      const contractId = 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4';
      let firstRunCalls = 0;
      await syncProofOfSpendEvents({
        rpcUrl: 'https://rpc.example.org',
        contractId,
        eventNames: ['proposal_created', 'expense_recorded'],
        checkpointPath,
        outputPath,
        startLedger: 100,
        fetchImpl: async () => {
          firstRunCalls += 1;
          return {
            ok: true,
            json: async () => ({
              jsonrpc: '2.0',
              id: 1,
              result: { latestLedger: firstRunCalls === 1 ? 100 : 105, events: [] },
            }),
          };
        },
      });
      assert.equal(loadCheckpoint(checkpointPath).lastLedger, 100);

      const resumedStarts = [];
      await syncProofOfSpendEvents({
        rpcUrl: 'https://rpc.example.org',
        contractId,
        eventNames: ['proposal_created', 'expense_recorded'],
        checkpointPath,
        outputPath,
        fetchImpl: async (_url, options) => {
          resumedStarts.push(JSON.parse(options.body).params.startLedger);
          return {
            ok: true,
            json: async () => ({
              jsonrpc: '2.0',
              id: 1,
              result: { latestLedger: 110, events: [] },
            }),
          };
        },
      });
      assert.deepEqual(resumedStarts, [101, 101]);
      assert.equal(loadCheckpoint(checkpointPath).lastLedger, 110);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('indexes decoded events to JSONL, saves checkpoint, and deduplicates on resume', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-idx-'));
    try {
      const outputPath = join(dir, 'events.jsonl');
      const checkpointPath = join(dir, 'cursor.json');
      const observedStarts = [];

      const sampleEvt1 = {
        id: '0000100-0001',
        ledger: 100,
        txHash: 'tx-1',
        contractId: 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4',
        topic: [encodeScValSymbol('proposal_created'), xdrU64(1).toString('base64')],
        value: xdrMap([['kind', xdrSymbol('budget')]]).toString('base64'),
      };
      const sampleEvt3 = {
        id: '0000106-0001',
        ledger: 106,
        txHash: 'tx-3',
        contractId: 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4',
        topic: [encodeScValSymbol('proposal_created'), xdrU64(3).toString('base64')],
        value: xdrMap([['kind', xdrSymbol('pay')]]).toString('base64'),
      };

      const sampleEvt2 = {
        id: '0000105-0001',
        ledger: 105,
        txHash: 'tx-2',
        contractId: 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4',
        topic: [encodeScValSymbol('proposal_created'), xdrU64(2).toString('base64')],
        value: xdrMap([['kind', xdrSymbol('expense')]]).toString('base64'),
      };

      let runNumber = 1;
      const mockFetch = async (_url, opts) => {
        const body = JSON.parse(opts.body);
        if (body.method === 'getLatestLedger') {
          return {
            ok: true,
            json: async () => ({ jsonrpc: '2.0', id: 1, result: { sequence: 100 } }),
          };
        }
        observedStarts.push(body.params.startLedger ?? body.params.pagination.cursor);
        if (body.params.pagination.cursor === 'page-2') {
          return { ok: true, json: async () => ({ jsonrpc: '2.0', id: 1, result: { latestLedger: 106, events: [sampleEvt2, sampleEvt3] } }) };
        }
        const events = [sampleEvt1];
        const latestLedger = runNumber === 1 ? 100 : 105;
        return {
          ok: true,
          json: async () => ({
            jsonrpc: '2.0',
            id: 1,
            result: { latestLedger, events, ...(runNumber === 2 ? { cursor: 'page-2' } : {}) },
          }),
        };
      };

      const first = await syncProofOfSpendEvents({
        rpcUrl: 'https://rpc.example.org',
        contractId: 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4',
        eventNames: ['proposal_created'],
        checkpointPath,
        outputPath,
        startLedger: 90,
        fetchImpl: mockFetch,
      });

      assert.equal(first.indexedCount, 1);
      assert.equal(first.lastLedger, 100);
      assert.equal(loadCheckpoint(checkpointPath).lastLedger, 100);

      // Second sync resumes at lastLedger + 1 (101) and deduplicates sampleEvt1
      runNumber = 2;
      const second = await syncProofOfSpendEvents({
        rpcUrl: 'https://rpc.example.org',
        contractId: 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4',
        eventNames: ['proposal_created'],
        checkpointPath,
        outputPath,
        limit: 2,
        fetchImpl: mockFetch,
      });

      assert.deepEqual(observedStarts, [90, 101, 'page-2']);
      assert.equal(second.indexedCount, 2);
      assert.equal(second.lastLedger, 105);

      const lines = readFileSync(outputPath, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
      assert.equal(lines.length, 3);
      assert.equal(lines[0].eventId, '0000100-0001');
      assert.equal(lines[0].id, 1);
      assert.equal(lines[0].kind, 'budget');
      assert.equal(lines[1].eventId, '0000105-0001');
      assert.equal(lines[1].id, 2);
      assert.equal(lines[1].kind, 'expense');
      assert.equal(lines[2].eventId, '0000106-0001');
      assert.equal(lines[2].kind, 'pay');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
