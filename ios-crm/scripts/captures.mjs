// Captures pour l'App Store : la vraie appli dans un iPhone 6,9 pouces et un iPad 13 pouces simulés, sur les clients inventés de la démo.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { VUES } from "./vues.mjs";
const sim = (...a) => execFileSync("xcrun", ["simctl", ...a], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
const attendre = (s) => new Promise((r) => setTimeout(r, s * 1000));
const appareils = Object.entries(JSON.parse(sim("list", "devices", "available", "-j")).devices).filter(([k]) => /iOS/.test(k)).sort(([a], [b]) => b.localeCompare(a, "en", { numeric: true })).flatMap(([, d]) => d);
// « appareils » dans demande.json : pour n'en refaire qu'un.
const voulus = process.env.APPAREIL ? [process.env.APPAREIL] : JSON.parse(readFileSync("demande.json", "utf8")).appareils ?? ["iphone", "ipad"];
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
  sim("status_bar", a.udid, "override", "--time", new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }), "--batteryState", "charged", "--batteryLevel", "100", "--cellularBars", "4", "--wifiBars", "3");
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
