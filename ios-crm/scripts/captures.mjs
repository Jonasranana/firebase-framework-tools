// Captures pour l'App Store : la vraie appli dans un iPhone 6,9 pouces et un iPad 13 pouces simulés, sur les clients inventés de la démo.
import { execFileSync } from "node:child_process";
const sim = (...a) => execFileSync("xcrun", ["simctl", ...a], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
const attendre = (s) => new Promise((r) => setTimeout(r, s * 1000));
const appareils = Object.entries(JSON.parse(sim("list", "devices", "available", "-j")).devices).filter(([k]) => /iOS/.test(k)).sort(([a], [b]) => b.localeCompare(a, "en", { numeric: true })).flatMap(([, d]) => d);
const toucher = (texte) => `[...document.querySelectorAll("nav button,main button")].find((b)=>b.textContent.trim().startsWith(${JSON.stringify(texte)}))?.click()`;
const formulaire = `(()=>{const i=document.querySelector("main input[placeholder*='ville']");Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(i,"Olivier Renaud");i.dispatchEvent(new Event("input",{bubbles:true}));setTimeout(()=>i.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",bubbles:true})),500);setTimeout(()=>document.activeElement?.blur(),900)})()`;
const VUES = {
  iphone: [["1-clients", "/admin#leads"], ["2-fiche", "/admin?lead=demo16"], ["3-rappels", "/admin?raccourci=rappels"], ["4-chantiers", "/admin#planning"], ["5-formulaire", "/admin#terrain", formulaire], ["6-notifs", "/admin#leads", toucher("Notifs")]],
  ipad: [["1-clients", "/admin#leads"], ["2-chantiers", "/admin#planning"], ["3-formulaire", "/admin#terrain", formulaire]],
};
for (const [nom, motif] of [["iphone", /^iPhone \d+ Pro Max$/], ["ipad", /^iPad Pro 13/]]) {
  const a = appareils.find((x) => motif.test(x.name));
  if (!a) throw new Error(`Pas d'appareil simulé pour ${nom}`);
  console.log(nom, a.name);
  if (a.state !== "Booted") sim("boot", a.udid);
  sim("bootstatus", a.udid);
  sim("status_bar", a.udid, "override", "--time", "9:41", "--batteryState", "charged", "--batteryLevel", "100", "--cellularBars", "4", "--wifiBars", "3");
  sim("install", a.udid, "build/Build/Products/Debug-iphonesimulator/CRMIP5.app");
  for (const [vue, page, geste] of VUES[nom]) {
    execFileSync("xcrun", ["simctl", "launch", "--terminate-running-process", a.udid, "fr.ip5energie.crm"], { env: { ...process.env, SIMCTL_CHILD_CRM_PAGE: page, ...(geste ? { SIMCTL_CHILD_CRM_GESTE: geste } : {}) } });
    await attendre(24);
    sim("io", a.udid, "screenshot", "--type=png", "--mask=ignored", `../vues/${nom}-${vue}.png`);
  }
  sim("shutdown", a.udid);
}
