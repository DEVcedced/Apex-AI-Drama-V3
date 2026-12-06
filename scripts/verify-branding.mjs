import fs from "node:fs";
import assert from "node:assert/strict";

const home = fs.readFileSync("index.html", "utf8");
const auth = fs.readFileSync("auth.html", "utf8");
const config = JSON.parse(fs.readFileSync("capacitor.config.json", "utf8"));
const manifest = JSON.parse(fs.readFileSync("manifest.webmanifest", "utf8"));

assert.match(home, /<title>APEX STREAM/);
assert.match(home, /id="apexSplash"/);
assert.match(home, /#apexSplash\{/);
assert.match(home, /No subscription or VIP membership is required/);
assert.doesNotMatch(home, /VIP membership remains optional|monthly subscription required/i);
assert.match(auth, /APEX[\s\S]{0,80}STREAM/);
assert.equal(config.appName, "APEX STREAM");
assert.equal(manifest.name, "APEX STREAM");
assert.ok(fs.existsSync("assets/apex-mark.svg"));
assert.ok(fs.existsSync("assets/apex-splash.svg"));
console.log("APEX STREAM identity, coins-only copy, PWA icon and splash assets verified.");
