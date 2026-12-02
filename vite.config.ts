import react from "@vitejs/plugin-react";
import { getNetwork } from "@qorechain/sdk";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  base: "./",
  define: { __DIANA_REST__: JSON.stringify(getNetwork("testnet").endpoints.rest) },
  server: { port: 5173 },
});
