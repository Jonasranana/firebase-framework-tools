// Résumé d'un lead du formulaire Facebook pour le mail d'alerte (demande de Jonas du 10/12) :
// les réponses du formulaire en clair, le département et un avis rapide (bon profil / à vérifier / pas éligible).
// Fonctions pures, testées dans metaLeadResume.test.js.

// Départements des pages /pac (zones H1 et H2, copie de client/src/lib/departements.ts) ; H3 à part.
const NOMS = {"01": "Ain", "02": "Aisne", "03": "Allier", "04": "Alpes-de-Haute-Provence", "05": "Hautes-Alpes", "07": "Ardèche", "08": "Ardennes", "09": "Ariège", "10": "Aube", "12": "Aveyron", "14": "Calvados", "15": "Cantal", "16": "Charente", "17": "Charente-Maritime", "18": "Cher", "19": "Corrèze", "21": "Côte-d'Or", "22": "Côtes-d'Armor", "23": "Creuse", "24": "Dordogne", "25": "Doubs", "26": "Drôme", "27": "Eure", "28": "Eure-et-Loir", "29": "Finistère", "31": "Haute-Garonne", "32": "Gers", "33": "Gironde", "35": "Ille-et-Vilaine", "36": "Indre", "37": "Indre-et-Loire", "38": "Isère", "39": "Jura", "40": "Landes", "41": "Loir-et-Cher", "42": "Loire", "43": "Haute-Loire", "44": "Loire-Atlantique", "45": "Loiret", "46": "Lot", "47": "Lot-et-Garonne", "48": "Lozère", "49": "Maine-et-Loire", "50": "Manche", "51": "Marne", "52": "Haute-Marne", "53": "Mayenne", "54": "Meurthe-et-Moselle", "55": "Meuse", "56": "Morbihan", "57": "Moselle", "58": "Nièvre", "59": "Nord", "60": "Oise", "61": "Orne", "62": "Pas-de-Calais", "63": "Puy-de-Dôme", "64": "Pyrénées-Atlantiques", "65": "Hautes-Pyrénées", "67": "Bas-Rhin", "68": "Haut-Rhin", "69": "Rhône", "70": "Haute-Saône", "71": "Saône-et-Loire", "72": "Sarthe", "73": "Savoie", "74": "Haute-Savoie", "75": "Paris", "76": "Seine-Maritime", "77": "Seine-et-Marne", "78": "Yvelines", "79": "Deux-Sèvres", "80": "Somme", "81": "Tarn", "82": "Tarn-et-Garonne", "84": "Vaucluse", "85": "Vendée", "86": "Vienne", "87": "Haute-Vienne", "88": "Vosges", "89": "Yonne", "90": "Territoire de Belfort", "91": "Essonne", "92": "Hauts-de-Seine", "93": "Seine-Saint-Denis", "94": "Val-de-Marne", "95": "Val-d'Oise"};
const H3 = {"06": "Alpes-Maritimes", "11": "Aude", "13": "Bouches-du-Rhône", "30": "Gard", "34": "Hérault", "66": "Pyrénées-Orientales", "83": "Var", "2A": "Corse-du-Sud", "2B": "Haute-Corse"};

const propre = (v) => {
  const t = String(v ?? "").replace(/_/g, " ").replace(/\s+/g, " ").trim();
  return t ? t[0].toUpperCase() + t.slice(1) : "";
};
const sansAccent = (v) => String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// Question du formulaire → libellé court du mail (ordre d'affichage).
const QUESTIONS = [
  ["logement", /logement|proprietaire|locataire/, "Logement"],
  ["chauffage", /chauff/, "Chauffage actuel"],
  ["surface", /surface/, "Surface"],
  ["foyer", /foyer|personnes/, "Personnes au foyer"],
  ["projet", /projet|realiser|quand souhait/, "Projet"],
  ["rappel", /rappel/, "Rappel souhaité"],
];

function departement(cp) {
  const c = String(cp ?? "").replace(/\s/g, "");
  if (!/^\d{5}$/.test(c)) return null;
  let code = c.slice(0, 2);
  if (code === "20") code = Number(c) < 20200 ? "2A" : "2B";
  if (code === "97") return { code: c.slice(0, 3), nom: "Outre-mer", h3: false };
  if (H3[code]) return { code, nom: H3[code], h3: true };
  return { code, nom: NOMS[code] ?? "", h3: false };
}

function resumeFacebook(details, postalCode) {
  const r = {};
  const autres = [];
  for (const [k, v] of Object.entries(details ?? {})) {
    if (k === "Formulaire Meta" || !String(v ?? "").trim()) continue;
    const q = QUESTIONS.find(([id, re]) => !r[id] && re.test(sansAccent(k)));
    if (q) r[q[0]] = propre(v);
    else autres.push([propre(k).replace(/\s*\?$/, ""), propre(v)]);
  }
  const dep = departement(postalCode);
  const rows = QUESTIONS.filter(([id]) => r[id]).map(([id, , label]) => [label, r[id]]).concat(autres);
  if (dep) rows.push(["Département", `${dep.code} · ${dep.nom || "?"}${dep.h3 ? " (zone H3, bord de la Méditerranée)" : ""}`]);

  // Avis rapide : d'abord ce qui rend le dossier impossible, puis ce qui est à vérifier.
  const log = sansAccent(r.logement), ch = sansAccent(r.chauffage);
  const pb = [], av = [];
  if (/locat|location|loue/.test(log)) pb.push("locataire, pas propriétaire");
  else if (/appart/.test(log)) pb.push("appartement");
  if (/pompe a chaleur|\bpac\b/.test(ch)) av.push("a déjà une pompe à chaleur");
  else if (/electri/.test(ch)) av.push("chauffage électrique : demander s'il a des radiateurs à eau ou un plancher chauffant");
  else if (/bois|granul|pellet|autre/.test(ch)) av.push("chauffage au bois ou autre : à vérifier");
  if (dep?.h3) av.push("zone H3 (bord de la Méditerranée)");
  if (/renseigne/.test(sansAccent(r.projet))) av.push("se renseigne seulement");
  let avis;
  if (pb.length) avis = { niveau: "non", emoji: "❌", titre: "Pas éligible", detail: pb.concat(av).join(" · ") };
  else if (av.length) avis = { niveau: "verifier", emoji: "⚠️", titre: "À vérifier", detail: av.join(" · ") };
  else if (/propri/.test(log) && /fioul|gaz|fuel/.test(ch)) avis = { niveau: "bon", emoji: "✅", titre: "Bon profil", detail: `propriétaire, chauffé au ${ch.includes("fioul") || ch.includes("fuel") ? "fioul" : "gaz"}` };
  else avis = { niveau: "verifier", emoji: "⚠️", titre: "À vérifier", detail: "réponses incomplètes" };
  return { rows, avis, rappel: r.rappel || "" };
}

// Même avis pour une demande du site (simulateur ou rappel), à partir des champs de ip5_leads.
function resumeSite(d) {
  const dep = departement(d?.postalCode) || (d?.department ? (() => {
    const code = String(d.department).trim().toUpperCase().padStart(2, "0");
    return H3[code] ? { code, nom: H3[code], h3: true } : { code, nom: NOMS[code] ?? "", h3: false };
  })() : null);
  const rows = dep ? [["Département", `${dep.code} · ${dep.nom || "?"}${dep.h3 ? " (zone H3, bord de la Méditerranée)" : ""}`]] : [];
  const log = sansAccent(d?.housingType), st = sansAccent(d?.ownerStatus), ch = sansAccent(d?.currentHeating);
  const rev = sansAccent(d?.incomeBracket), quand = sansAccent(d?.projectTiming);
  const pb = [], av = [];
  if (/locat/.test(st)) pb.push("locataire, pas propriétaire");
  if (/appart/.test(log)) pb.push("appartement");
  if (/bientot/.test(st)) av.push("bientôt propriétaire (pas encore)");
  if (/pompe a chaleur|\bpac\b/.test(ch)) av.push("a déjà une pompe à chaleur");
  else if (/electri/.test(ch)) av.push("chauffage électrique : vérifier qu'il a des radiateurs à eau ou un plancher chauffant");
  else if (ch && !/fioul|gaz|fuel/.test(ch)) av.push("chauffage au bois ou autre : à vérifier");
  if (dep?.h3) av.push("zone H3 (bord de la Méditerranée)");
  if (/rose/.test(rev)) av.push("revenus « rose » : aide CEE seule, reste à charge à prévoir");
  if (/renseigne/.test(quand)) av.push("se renseigne seulement");
  let avis;
  if (pb.length) avis = { niveau: "non", emoji: "❌", titre: "Pas éligible", detail: pb.concat(av).join(" · ") };
  else if (av.length) avis = { niveau: "verifier", emoji: "⚠️", titre: "À vérifier", detail: av.join(" · ") };
  else if (/propri/.test(st) && /maison/.test(log) && /fioul|gaz|fuel/.test(ch)) avis = { niveau: "bon", emoji: "✅", titre: "Bon profil", detail: `propriétaire d'une maison, chauffée au ${/fioul|fuel/.test(ch) ? "fioul" : "gaz"}` };
  else avis = { niveau: "verifier", emoji: "⚠️", titre: "À vérifier", detail: "réponses incomplètes : à demander au téléphone" };
  return { rows, avis };
}

// Bandeau de couleur en haut du mail (texte déjà sûr : seulement nos libellés).
function bandeauAvis(avis, esc) {
  const c = { bon: ["#e7f8ef", "#0f7a45"], verifier: ["#fff4e0", "#a35a00"], non: ["#fde8e8", "#b42318"] }[avis.niveau];
  return `<div style="background:${c[0]}; color:${c[1]}; border-radius:10px; padding:10px 14px; margin:0 0 14px 0; font-size:14px;"><b style="font-size:16px;">${avis.emoji} ${esc(avis.titre)}</b><br>${esc(avis.detail)}</div>`;
}

module.exports = { resumeFacebook, resumeSite, bandeauAvis, departement };
