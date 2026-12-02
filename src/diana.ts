import { CHAIN, HASH, readReceipt, type Receipt } from "./proof";

const BACKUP = "https://api-testnet-2.qore.host";
export type Lookup = { kind: "found"; receipt: Receipt; url: string } | { kind: "pending" } | { kind: "unavailable"; detail: string };

function isMissing(status: number, body: unknown): boolean {
  if (status === 404) return true;
  if (body === null || typeof body !== "object") return false;
  const error = body as { code?: unknown; message?: unknown };
  return error.code === 5 || (typeof error.message === "string" && /tx.*not found/i.test(error.message));
}

export async function lookupReceipt(hashInput: string, primary: string, fetcher: typeof fetch = fetch): Promise<Lookup> {
  const hash = hashInput.trim().toUpperCase();
  if (!HASH.test(hash)) throw new Error("Enter a 64-character hexadecimal transaction hash from QoreX History.");
  let pending = 0;
  const problems: string[] = [];
  const nodes = [...new Set([primary, BACKUP])];
  for (const origin of nodes) {
    try {
      const options = { signal: AbortSignal.timeout(6000), cache: "no-store" as const, credentials: "omit" as const, redirect: "error" as const };
      const info = await fetcher(`${origin}/cosmos/base/tendermint/v1beta1/node_info`, options);
      if (!info.ok) throw new Error(`Node info HTTP ${info.status}`);
      const network = (await info.json())?.default_node_info?.network;
      if (network !== CHAIN) throw new Error("Unexpected chain ID");
      const url = `${origin}/cosmos/tx/v1beta1/txs/${hash}`;
      const res = await fetcher(url, options);
      if (res.status === 404) { pending++; continue; }
      const raw: unknown = await res.json();
      if (!res.ok) {
        if (isMissing(res.status, raw)) { pending++; continue; }
        throw new Error(`Transaction lookup HTTP ${res.status}`);
      }
      return { kind: "found", receipt: readReceipt(raw, network, hash), url };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Request failed";
      problems.push(`${new URL(origin).hostname}: ${message}`);
    }
  }
  if (pending === nodes.length) return { kind: "pending" };
  return { kind: "unavailable", detail: problems.join(" · ") };
}
