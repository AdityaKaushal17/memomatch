import { base64, bech32 } from "@scure/base";
import { CHAIN, HYBRID_TYPE, SEND_TYPE, readReceipt, verify } from "./proof";

export const sampleAddress = bech32.encode("qor", bech32.toWords(new Uint8Array(20).fill(23)));
export const sampleFaucet = bech32.encode("qor", bech32.toWords(new Uint8Array(20).fill(71)));
export const sampleChallenge = { address: sampleAddress, memo: "memomatch:54a13a8c549fc542700ac39d61c9c411" };
export const scenarios = [
  { id: "match", title: "Matching proof", description: "The wallet sends 1 uqor to itself with the issued memo." },
  { id: "faucet", title: "Faucet deposit", description: "The wallet receives 100 QOR from another address." },
  { id: "memo", title: "Wrong memo", description: "The wallet sends the right amount with an earlier challenge." },
] as const;
export type Scenario = typeof scenarios[number]["id"];

// Fabricated GetTxResponse fields exercise the same parser as live reads.
// The placeholder signature bytes below are never broadcast or treated as cryptographic test vectors.
export function exampleRaw(scenario: Scenario) {
  const from = scenario === "faucet" ? sampleFaucet : sampleAddress;
  const hashChar = { match: "A", faucet: "B", memo: "C" }[scenario];
  return {
    tx: {
      body: {
        messages: [{ "@type": SEND_TYPE, from_address: from, to_address: sampleAddress,
          amount: [{ denom: "uqor", amount: scenario === "faucet" ? "100000000" : "1" }] }],
        memo: { match: sampleChallenge.memo, faucet: "faucet: test funds", memo: "memomatch:9876543210fedcba9876543210fedcba" }[scenario],
        extension_options: [{ "@type": HYBRID_TYPE, algorithm_id: 1, pqc_signature: base64.encode(new Uint8Array(4627)) }],
        non_critical_extension_options: [] as unknown[],
      },
      signatures: [base64.encode(new Uint8Array(64))],
    },
    tx_response: { txhash: hashChar.repeat(64), height: "123456", code: 0,
      events: [{ type: "pqc_hybrid_verify", attributes: [
        { key: "address", value: from }, { key: "status", value: "verified" }, { key: "algorithm_id", value: "dilithium5" },
      ] }],
    },
  };
}

export function runExample(scenario: Scenario) {
  const raw = exampleRaw(scenario);
  const receipt = readReceipt(raw, CHAIN, raw.tx_response.txhash);
  return { receipt, verdict: verify(sampleChallenge, receipt) };
}
