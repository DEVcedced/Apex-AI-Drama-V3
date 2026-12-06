import fs from "node:fs";
import path from "node:path";

const mirror = 'maven { url "https://maven-central.storage-download.googleapis.com/maven2/" }';
const settingsPath = path.resolve("android/settings.gradle");
const rootBuildPath = path.resolve("android/build.gradle");

function patchRepositories(file, { buildscriptOnly = false } = {}) {
  if (!fs.existsSync(file)) return 0;
  let source = fs.readFileSync(file, "utf8");
  if (source.includes("maven-central.storage-download.googleapis.com")) return 0;

  if (buildscriptOnly) {
    const start = source.indexOf("buildscript");
    if (start < 0) return 0;
    const repoIndex = source.indexOf("repositories", start);
    if (repoIndex < 0) return 0;
    const braceIndex = source.indexOf("{", repoIndex);
    if (braceIndex < 0) throw new Error(`Malformed repositories block in ${file}`);
    source = source.slice(0, braceIndex + 1) + "\n        " + mirror + source.slice(braceIndex + 1);
    fs.writeFileSync(file, source);
    return 1;
  }

  let count = 0;
  source = source.replace(/repositories\s*\{/g, (block) => {
    count += 1;
    return block + "\n        " + mirror;
  });
  if (count > 0) fs.writeFileSync(file, source);
  return count;
}

const settingsCount = patchRepositories(settingsPath);
if (settingsCount < 1) {
  throw new Error("No repositories block found in Android settings.gradle; refusing to build without the Maven Central mirror.");
}
const settings = fs.readFileSync(settingsPath, "utf8");
const strictSettingsRepositories = /FAIL_ON_PROJECT_REPOS/.test(settings);
const rootCount = strictSettingsRepositories
  ? patchRepositories(rootBuildPath, { buildscriptOnly: true })
  : patchRepositories(rootBuildPath);
console.log(`Configured Maven Central mirror in ${settingsCount} settings repository block(s) and ${rootCount} root Gradle repository block(s).`);
