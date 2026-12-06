import { App } from "@capacitor/app";
import { SplashScreen } from "@capacitor/splash-screen";

document.addEventListener("DOMContentLoaded", () => {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    SplashScreen.hide({ fadeOutDuration: 120 }).catch(() => {});
  }));
}, { once: true });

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
