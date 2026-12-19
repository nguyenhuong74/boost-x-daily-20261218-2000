// boost-x-daily-20261218-2000 entry validator.
//
// Reads POSTS.json, makes sure it lists between one and four X status
// URLs that all belong to a single handle, carry distinct status ids,
// and contain no placeholder values. When every check passes, the file
// is copied byte-for-byte into the output directory and the copy is
// read back and compared against the original bytes.
//
// Environment:
//   MAKEFUN_BOT_DIR    directory holding POSTS.json (default ".")
//   MAKEFUN_OUTPUT_DIR directory receiving the copy (default "/output")
//
// Node 22+, standard library only.

import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const botDir: string = process.env.MAKEFUN_BOT_DIR ?? ".";
const outputDir: string = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const sourcePath: string = join(botDir, "POSTS.json");
const targetPath: string = join(outputDir, "POSTS.json");

const STATUS_URL: RegExp =
  /^https:\/\/x\.com\/([A-Za-z0-9_]{1,15})\/status\/([0-9]{5,25})$/;
const PLACEHOLDER: RegExp =
  /(placeholder|replace|example|your[-_ ]?(handle|username|post)|todo|xxx)/i;

function fail(message: string): never {
  console.error(`POSTS.json check failed: ${message}`);
  process.exit(1);
}

const raw: Buffer = readFileSync(sourcePath);

let parsed: unknown;
try {
  parsed = JSON.parse(raw.toString("utf8"));
} catch {
  fail("file is not valid JSON");
}

if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
  fail("top level must be a JSON object");
}

const posts: unknown = (parsed as Record<string, unknown>).posts;
if (!Array.isArray(posts)) {
  fail('"posts" must be an array');
}
if (posts.length < 1 || posts.length > 4) {
  fail(`"posts" must hold 1 to 4 URLs, found ${posts.length}`);
}

const handles: Set<string> = new Set();
const statusIds: Set<string> = new Set();

for (const entry of posts) {
  if (typeof entry !== "string") {
    fail("every post must be a string URL");
  }
  if (PLACEHOLDER.test(entry)) {
    fail(`placeholder value is not allowed: ${entry}`);
  }
  const match: RegExpMatchArray | null = entry.match(STATUS_URL);
  if (match === null) {
    fail(`not an https://x.com/<handle>/status/<id> URL: ${entry}`);
  }
  if (/^0+$/.test(match[2])) {
    fail(`placeholder status id: ${match[2]}`);
  }
  handles.add(match[1].toLowerCase());
  if (statusIds.has(match[2])) {
    fail(`duplicate status id: ${match[2]}`);
  }
  statusIds.add(match[2]);
}

if (handles.size !== 1) {
  fail(`all posts must share one handle, found ${handles.size}`);
}

mkdirSync(outputDir, { recursive: true });
copyFileSync(sourcePath, targetPath);

const copied: Buffer = readFileSync(targetPath);
if (!copied.equals(raw)) {
  fail("copied file does not match the original bytes");
}

console.log(
  `OK: ${posts.length} post(s) from @${[...handles][0]} copied to ${targetPath}`,
);
