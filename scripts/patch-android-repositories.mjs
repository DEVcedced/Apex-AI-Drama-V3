import fs from "node:fs";
import path from "node:path";

const file = path.resolve("android/settings.gradle");
if (!fs.existsSync(file)) throw new Error("Android settings.gradle was not generated.");
let source = fs.readFileSync(file, "utf8");
const mirror = 'maven { url "https://maven-central.storage-download.googleapis.com/maven2/" }';
if (!source.includes("maven-central.storage-download.googleapis.com")) {
  let count = 0;
  source = source.replace(/repositories\s*\{/g, (block) => {
    count += 1;
    return block + "\n        " + mirror;
  });
  if (count < 2) throw new Error("Expected pluginManagement and dependency repositories in settings.gradle; refusing an incomplete repository patch.");
  fs.writeFileSync(file, source);
}
console.log("Configured Google-hosted Maven Central mirror before standard repositories to reduce Maven Central 429 build failures.");
