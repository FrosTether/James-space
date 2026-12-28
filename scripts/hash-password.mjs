#!/usr/bin/env node
/**
 * Print an ADMIN_PASSWORD_HASH value for wrangler secret put.
 * Usage: node scripts/hash-password.mjs 'your-password'
 * The password is read from argv only for local operator use; prefer a prompt
 * in shared environments so the value is not stored in shell history.
 */
import { webcrypto } from "node:crypto";

const password = process.argv[2];
if (!password) {
  console.error("Usage: node scripts/hash-password.mjs <password>");
  process.exit(1);
}

const iterations = 100_000;
const salt = webcrypto.getRandomValues(new Uint8Array(16));
const key = await webcrypto.subtle.importKey(
  "raw",
  new TextEncoder().encode(password),
  "PBKDF2",
  false,
  ["deriveBits"],
);
const bits = await webcrypto.subtle.deriveBits(
  { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
  key,
  256,
);

const b64 = (bytes) => Buffer.from(bytes).toString("base64");
console.log(`pbkdf2$${iterations}$${b64(salt)}$${b64(new Uint8Array(bits))}`);
