import { useMemo, useState, type FormEvent } from "react";
import { runExample, sampleChallenge, scenarios, type Scenario } from "./examples";
import { checkLabels, type Challenge } from "./proof";
import { useProof, type Evidence } from "./useProof";
import "./style.css";

function CopyValue({ label, value }: { label: string; value: string }) {
  const [status, setStatus] = useState("");
  async function copy() {
    try { await navigator.clipboard.writeText(value); setStatus("Copied"); }
    catch { setStatus("Select the text to copy"); }
  }
  return <div className="datum"><div className="datum-head"><span>{label}</span>
    <button type="button" className="textbtn" onClick={copy} aria-label={`Copy ${label.toLowerCase()}`}>{status || "Copy"}</button>
    </div><code>{value}</code></div>;
}

function ChallengeValues({ challenge }: { challenge: Challenge }) {
  return <div className="values">
    <CopyValue label="Sender and recipient" value={challenge.address} />
    <CopyValue label="Memo" value={challenge.memo} />
    <div className="datum inline"><span>Amount</span><code>0.000001 QOR <small>· 1 uqor</small></code></div>
  </div>;
}

function ReceiptPanel({ evidence, sample, reading, onExample }: {
  evidence: Evidence | null; sample: boolean; reading: boolean; onExample: () => void;
}) {
  const verdict = evidence?.verdict;
  const passed = verdict?.checks.filter((check) => check.pass).length ?? 0;
  const title = verdict ? (verdict.passed ? "Proof matched" : "Proof mismatch") :
    (reading ? "Reading Diana…" : "Awaiting transaction");
  return <section className="receipt" aria-labelledby="receipt-heading">
    <div className="receipt-head">
      <div className="receipt-kicker"><span>{sample ? "Synthetic receipt" : "Verification receipt"}</span>
        <span className="checks-count">{verdict ? passed : "0"} / 8 checks</span></div>
      <h2 id="receipt-heading" aria-live="polite">{title}</h2>
      <p>{verdict ? (verdict.passed ? "Every check matches the issued challenge." : "Review the highlighted fields below.") :
        "Checks appear here after a transaction lookup."}</p>
    </div>
    <ul className="checks">{Object.entries(checkLabels).map(([id, label]) => {
      const item = verdict?.checks.find((check) => check.id === id);
      const state = item ? (item.pass ? "pass" : "fail") : "waiting";
      return <li key={id} className={state}>
        <span className="indicator" aria-label={item ? (item.pass ? "Passed" : "Mismatch") : "Waiting"}>{item ? (item.pass ? "✓" : "×") : "·"}</span>
        <div className="check-text"><span>{label}</span>{item && <code>{item.detail}</code>}</div>
        {item && !item.pass && <small className="mismatch">Mismatch</small>}
      </li>;
    })}</ul>
    <div className="receipt-foot">{evidence?.url ? <a href={evidence.url} target="_blank" rel="noreferrer">Open Diana receipt ↗</a> :
      sample ? <span>Example data · offline</span> : <button type="button" className="textbtn" onClick={onExample}>Preview an example receipt →</button>}</div>
  </section>;
}

export function App() {
  const live = useProof();
  const [mode, setMode] = useState<"live" | "examples">("live");
  const [address, setAddress] = useState("");
  const [selected, setSelected] = useState<Scenario>("match");
  const sample = useMemo(() => runExample(selected), [selected]);
  const busy = !!live.activity;
  const { challenge } = live.session;
  function start(event: FormEvent) { event.preventDefault(); live.start(address); }
  return <>
    <header className="mast"><div className="mast-inner"><a className="brand" href="./" aria-label="MemoMatch home"><span className="brand-icon" aria-hidden="true">≋</span>MemoMatch</a>
      <span className="network"><i aria-hidden="true" />Diana testnet</span></div></header>
    <main>
      <div className="intro"><h1>Wallet proof verifier<span>.</span></h1>
        <p>Check that a QoreChain wallet signed a one‑micro‑QOR transfer to itself with the exact memo you issued.</p></div>
      <nav aria-label="Workspace" className="switcher">
        <button aria-pressed={mode === "live"} onClick={() => setMode("live")}>Live proof</button>
        <button aria-pressed={mode === "examples"} onClick={() => setMode("examples")}>Examples</button>
      </nav>
      <div className="workspace">
        <div className="left">
          {mode === "live" ? <>
            <section className="card">
              <h2>{challenge ? "Your challenge" : "Create a challenge"}</h2>
              {challenge ? <>
                <p>Use this account on Diana. QoreX displays the testnet fee before you approve.</p>
                <ChallengeValues key={challenge.memo} challenge={challenge} />
                {live.session.attempted ? <p className="hint">A signing request was opened. Copy the hash from QoreX History to check it. If you rejected the request, start a new challenge.</p> :
                  <button className="primary" disabled={busy} onClick={live.sign}>{live.activity === "sign" ? "Waiting for QoreX…" : "Send with QoreX"} <span aria-hidden="true">↗</span></button>}
                <button className="textbtn reset" disabled={busy} onClick={live.reset}>Start a new challenge</button>
              </> : <>
                <p>Switch QoreX to Testnet and connect the account you want to prove.</p>
                <button className="primary" disabled={busy} onClick={live.connect}>{live.activity === "connect" ? "Connecting…" : "Connect QoreX"} <span aria-hidden="true">↗</span></button>
                <div className="divider"><span>or use a public wallet address</span></div>
                <form onSubmit={start}><label htmlFor="address">Diana wallet address</label><input className="mono" id="address" placeholder="qor1…" autoComplete="off" spellCheck={false} value={address} maxLength={100} onChange={(e) => setAddress(e.target.value)} disabled={busy} />
                  <button className="secondary" disabled={busy || !address.trim()}>Create challenge <span aria-hidden="true">→</span></button></form>
              </>}
            </section>
            {challenge && <section className="card"><h2>Verify transaction</h2>
              <p>Use the hash of the self-transfer. You can also send manually from QoreX with the details above.</p>
              <form onSubmit={(e) => { e.preventDefault(); void live.check(); }}><label htmlFor="hash">Transaction hash</label>
                <input className="mono" id="hash" spellCheck={false} autoComplete="off" placeholder="64 hexadecimal characters" maxLength={128} value={live.session.hash} onChange={(e) => live.setHash(e.target.value)} disabled={busy} />
                <button className="secondary" disabled={busy || !live.session.hash.trim()}>{live.activity === "read" ? "Reading receipt…" : "Check receipt"} <span aria-hidden="true">→</span></button>
              </form></section>}
            {live.notice && <p role="alert" className="notice">{live.notice}</p>}
          </> : <section className="card"><h2>Example transactions</h2><p>Compare three synthetic receipts against the same wallet and memo.</p>
            <div className="scenarios">{scenarios.map((s) => <button key={s.id} className="scenario" aria-pressed={selected === s.id} onClick={() => setSelected(s.id)}>
              <span><strong>{s.title}</strong><small>{s.description}</small></span><span aria-hidden="true">{selected === s.id ? "●" : "○"}</span></button>)}</div>
            <h3>Expected challenge</h3><ChallengeValues challenge={sampleChallenge} /></section>}
        </div>
        <ReceiptPanel evidence={mode === "examples" ? sample : live.evidence} sample={mode === "examples"} reading={live.activity === "read"} onExample={() => setMode("examples")} />
      </div>
    </main>
    <footer><span>MemoMatch · QoreChain Diana</span><div><a href="https://dashboard.qorechain.io/faucet" target="_blank" rel="noreferrer">Testnet faucet ↗</a>
      <a href="https://docs.qorechain.io/qorex/dapp-integration/" target="_blank" rel="noreferrer">QoreX docs ↗</a></div></footer>
  </>;
}
