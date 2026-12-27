// Captures pour l'App Store : la vraie appli dans un iPhone 6,9 pouces et un iPad 13 pouces simulés, sur les clients inventés de la démo.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
const sim = (...a) => execFileSync("xcrun", ["simctl", ...a], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
const attendre = (s) => new Promise((r) => setTimeout(r, s * 1000));
const appareils = Object.entries(JSON.parse(sim("list", "devices", "available", "-j")).devices).filter(([k]) => /iOS/.test(k)).sort(([a], [b]) => b.localeCompare(a, "en", { numeric: true })).flatMap(([, d]) => d);
// Ce que la page exécute toutes les 2 s : renvoie vrai quand le texte attendu est affiché, après le geste demandé (une seule fois).
const pret = (texte, geste = "", avant = "Clients") => `(()=>{const t=document.body.innerText;if(!t.includes(${JSON.stringify(avant)}))return false;if(!window.gesteFait){window.gesteFait=Date.now();${geste}}return Date.now()-window.gesteFait>4000&&t.includes(${JSON.stringify(texte)})})()`;
const toucher = (texte) => `[...document.querySelectorAll("nav button,main button")].find((b)=>b.textContent.trim().startsWith(${JSON.stringify(texte)}))?.click();`;
const client = (nom) => `[...document.querySelectorAll("main *")].filter((e)=>e.textContent.trim()===${JSON.stringify(nom)}).pop()?.click();`;
const formulaire = `const i=document.querySelector("main input[placeholder*='ville']");if(!i){window.gesteFait=0;return false}Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(i,"Olivier Renaud");i.dispatchEvent(new Event("input",{bubbles:true}));setTimeout(()=>i.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",bubbles:true})),500);setTimeout(()=>document.activeElement?.blur(),900);`;
export const VUES = {
  iphone: [
    ["1-clients", "/admin#leads", pret("Hélène Marchand")],
    ["2-fiche", "/admin#leads", pret("Commenter", client("Sylvie Aubert"), "Sylvie Aubert")],
    ["3-rappels", "/admin?raccourci=rappels", pret("Sylvie Aubert")],
    ["4-chantiers", "/admin#planning", pret("Olivier Renaud")],
    ["5-formulaire", "/admin#terrain", pret("Le logement", formulaire, "Pré-visite")],
    ["6-notifs", "/admin#leads", pret("Tout marquer comme lu", toucher("Notifs"), "Notifs")],
  ],
  ipad: [
    ["1-clients", "/admin#leads", pret("Hélène Mar")],
    ["2-chantiers", "/admin#planning", pret("Christine Barbier", "", "Décembre")],
    ["3-formulaire", "/admin#terrain", pret("Le logement", formulaire, "Pré-visite")],
  ],
};
// « appareils » dans demande.json : pour n'en refaire qu'un.
const voulus = JSON.parse(readFileSync("demande.json", "utf8")).appareils ?? ["iphone", "ipad"];
for (const [nom, motif] of [["iphone", /^iPhone \d+ Pro Max$/], ["ipad", /^iPad Pro 13/]].filter(([n]) => voulus.includes(n))) {
  const a = appareils.find((x) => motif.test(x.name));
  if (!a) throw new Error(`Pas d'appareil simulé pour ${nom}`);
  console.log(nom, a.name);
  // Appareil en français : réglé après un premier démarrage, puis redémarré.
  if (a.state !== "Booted") sim("boot", a.udid);
  sim("bootstatus", a.udid);
  sim("spawn", a.udid, "defaults", "write", "-g", "AppleLanguages", "-array", "fr-FR");
  sim("spawn", a.udid, "defaults", "write", "-g", "AppleLocale", "-string", "fr_FR");
  sim("shutdown", a.udid);
  sim("boot", a.udid);
  sim("bootstatus", a.udid);
  sim("status_bar", a.udid, "override", "--time", "9:41", "--batteryState", "charged", "--batteryLevel", "100", "--cellularBars", "4", "--wifiBars", "3");
  sim("install", a.udid, "build/Build/Products/Debug-iphonesimulator/CRMIP5.app");
  for (const [vue, page, quand] of VUES[nom]) {
    const marque = `${sim("get_app_container", a.udid, "fr.ip5energie.crm", "data").trim()}/Documents/pret`;
    rmSync(marque, { force: true });
    execFileSync("xcrun", ["simctl", "launch", "--terminate-running-process", a.udid, "fr.ip5energie.crm"], { env: { ...process.env, SIMCTL_CHILD_CRM_PAGE: page, SIMCTL_CHILD_CRM_PRET: quand } });
    const debut = Date.now();
    while (!existsSync(marque) && Date.now() - debut < 180_000) await attendre(2);
    console.log(vue, existsSync(marque) ? "prête" : "PAS PRÊTE", `${Math.round((Date.now() - debut) / 1000)} s`);
    await attendre(nom === "ipad" ? 25 : 0); // Le grand écran de l'iPad se dessine plus lentement que la page ne le dit.
    sim("io", a.udid, "screenshot", "--type=png", "--mask=ignored", `../vues/${nom}-${vue}.png`);
  }
  sim("shutdown", a.udid);
}
