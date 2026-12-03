// Minimal zero-dependency Soroban XDR ScVal decoder for Proof of Spend events.
// Covers the ScVal variants emitted by budget-treasury and kyc-registry.

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const STRKEY_ACCOUNT = 6 << 3;
const STRKEY_CONTRACT = 2 << 3;

const SCV_BOOL = 0;
const SCV_VOID = 2;
const SCV_ERROR = 3;
const SCV_U32 = 4;
const SCV_I32 = 5;
const SCV_U64 = 6;
const SCV_I64 = 7;
const SCV_TIMEPOINT = 8;
const SCV_DURATION = 9;
const SCV_U128 = 10;
const SCV_I128 = 11;
const SCV_BYTES = 13;
const SCV_STRING = 14;
const SCV_SYMBOL = 15;
const SCV_VEC = 16;
const SCV_MAP = 17;
const SCV_ADDRESS = 18;

const SC_ADDRESS_TYPE_ACCOUNT = 0;
const SC_ADDRESS_TYPE_CONTRACT = 1;
const PUBLIC_KEY_TYPE_ED25519 = 0;

function crc16Xmodem(bytes) {
  let crc = 0x0000;
  for (const byte of bytes) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i += 1) {
      crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc;
}

function base32Encode(bytes) {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return out;
}

/**
 * Encodes a 32-byte raw public key or contract hash into a Stellar StrKey (G... or C...).
 */
export function encodeStrKey(versionByte, payload32) {
  if (payload32.length !== 32) {
    throw new Error(`StrKey payload must be 32 bytes, got ${payload32.length}.`);
  }
  const body = Buffer.alloc(33);
  body[0] = versionByte;
  payload32.copy(body, 1);
  const crc = crc16Xmodem(body);
  const full = Buffer.alloc(35);
  body.copy(full, 0);
  full.writeUInt16LE(crc, 33);
  return base32Encode(full);
}

class XdrReader {
  constructor(buf) {
    this.buf = buf;
    this.offset = 0;
  }

  ensure(n) {
    if (this.offset + n > this.buf.length) {
      throw new Error(`Unexpected end of XDR buffer at offset ${this.offset} (need ${n} bytes).`);
    }
  }

  readU32() {
    this.ensure(4);
    const val = this.buf.readUInt32BE(this.offset);
    this.offset += 4;
    return val;
  }

  readI32() {
    this.ensure(4);
    const val = this.buf.readInt32BE(this.offset);
    this.offset += 4;
    return val;
  }

  readU64() {
    this.ensure(8);
    const val = this.buf.readBigUInt64BE(this.offset);
    this.offset += 8;
    return val;
  }

  readI64() {
    this.ensure(8);
    const val = this.buf.readBigInt64BE(this.offset);
    this.offset += 8;
    return val;
  }

  readFixed(len) {
    this.ensure(len);
    const slice = this.buf.subarray(this.offset, this.offset + len);
    const pad = (4 - (len % 4)) % 4;
    this.ensure(len + pad);
    for (let i = 0; i < pad; i += 1) {
      if (this.buf[this.offset + len + i] !== 0) {
        throw new Error(`Invalid XDR padding byte at offset ${this.offset + len + i}.`);
      }
    }
    this.offset += len + pad;
    return slice;
  }

  readOpaque() {
    const len = this.readU32();
    return this.readFixed(len);
  }
}

function readAddress(reader) {
  const addrType = reader.readI32();
  if (addrType === SC_ADDRESS_TYPE_ACCOUNT) {
    const keyType = reader.readI32();
    if (keyType !== PUBLIC_KEY_TYPE_ED25519) {
      throw new Error(`Unsupported account PublicKeyType: ${keyType}`);
    }
    return encodeStrKey(STRKEY_ACCOUNT, reader.readFixed(32));
  }
  if (addrType === SC_ADDRESS_TYPE_CONTRACT) {
    return encodeStrKey(STRKEY_CONTRACT, reader.readFixed(32));
  }
  throw new Error(`Unsupported ScAddressType: ${addrType}`);
}

function readScVal(reader) {
  const tag = reader.readI32();
  switch (tag) {
    case SCV_BOOL: {
      const value = reader.readU32();
      if (value !== 0 && value !== 1) throw new Error(`Invalid XDR bool value: ${value}.`);
      return value === 1;
    }
    case SCV_VOID:
      return null;
    case SCV_ERROR: {
      const errType = reader.readI32();
      const code = reader.readU32();
      return { errorType: errType, code };
    }
    case SCV_U32:
      return reader.readU32();
    case SCV_I32:
      return reader.readI32();
    case SCV_U64:
    case SCV_TIMEPOINT:
    case SCV_DURATION: {
      const v = reader.readU64();
      return v <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(v) : v.toString();
    }
    case SCV_I64: {
      const v = reader.readI64();
      return v >= BigInt(Number.MIN_SAFE_INTEGER) && v <= BigInt(Number.MAX_SAFE_INTEGER)
        ? Number(v)
        : v.toString();
    }
    case SCV_U128: {
      const hi = reader.readU64();
      const lo = reader.readU64();
      return ((hi << 64n) | lo).toString();
    }
    case SCV_I128: {
      const hi = reader.readI64();
      const lo = reader.readU64();
      return ((hi << 64n) | lo).toString();
    }
    case SCV_BYTES:
      return reader.readOpaque().toString('hex');
    case SCV_STRING:
      return reader.readOpaque().toString('utf8');
    case SCV_SYMBOL:
      return reader.readOpaque().toString('ascii');
    case SCV_VEC: {
      const present = reader.readU32();
      if (present === 0) return [];
      if (present !== 1) throw new Error(`Invalid XDR optional vector discriminant: ${present}.`);
      const count = reader.readU32();
      const items = [];
      for (let i = 0; i < count; i += 1) {
        items.push(readScVal(reader));
      }
      return items;
    }
    case SCV_MAP: {
      const present = reader.readU32();
      if (present === 0) return {};
      if (present !== 1) throw new Error(`Invalid XDR optional map discriminant: ${present}.`);
      const count = reader.readU32();
      const obj = {};
      for (let i = 0; i < count; i += 1) {
        const key = readScVal(reader);
        if (typeof key !== 'string') {
          throw new Error(`Unsupported XDR map key type: ${typeof key}.`);
        }
        if (Object.hasOwn(obj, key)) {
          throw new Error(`Duplicate XDR map key: "${key}".`);
        }
        const value = readScVal(reader);
        Object.defineProperty(obj, key, {
          value,
          enumerable: true,
          configurable: true,
          writable: true,
        });
      }
      return obj;
    }
    case SCV_ADDRESS:
      return readAddress(reader);
    default:
      throw new Error(`Unsupported ScVal discriminant: ${tag}`);
  }
}

/**
 * Decodes a base64-encoded Soroban XDR ScVal into a JSON-friendly JavaScript value.
 */
export function decodeScValBase64(base64Xdr) {
  if (typeof base64Xdr !== 'string' || base64Xdr.trim() === '') {
    throw new Error('Expected a non-empty base64 XDR string.');
  }
  if (
    base64Xdr.length % 4 !== 0
    || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(base64Xdr)
  ) {
    throw new Error('Expected canonical base64-encoded XDR.');
  }
  const buf = Buffer.from(base64Xdr, 'base64');
  if (buf.toString('base64') !== base64Xdr) {
    throw new Error('Expected canonical base64-encoded XDR.');
  }
  const reader = new XdrReader(buf);
  const value = readScVal(reader);
  if (reader.offset !== buf.length) {
    throw new Error(`Unexpected trailing XDR data at offset ${reader.offset}.`);
  }
  return value;
}

/**
 * Decodes a raw Soroban RPC getEvents record (with base64 XDR topic[] and value)
 * into a flat Proof of Spend event object suitable for report and invariant tools.
 */
export function decodeSorobanEvent(rpcEvent) {
  if (!rpcEvent || typeof rpcEvent !== 'object' || Array.isArray(rpcEvent)) {
    throw new Error('Expected a Soroban RPC event object.');
  }
  if (!Array.isArray(rpcEvent.topic) || rpcEvent.topic.length === 0) {
    throw new Error('Soroban RPC event must contain a non-empty topic array.');
  }
  if (rpcEvent.topic.some((topic) => typeof topic !== 'string' || topic.trim() === '')) {
    throw new Error('Soroban RPC event topics must be non-empty base64 strings.');
  }
  if (typeof rpcEvent.value !== 'string' || rpcEvent.value.trim() === '') {
    throw new Error('Soroban RPC event must contain a non-empty base64 value.');
  }
  const topics = rpcEvent.topic.map((topic) => decodeScValBase64(topic));
  const data = decodeScValBase64(rpcEvent.value);
  if (typeof topics[0] !== 'string' || topics[0].trim() === '') {
    throw new Error('Soroban RPC event name topic must decode to a non-empty symbol.');
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Soroban RPC event value must decode to a ScVal map.');
  }

  const eventType = topics[0] ?? null;
  // The RPC envelope and indexed topics are authoritative. Payload map keys must
  // not be able to spoof the event type, ledger, transaction, contract or topic IDs.
  const decoded = {
    ...data,
    type: eventType,
    ledger: rpcEvent.ledger ?? null,
    txHash: rpcEvent.txHash ?? null,
    contractId: rpcEvent.contractId ?? null,
  };

  if (
    eventType === 'budget_set' ||
    eventType === 'expense_recorded' ||
    eventType === 'payment_executed' ||
    eventType === 'project_funded'
  ) {
    if (topics[1] !== undefined) decoded.project = topics[1];
  } else if (
    eventType === 'proposal_created' ||
    eventType === 'proposal_executed' ||
    eventType === 'proposal_rejected'
  ) {
    if (topics[1] !== undefined) decoded.id = topics[1];
  } else if (eventType === 'member_added' || eventType === 'member_removed') {
    if (topics[1] !== undefined) decoded.member = topics[1];
  } else if (eventType === 'contract_upgraded') {
    if (topics[1] !== undefined) decoded.proposal_id = topics[1];
  } else if (topics.length > 1) {
    decoded.topics = topics.slice(1);
  }

  return decoded;
}
