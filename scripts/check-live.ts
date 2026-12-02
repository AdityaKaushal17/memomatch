// Reproduce a historical receipt check using an independently supplied expected memo.
import { getNetwork } from "@qorechain/sdk";
import { lookupReceipt } from "../src/diana";
import { verify } from "../src/proof";
const [hash, address, memo] = process.argv.slice(2);
if (!hash || !address || !memo) {
  console.error("Usage: npm run check:live -- HASH EXPECTED_ADDRESS EXPECTED_MEMO");
  process.exit(2);
}
const result = await lookupReceipt(hash, getNetwork("testnet").endpoints.rest);
if (result.kind !== "found") {
  console.error(result);
  process.exit(2);
}
const verdict = verify({address, memo}, result.receipt);
console.table(verdict.checks);
process.exitCode = verdict.passed ? 0 : 1;
