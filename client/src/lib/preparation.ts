// Le CRM prépare ses pages en arrière-plan (lib/pageAPart.ts). Si l'une d'elles ne se charge pas à ce moment-là, il ne
// faut surtout pas recharger l'écran que la personne est en train d'utiliser (main.tsx).
// « recharge » : une nouvelle version vient d'être mise en ligne, la page se recharge ; ce n'est pas une panne.
export const preparation = { enCours: false, recharge: false };
