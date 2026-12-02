# MemoMatch

A browser app for checking whether a QoreChain Diana wallet signed a specific one-micro-QOR self-transfer. It explains each mismatch, including a faucet deposit submitted in place of a wallet proof.

## Run

Use Node 22.12 or newer and npm. Install and start the app from this directory.

```sh
npm ci
npm run dev
```

For a live send, open the local URL in a browser with QoreX unlocked and set to Testnet. Fund the wallet with enough test QOR for the transfer and the fee shown by QoreX. Examples run offline after the page loads. The manual flow works with a separate mobile wallet.

1. Connect QoreX or enter a public qor1 address to generate a fresh memo.
2. Choose **Send with QoreX**, or manually send **0.000001 QOR** to the same address with the displayed memo. Review the amount, destination and fee in QoreX.
3. Read the resulting hash. After a manual send, paste it from QoreX History. If the hash is still indexing, retry **Check receipt**. The challenge survives a refresh in the same tab.

## Architecture

| Component | Responsibility |
| --- | --- |
| React UI and session | Display the issued challenge, track a pending send, and show field-by-field results. Only public challenge data and a transaction hash go in session storage. |
| Native wallet adapter | Recheck the active QoreX address, encode one Cosmos bank MsgSend and hand it to QoreX for approval, hybrid signing and broadcast to qorechain-diana. |
| Diana REST client | Confirm the node's network ID, retrieve the committed transaction by hash, check the returned hash and fall back to a second public Diana node on lookup errors. |
| Proof verifier | Check the network, committed success, single bank message, sender, recipient, exactly 1 uqor, exact memo and hybrid evidence. |
| Examples | Feed synthetic matching, faucet and wrong-memo receipts through the same parser and verifier. |

The hybrid check requires a 64-byte classical signature, a 4,627-byte PQ signature under algorithm ID 1, and a verified hybrid event for the transfer sender. The app relies on the public node's report of signature verification. Anyone can inspect a public receipt. Production authentication would require server-issued challenges bound to a session, expiration and atomic single-use consumption.

The app was generated with create-qorechain-dapp 0.14.0 using the fullstack-web testnet template. Vite reads the primary testnet REST endpoint from the QoreChain SDK at build time. Fonts ship with the app. No database, API key, custom contract or backend is required.

## Verify and deploy

```sh
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm run preview
```

Deploy the generated dist directory to an HTTPS static host. For browser tests against an existing Chromium install, set CHROMIUM_PATH to its executable path. For a historical read-only check, supply the expected address and memo independently.

```sh
npm run check:live -- HASH EXPECTED_ADDRESS EXPECTED_MEMO
```

The command exits with 0 for an exact match, 1 for a mismatch and 2 for a pending or unavailable receipt. A prior festival registration proof uses a different memo from a new MemoMatch challenge. To record a project demonstration, create a new challenge and show the resulting Diana receipt.

[QoreX integration](https://docs.qorechain.io/qorex/dapp-integration/) · [QoreChain faucet](https://dashboard.qorechain.io/faucet)
