// Liste des formulaires de terrain (page « Terrain » et fiche client).
import type { FormDef } from "@/lib/formTerrain";
import { PREVISITE } from "@/lib/previsite";
import { PV_POSE } from "@/lib/pvPose";
import { ENTRETIEN, RAPPORT_PHOTO, SAV } from "@/lib/formulairesSuivi";

export const FORMULAIRES: FormDef[] = [PREVISITE, PV_POSE, ENTRETIEN, SAV, RAPPORT_PHOTO];
export const formulaireDe = (id: string) => FORMULAIRES.find((f) => f.id === id);
