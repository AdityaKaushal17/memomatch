import { MEMO, validAddress, type Challenge } from "./proof";

export interface Session {
  challenge: Challenge | null;
  hash: string;
  attempted: boolean;
}
export const emptySession: Session = { challenge: null, hash: "", attempted: false };
const key = "memomatch:diana:v1";

export function loadSession(): Session {
  try {
    const data = JSON.parse(sessionStorage.getItem(key) || "null");
    const c = data?.challenge;
    if (!c || typeof c.address !== "string" || !validAddress(c.address) ||
        typeof c.memo !== "string" || !MEMO.test(c.memo)) return emptySession;
    return { challenge: { address: c.address, memo: c.memo }, attempted: data.attempted === true,
      hash: typeof data.hash === "string" ? data.hash.slice(0, 128) : "" };
  } catch { return emptySession; }
}

export function persist(session: Session): void {
  try {
    if (session.challenge) sessionStorage.setItem(key, JSON.stringify(session));
    else sessionStorage.removeItem(key);
  } catch { /* The in-memory challenge still works if the browser disables storage. */ }
}
