#!/usr/bin/env node

import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";

const extensionDir = path.resolve(process.argv[2] || "");
if (!process.argv[2]) {
  console.error("Usage: node scripts/validate_extension.mjs <extension-directory>");
  process.exit(2);
}

const requiredFiles = [
  "manifest.json",
  "dashboard.html",
  "dashboard.js",
  "styles.css",
  "background.js",
  "content.js",
  "demo.html",
  "demo.js",
  "lib/parser.js",
];

const failures = [];
const checks = [];

function check(condition, message) {
  if (condition) checks.push(message);
  else failures.push(message);
}

for (const relative of requiredFiles) {
  try {
    await fs.access(path.join(extensionDir, relative));
    checks.push(`required file: ${relative}`);
  } catch {
    failures.push(`missing required file: ${relative}`);
  }
}

let manifest = {};
try {
  manifest = JSON.parse(await fs.readFile(path.join(extensionDir, "manifest.json"), "utf8"));
} catch (error) {
  failures.push(`manifest.json is invalid: ${error.message}`);
}

check(manifest.manifest_version === 3, "Manifest V3");
check(typeof manifest.background?.service_worker === "string", "background service worker declared");

const requiredHosts = manifest.host_permissions || [];
check(
  !requiredHosts.some((origin) => origin === "http://*/*" || origin === "https://*/*" || origin === "<all_urls>"),
  "no broad required host permission",
);

const optionalHosts = manifest.optional_host_permissions || [];
check(
  optionalHosts.includes("http://*/*") && optionalHosts.includes("https://*/*"),
  "HTTP(S) access is optional and requested at runtime",
);

check(!(manifest.permissions || []).includes("cookies"), "does not request cookie access");
check(!(manifest.permissions || []).includes("debugger"), "does not request debugger access");

for (const htmlFile of ["dashboard.html", "demo.html"]) {
  try {
    const html = await fs.readFile(path.join(extensionDir, htmlFile), "utf8");
    check(!/<script(?![^>]*\bsrc=)[^>]*>/iu.test(html), `${htmlFile} has no inline scripts`);
  } catch {
    // Missing files are already reported above.
  }
}

try {
  const content = await fs.readFile(path.join(extensionDir, "content.js"), "utf8");
  check(content.includes('status: "manual"'), "uncertain pages stop for manual handling");
  check(!content.includes("chrome.cookies"), "content script does not read cookies");
} catch {
  // Missing file is already reported above.
}

try {
  const parserUrl = `${pathToFileURL(path.join(extensionDir, "lib/parser.js")).href}?validation=${Date.now()}`;
  const { parseChatRecords } = await import(parserUrl);
  const positive = parseChatRecords("小林 10:22\n帮忙点个赞\nhttps://example.com/work/1");
  const negative = parseChatRecords("已经点赞，不用再点\nhttps://example.com/work/2");
  check(positive.items.length === 1 && positive.items[0].intent === "点赞", "parser recognizes an explicit like request");
  check(negative.items.length === 0, "parser rejects completed/negative context");
} catch (error) {
  failures.push(`parser smoke test failed: ${error.message}`);
}

for (const message of checks) console.log(`[ok] ${message}`);
for (const message of failures) console.error(`[fail] ${message}`);

if (failures.length) {
  console.error(`Validation failed with ${failures.length} issue(s).`);
  process.exit(1);
}

console.log(`Validation passed with ${checks.length} checks.`);
