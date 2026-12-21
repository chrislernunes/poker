#!/usr/bin/env node
/**
 * Nitro bundles @electric-sql/pglite into `_libs/*.mjs` and drops the sibling
 * wasm/data files. PGLite then opens `pglite.data` next to that bundle and
 * crashes on Vercel with ENOENT. Copy them beside every bundled module.
 */
import { cpSync, existsSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";

const roots = [".vercel/output", ".output"];
const assets = [
  "node_modules/@electric-sql/pglite/dist/pglite.data",
  "node_modules/@electric-sql/pglite/dist/pglite.wasm",
  "node_modules/@electric-sql/pglite/dist/initdb.wasm",
];

function walk(dir, hits) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, hits);
    else if (name.includes("pglite") && name.endsWith(".mjs")) hits.push(path);
  }
}

const hits = [];
for (const root of roots) {
  if (existsSync(root)) walk(root, hits);
}

if (hits.length === 0) {
  console.log("[pglite] no bundled module found — nothing to copy");
  process.exit(0);
}

for (const hit of hits) {
  const dir = dirname(hit);
  for (const asset of assets) {
    const dest = join(dir, asset.split("/").pop());
    cpSync(asset, dest);
  }
  console.log(`[pglite] assets next to ${hit}`);
}
