import test from "node:test";
import assert from "node:assert/strict";
import { MsgSend } from "cosmjs-types/cosmos/bank/v1beta1/tx";
import { CHAIN, createChallenge, readReceipt, verify } from "../src/proof";
import { exampleRaw, runExample, sampleAddress, sampleChallenge } from "../src/examples";
import { makeSendRequest } from "../src/wallet";
import { lookupReceipt } from "../src/diana";

test("a matching receipt passes all eight checks", () => {
  const { verdict } = runExample("match");
  assert.equal(verdict.checks.length, 8);
  assert.equal(verdict.passed, true);
});
test("a hybrid-signed faucet payment fails sender, amount and memo", () => {
  assert.deepEqual(runExample("faucet").verdict.checks.filter(c => !c.pass).map(c => c.id), ["sender", "amount", "memo"]);
});
test("old challenge fails only the memo", () => {
  assert.deepEqual(runExample("memo").verdict.checks.filter(c => !c.pass).map(c => c.id), ["memo"]);
});
for (const field of ["signer", "algorithm", "signature", "duplicate", "code", "extra", "denom", "network", "recipient"]) {
  test("rejects altered " + field, () => {
    const raw = exampleRaw("match");
    const msg = raw.tx.body.messages[0];
    const event = raw.tx_response.events[0];
    if (field === "signer") event.attributes[0].value = "other";
    if (field === "algorithm") raw.tx.body.extension_options[0].algorithm_id = 2;
    if (field === "signature") raw.tx.signatures[0] = "???";
    if (field === "duplicate") event.attributes.push(event.attributes[0]);
    if (field === "code") raw.tx_response.code = 12;
    if (field === "extra") raw.tx.body.messages.push(msg);
    if (field === "denom") msg.amount[0].denom = "other";
    if (field === "recipient") msg.to_address = "other";
    const receipt = readReceipt(raw, field === "network" ? "mainnet" : CHAIN, raw.tx_response.txhash);
    assert.equal(verify(sampleChallenge, receipt).passed, false);
  });
}
test("rejects a substituted hash and malformed height", () => {
  const raw = exampleRaw("match");
  assert.throws(() => readReceipt(raw, CHAIN, "B".repeat(64)));
  raw.tx_response.height = "0";
  assert.throws(() => readReceipt(raw, CHAIN, raw.tx_response.txhash));
});
test("creates fresh memos and encodes the exact self-send", () => {
  const challenge = createChallenge(sampleAddress);
  assert.notEqual(createChallenge(sampleAddress).memo, challenge.memo);
  assert.throws(() => createChallenge(sampleAddress.slice(0, -1)));
  const req = makeSendRequest(challenge);
  assert.equal(req.chainId, CHAIN);
  assert.equal(req.memo, challenge.memo);
  assert.deepEqual(MsgSend.decode(req.messages[0].value), {
    fromAddress: sampleAddress, toAddress: sampleAddress, amount: [{ amount: "1", denom: "uqor" }],
  });
});
for (const status of [404, 503]) {
  test("classifies lookup HTTP " + status, async () => {
    const fetcher: typeof fetch = async url => String(url).endsWith("node_info")
      ? Response.json({ default_node_info: { network: CHAIN } }) : Response.json({}, {status});
    const result = await lookupReceipt("A".repeat(64), "https://test.invalid", fetcher);
    assert.equal(result.kind, status === 404 ? "pending" : "unavailable");
  });
}
