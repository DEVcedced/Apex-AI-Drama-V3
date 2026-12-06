import { App } from "@capacitor/app";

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
