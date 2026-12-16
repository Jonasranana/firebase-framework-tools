// ─────────────────────────────────────────────────────────────────────────
// Formulaires créés par l'équipe dans Terrain (constructeur, façon Kizeo).
// Rangés dans crm_boards/formulaires_perso (même droit que les autres tableaux
// du CRM), communs à toute l'équipe. Chaque formulaire devient un FormDef :
// même écran, même PDF au nom d'IP5, mêmes Documents que les formulaires d'IP5.
// « Supprimer » ne fait que cacher (supprime: true) : rien n'est perdu.
// ─────────────────────────────────────────────────────────────────────────
import { useEffect, useState } from "react";
import { crmFirestore } from "@/lib/crmDb";
import { memberName } from "@/lib/crmTeam";
import { prefillClient, SECTION_CLIENT, type ChampDef, type FormDef } from "@/lib/formTerrain";

export type TypeChamp = ChampDef["type"];
export type ChampPerso = { key: string; label: string; type: TypeChamp; options?: string[]; obligatoire?: boolean };
export type PartiePerso = { id: string; titre: string; champs: ChampPerso[] };
export type PhotoPerso = { key: string; label: string; obligatoire?: boolean };
export type FormPerso = {
  id: string; // « perso_… »
  nom: string;
  description?: string;
  parties: PartiePerso[];
  photos: PhotoPerso[];
  signatureClient: "obligatoire" | "facultative";
  actif: boolean;
  supprime?: boolean;
  creePar?: string;
  modifiePar?: string;
  modifieLe?: string;
};

export const TYPES_CHAMP: { type: TypeChamp; nom: string }[] = [
  { type: "texte", nom: "Texte court" },
  { type: "long", nom: "Texte long" },
  { type: "nombre", nom: "Nombre" },
  { type: "date", nom: "Date" },
  { type: "choix", nom: "Liste de choix" },
  { type: "ouinon", nom: "Oui / Non" },
];

export const nouvelId = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export const formulaireVide = (email: string): FormPerso => ({
  id: nouvelId("perso_"),
  nom: "",
  description: "",
  parties: [{ id: nouvelId("p_"), titre: "Informations", champs: [] }],
  photos: [{ key: nouvelId("ph_"), label: "Photos", obligatoire: false }],
  signatureClient: "facultative",
  actif: true,
  creePar: email,
});

// Ce qu'il manque pour enregistrer (affiché à l'écran).
export function problemes(f: FormPerso): string[] {
  const p: string[] = [];
  if (!f.nom.trim()) p.push("le nom du formulaire");
  const champs = f.parties.flatMap((x) => x.champs);
  if (!champs.length && !f.photos.length) p.push("au moins une question ou une rubrique photo");
  if (champs.some((c) => !c.label.trim())) p.push("le texte de chaque question");
  if (champs.some((c) => c.type === "choix" && (c.options?.filter((o) => o.trim()).length ?? 0) < 2)) p.push("au moins 2 choix pour chaque liste de choix");
  if (f.photos.some((x) => !x.label.trim())) p.push("le nom de chaque rubrique photo");
  return p;
}

// Formulaire de l'équipe → description commune (écran + PDF).
export function versFormDef(f: FormPerso): FormDef {
  return {
    id: f.id,
    nom: f.nom.trim() || "Formulaire",
    titrePdf: (f.nom.trim() || "Formulaire").toUpperCase(),
    sousTitrePdf: f.description?.trim() || "Formulaire de terrain",
    categoriePdf: "Autre",
    sections: [
      SECTION_CLIENT,
      {
        titre: "Le passage",
        champs: [
          { key: "date", label: "Date", type: "date", obligatoire: true, demi: true },
          { key: "technicien", label: "Fait par", type: "texte", obligatoire: true, demi: true },
        ],
      },
      ...f.parties
        .filter((p) => p.champs.length)
        .map((p) => ({
          titre: p.titre.trim() || "Questions",
          champs: p.champs.map<ChampDef>((c) => ({
            key: c.key,
            label: c.label.trim(),
            type: c.type,
            obligatoire: !!c.obligatoire,
            ...(c.type === "choix" ? { options: (c.options ?? []).map((o) => o.trim()).filter(Boolean) } : {}),
          })),
        })),
    ],
    photos: f.photos.map((x) => ({ key: x.key, label: x.label.trim(), court: x.label.trim(), obligatoire: !!x.obligatoire })),
    signatureClient: f.signatureClient,
    prefill: (lead, email) => ({ ...prefillClient(lead), technicien: memberName(email, "") }),
    note: (v, n) => `📝 ${f.nom.trim()} par ${v.technicien || "l'équipe"}. ${n ? `${n} photo${n > 1 ? "s" : ""}, ` : ""}PDF dans les Documents.`,
  };
}

const DOC = ["crm_boards", "formulaires_perso"] as const;

// Liste partagée, en direct.
export function useFormulairesPerso(): FormPerso[] | null {
  const [liste, setListe] = useState<FormPerso[] | null>(null);
  useEffect(() => {
    let stop: (() => void) | undefined;
    (async () => {
      try {
        const { m, db } = await crmFirestore();
        stop = m.onSnapshot(
          m.doc(db, ...DOC),
          (s: any) => setListe(((s.data()?.liste as FormPerso[]) ?? []).filter((f) => f && !f.supprime)),
          () => setListe([]),
        );
      } catch {
        setListe([]);
      }
    })();
    return () => stop?.();
  }, []);
  return liste;
}

// Enregistre un formulaire (ajout ou modification) en relisant la liste du serveur.
export async function enregistrerFormulaire(f: FormPerso, email: string): Promise<void> {
  const { m, db } = await crmFirestore();
  const ref = m.doc(db, ...DOC);
  await m.runTransaction(db, async (t: any) => {
    const s = await t.get(ref);
    const liste: FormPerso[] = (s.data()?.liste as FormPerso[]) ?? [];
    const propre: FormPerso = JSON.parse(JSON.stringify({ ...f, modifiePar: email, modifieLe: new Date().toISOString() }));
    const i = liste.findIndex((x) => x.id === f.id);
    if (i >= 0) liste[i] = propre;
    else liste.push(propre);
    t.set(ref, { liste }, { merge: true });
  });
}
