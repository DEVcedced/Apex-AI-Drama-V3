import fs from "node:fs";
import path from "node:path";

const root = path.resolve("android");
const mirror = 'maven { url "https://maven-central.storage-download.googleapis.com/maven2/" }';
if (!fs.existsSync(root)) throw new Error("Android project has not been generated.");

function collect(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".gradle" || entry.name === "build") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...collect(full));
    else if (/\.gradle$/.test(entry.name)) files.push(full);
  }
  return files;
}

let patched = 0;
for (const file of collect(root)) {
  let source = fs.readFileSync(file, "utf8");
  if (source.includes("maven-central.storage-download.googleapis.com")) continue;
  let count = 0;
  source = source.replace(/repositories\s*\{/g, (block) => {
    count += 1;
    return block + "\n        " + mirror;
  });
  if (count) {
    fs.writeFileSync(file, source);
    patched += count;
  }
}
console.log(`Maven Central mirror configured in ${patched} Gradle repository block(s); no-op is valid when the generated project uses centralized or plugin-managed repositories.`);
