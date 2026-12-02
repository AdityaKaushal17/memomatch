import { getQorexNative, hasCapability, qorexSignAndBroadcast } from "@qorechain/qorex-types";
import { MsgSend } from "cosmjs-types/cosmos/bank/v1beta1/tx";
import { CHAIN, HASH, MEMO, SEND_TYPE, validAddress, type Challenge } from "./proof";

function provider() {
  const native = getQorexNative();
  if (!native) throw new Error("Open QoreX in this browser, or create a challenge with your address and send it from the app.");
  return native;
}

export async function connectWallet(): Promise<string> {
  const native = provider();
  await native.enable(CHAIN);
  const { bech32Address } = await native.getKey(CHAIN);
  if (!validAddress(bech32Address)) throw new Error("QoreX returned an invalid Diana address.");
  return bech32Address;
}

export function makeSendRequest(challenge: Challenge) {
  if (!validAddress(challenge.address) || !MEMO.test(challenge.memo)) throw new Error("Create a fresh MemoMatch challenge first.");
  const value = MsgSend.encode({
    fromAddress: challenge.address, toAddress: challenge.address, amount: [{ denom: "uqor", amount: "1" }],
  }).finish();
  return { chainId: CHAIN, messages: [{ typeUrl: SEND_TYPE, value }], memo: challenge.memo };
}

export async function sendProof(challenge: Challenge, beforePrompt: () => void): Promise<string> {
  const native = provider();
  if (!hasCapability(native, "signAndBroadcast")) throw new Error("This QoreX build requires a manual send. Use the wallet address, amount and memo shown here.");
  await native.enable(CHAIN);
  const key = await native.getKey(CHAIN);
  if (key.bech32Address !== challenge.address) throw new Error("The selected QoreX account differs from the challenge address.");
  const request = makeSendRequest(challenge);
  beforePrompt();
  const result = await qorexSignAndBroadcast(request, { native });
  if (result.code !== 0) throw new Error(`QoreX reported transaction code ${result.code}. Check QoreX History for details.`);
  if (!HASH.test(result.txHash)) throw new Error("QoreX did not return a transaction hash. Check QoreX History before sending again.");
  return result.txHash.toUpperCase();
}
