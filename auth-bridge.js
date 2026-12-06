import { App } from "@capacitor/app";

function deliver(url) {
  if (!url || typeof url !== "string") return;
  window.dispatchEvent(new CustomEvent("apex:auth-url", { detail: url }));
}

App.addListener("appUrlOpen", ({ url }) => deliver(url));
App.getLaunchUrl().then((result) => {
  if (result && result.url) deliver(result.url);
}).catch((error) => console.error("APEX launch URL retrieval failed.", error));
