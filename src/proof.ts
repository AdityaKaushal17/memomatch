import { base64, bech32 } from "@scure/base";
import { QORECHAIN_TESTNET_CHAIN_ID } from "@qorechain/qorex-types";

export const CHAIN = QORECHAIN_TESTNET_CHAIN_ID;
export const SEND_TYPE = "/cosmos.bank.v1beta1.MsgSend";
export const HYBRID_TYPE = "/qorechain.pqc.v1.PQCHybridSignature";
export const HASH = /^[0-9a-f]{64}$/i;
export const MEMO = /^memomatch:[a-f0-9]{32}$/;

export interface Challenge {
  address: string;
  memo: string;
}

export function validAddress(address: string): boolean {
  try {
    const { prefix, words } = bech32.decode(address as `${string}1${string}`);
    return address === address.toLowerCase() && prefix === "qor" && bech32.fromWords(words).length === 20;
  } catch {
    return false;
  }
}

export function createChallenge(input: string): Challenge {
  const address = input.trim();
  if (!validAddress(address)) throw new Error("Enter the full checksummed qor1 address from QoreX.");
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const nonce = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return { address, memo: `memomatch:${nonce}` };
}

function object(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : {};
}
function list(value: unknown): unknown[] { return Array.isArray(value) ? value : []; }
function string(value: unknown): string { return typeof value === "string" ? value : ""; }

function decodedLength(value: unknown): number {
  if (typeof value !== "string" || value.length > 10000) return 0;
  try { return base64.decode(value).length; } catch { return 0; }
}

export interface Receipt {
  chain: string;
  hash: string;
  height: string;
  code: number;
  memo: string;
  messages: number;
  type: string;
  from: string;
  to: string;
  coins: { amount: string; denom: string }[];
  classicalBytes: number;
  pqBytes: number;
  hybridEvent: boolean;
}

/** Read one official Cosmos REST GetTxResponse. The node identity comes from the same origin. */
export function readReceipt(raw: unknown, network: string, requestedHash: string): Receipt {
  const root = object(raw);
  const response = object(root.tx_response);
  const tx = object(root.tx);
  const body = object(tx.body);
  const hash = string(response.txhash).toUpperCase();
  if (!HASH.test(requestedHash) || hash !== requestedHash.toUpperCase()) {
    throw new Error("The node returned a different or missing transaction hash.");
  }
  const height = string(response.height);
  if (!/^[1-9]\d*$/.test(height) || typeof response.code !== "number" ||
      !Number.isSafeInteger(response.code) || response.code < 0 ||
      !Array.isArray(body.messages) || typeof body.memo !== "string" ||
      !Array.isArray(tx.signatures) || !Array.isArray(response.events)) {
    throw new Error("The node returned an incomplete transaction receipt.");
  }
  const first = object(body.messages[0]);
  const from = string(first.from_address);
  const extensions = [...list(body.extension_options), ...list(body.non_critical_extension_options)]
    .map(object).filter((entry) => entry["@type"] === HYBRID_TYPE);
  const envelope = extensions.length === 1 ? extensions[0] : undefined;
  const eventVerified = response.events.some((item: unknown) => {
    const e = object(item);
    if (e.type !== "pqc_hybrid_verify" || !from) return false;
    const attrs = list(e.attributes).map(object);
    const matches = (key: string, value: string) => {
      const values = attrs.filter((attribute) => attribute.key === key);
      return values.length === 1 && values[0].value === value;
    };
    return matches("status", "verified") && matches("address", from) && matches("algorithm_id", "dilithium5");
  });
  return {
    chain: network, hash, height, code: response.code, memo: body.memo,
    messages: body.messages.length, type: string(first["@type"]), from, to: string(first.to_address),
    coins: list(first.amount).map((v) => ({ amount: string(object(v).amount), denom: string(object(v).denom) })),
    classicalBytes: tx.signatures.length === 1 ? decodedLength(tx.signatures[0]) : 0,
    pqBytes: envelope && (envelope.algorithm_id === 1 || envelope.algorithm_id === "1")
      ? decodedLength(envelope.pqc_signature) : 0,
    hybridEvent: eventVerified,
  };
}

export const checkLabels = {
  network: "Diana testnet", execution: "Transaction committed", transfer: "One bank transfer",
  sender: "Sender", recipient: "Recipient", amount: "Proof amount", memo: "Challenge memo", hybrid: "Hybrid signature",
} as const;
export type CheckId = keyof typeof checkLabels;
export interface Check { id: CheckId; pass: boolean; detail: string }
export interface Verdict { passed: boolean; checks: Check[] }

export function verify(challenge: Challenge, receipt: Receipt): Verdict {
  if (!validAddress(challenge.address) || !challenge.memo) throw new Error("A wallet and an issued memo are required.");
  const r = receipt;
  const singleCoin = r.coins.length === 1 && r.coins[0].denom === "uqor" && r.coins[0].amount === "1";
  const checks: Check[] = [
    { id: "network", pass: r.chain === CHAIN, detail: r.chain || "Missing chain ID" },
    { id: "execution", pass: r.code === 0, detail: `Block ${r.height} · code ${r.code}` },
    { id: "transfer", pass: r.messages === 1 && r.type === SEND_TYPE, detail: `${r.messages} message(s) · ${r.type.split(".").pop() || "unknown type"}` },
    { id: "sender", pass: r.from === challenge.address, detail: r.from || "Missing sender" },
    { id: "recipient", pass: r.to === challenge.address, detail: r.to || "Missing recipient" },
    { id: "amount", pass: singleCoin, detail: r.coins.map((c) => `${c.amount} ${c.denom}`).join(", ") || "Missing amount" },
    { id: "memo", pass: r.memo === challenge.memo, detail: r.memo || "(empty memo)" },
    { id: "hybrid", pass: r.hybridEvent && r.pqBytes === 4627 && r.classicalBytes === 64,
      detail: `${r.classicalBytes} classical bytes · ${r.pqBytes} PQ bytes · ${r.hybridEvent ? "verified for sender" : "sender verification event missing"}` },
  ];
  return { passed: checks.every((check) => check.pass), checks };
}
