// Les écrans à photographier (essayés aussi dans un navigateur) : ce que la page exécute toutes les 2 s renvoie vrai
// quand le texte attendu est affiché, après le geste demandé (une seule fois). Textes de l'appli au 28/12/2026.
const pret = (texte, geste = "", avant = "Clients") => `(()=>{const t=document.body.innerText;if(!t.includes(${JSON.stringify(avant)}))return false;if(!window.gesteFait){window.gesteFait=Date.now();${geste}}return Date.now()-window.gesteFait>4000&&t.includes(${JSON.stringify(texte)})})()`;
const toucher = (texte) => `[...document.querySelectorAll("nav button,[role=tab]")].find((b)=>b.textContent.trim().startsWith(${JSON.stringify(texte)}))?.click();`;
const fiche = (nom) => `[...document.querySelectorAll(".tel-l")].find((e)=>e.innerText.includes(${JSON.stringify(nom)}))?.querySelector("button")?.click();`;
const formulaire = `const i=document.querySelector("input[placeholder='Nom, ville ou téléphone']");if(!i){window.gesteFait=0;return false}Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(i,"Olivier Renaud");i.dispatchEvent(new Event("input",{bubbles:true}));setTimeout(()=>i.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",bubbles:true})),500);setTimeout(()=>document.activeElement?.blur(),900);`;
export const VUES = {
  iphone: [
    ["1-clients", "/admin#leads", pret("Appeler", "", "Hélène Marchand")],
    ["2-fiche", "/admin#leads", pret("Commentaires", fiche("Sylvie Aubert"), "Sylvie Aubert")],
    ["3-planning", "/admin#planning", pret("Bruno Lefranc", "", "Ma journée")],
    ["4-chantiers", "/admin#planning", pret("À organiser", toucher("À organiser"), "À organiser")],
    ["5-formulaire", "/admin#terrain", pret("Le logement", formulaire, "Pré-visite")],
    ["6-notifs", "/admin#leads", pret("Tout est vu", toucher("Notifs"), "Notifs")],
  ],
  ipad: [
    ["1-clients", "/admin#leads", pret("Appeler", "", "Hélène Marchand")],
    ["2-chantiers", "/admin#planning", pret("À organiser", toucher("À organiser"), "À organiser")],
    ["3-formulaire", "/admin#terrain", pret("Le logement", formulaire, "Pré-visite")],
  ],
};
