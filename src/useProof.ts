import { useRef, useState } from "react";
import { lookupReceipt } from "./diana";
import { createChallenge, verify, type Challenge, type Receipt, type Verdict } from "./proof";
import { emptySession, loadSession, persist, type Session } from "./session";
import { connectWallet, sendProof } from "./wallet";

export interface Evidence { receipt: Receipt; verdict: Verdict; url?: string }
type Activity = "" | "connect" | "sign" | "read";

export function useProof() {
  const [session, setSession] = useState(loadSession);
  const [activity, setActivity] = useState<Activity>("");
  const [notice, setNotice] = useState("");
  const [evidence, setEvidence] = useState<Evidence | null>(null);
  const locked = useRef(false);

  function save(next: Session) { persist(next); setSession(next); }
  function clearOutcome() { setNotice(""); setEvidence(null); }

  async function run(kind: Activity, action: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setActivity(kind);
    clearOutcome();
    try { await action(); }
    catch (error) { setNotice(error instanceof Error ? error.message : "The request could not be completed."); }
    finally { locked.current = false; setActivity(""); }
  }

  function start(address: string) {
    if (locked.current) return;
    clearOutcome();
    try { save({ challenge: createChallenge(address), hash: "", attempted: false }); }
    catch (error) { setNotice(error instanceof Error ? error.message : "Check the wallet address."); }
  }

  async function read(hash: string, challenge: Challenge) {
    setActivity("read");
    const result = await lookupReceipt(hash, __DIANA_REST__);
    if (result.kind === "pending") {
      setNotice("Diana has not indexed this hash. Check the hash in QoreX History and try reading it again.");
    } else if (result.kind === "unavailable") {
      setNotice(`Diana could not provide a reliable receipt. Your challenge is saved. ${result.detail}`);
    } else {
      setEvidence({ receipt: result.receipt, verdict: verify(challenge, result.receipt), url: result.url });
    }
  }

  return {
    session, activity, notice, evidence,
    start,
    connect: () => run("connect", async () => {
      const challenge = createChallenge(await connectWallet());
      save({ challenge, hash: "", attempted: false });
    }),
    reset: () => { if (!locked.current) { save(emptySession); clearOutcome(); } },
    setHash: (hash: string) => { if (!locked.current) { save({ ...session, hash }); clearOutcome(); } },
    sign: () => run("sign", async () => {
      const challenge = session.challenge;
      if (!challenge || session.attempted) return;
      const hash = await sendProof(challenge, () => {
        save({ ...session, attempted: true });
      });
      save({ challenge, attempted: true, hash });
      await read(hash, challenge);
    }),
    check: () => run("read", async () => {
      if (session.challenge) await read(session.hash, session.challenge);
    }),
  };
}
