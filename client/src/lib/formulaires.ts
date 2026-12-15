// Liste des formulaires de terrain (page « Terrain » et fiche client).
import type { FormDef } from "@/lib/formTerrain";
import { PREVISITE } from "@/lib/previsite";
import { PV_POSE } from "@/lib/pvPose";

export const FORMULAIRES: FormDef[] = [PREVISITE, PV_POSE];
export const formulaireDe = (id: string) => FORMULAIRES.find((f) => f.id === id);
