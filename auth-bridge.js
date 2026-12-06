import { App } from "@capacitor/app";
import { SplashScreen } from "@capacitor/splash-screen";

const splashStartedAt = Date.now();
let splashDismissed = false;

async function dismissSplash() {
  if (splashDismissed) return;
  splashDismissed = true;

  const minimumVisibleMs = 1100;
  const elapsedMs = Date.now() - splashStartedAt;
  const remainingMs = Math.max(0, minimumVisibleMs - elapsedMs);

  if (remainingMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, remainingMs));
  }

  await new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(resolve));
  });

  try {
    await SplashScreen.hide({ fadeOutDuration: 220 });
  } catch {
    // Native splash may already have been dismissed by the platform.
  }
}

function onAppDomReady() {
  void dismissSplash();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", onAppDomReady, { once: true });
} else {
  onAppDomReady();
}

// Fail-safe: never leave the user staring at the native splash indefinitely.
setTimeout(() => {
  if (!splashDismissed) void dismissSplash();
}, 4500);

function deliver(url) {
  if (!url || typeof url !== "string") return;
  window.__apexNativeAuthPending = true;
  if (typeof window.handleNativeAuthUrl === "function") {
    window.dispatchEvent(new CustomEvent("apex:auth-url", { detail: url }));
  } else {
    window.__apexPendingAuthUrl = url;
  }
}

App.addListener("appUrlOpen", ({ url }) => deliver(url));
App.getLaunchUrl().then((result) => {
  if (result && result.url) deliver(result.url);
}).catch(() => {});
