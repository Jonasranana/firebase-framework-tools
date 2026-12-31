// Compteur anonyme du parcours de /pac et du simulateur : ce que le site a le droit de compter.
// Aucune donnée personnelle : une étape, la page d'où elle vient, et si la page est ouverte dans l'appli
// Facebook ou Instagram (les clics venus des jeux et des autres applis s'ouvrent dans le navigateur du téléphone).
const ETAPES = /^(page|page_vue|chauffage|choix_rappel|choix_simulation|rappel_envoye|appel|arrivee|q[1-9]|q1[0-2]|coordonnees|resultat|tel_commence|lead|radiateurs_(oui|non|nsp))$/;
// Étapes comptées aussi à part pour les visiteurs de Facebook et Instagram (« fb_page », « fb_lead »…).
const ETAPES_FB = /^(page|page_vue|chauffage|resultat|tel_commence|lead)$/;

/** Corps reçu (texte, tampon ou objet) → `{ src, etapes, titre }`, ou `null` si l'étape est inconnue. */
function lireEtape(corps) {
  let b = corps;
  if (typeof b === "string") b = JSON.parse(b || "{}");
  else if (Buffer.isBuffer(b)) b = JSON.parse(b.toString("utf8") || "{}");
  let src = String(b?.src ?? "").replace(/[^a-z0-9_-]/gi, "").slice(0, 40) || "site";
  if (src.startsWith("ab_")) src = "site";
  const etape = String(b?.etape ?? "");
  if (!ETAPES.test(etape)) return null;
  const etapes = [etape];
  if (b?.fb === 1 && ETAPES_FB.test(etape)) etapes.push(`fb_${etape}`);
  // Test des titres de /pac : visites et demandes envoyées comptées aussi par titre (A ou B).
  const titre = (b?.t === "A" || b?.t === "B") && /^(page|lead)$/.test(etape) ? { t: b.t, etape } : null;
  return { src, etapes, titre };
}

module.exports = { lireEtape };
