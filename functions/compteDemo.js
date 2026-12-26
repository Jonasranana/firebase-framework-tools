// Compte de démonstration du CRM (contrôle de l'appli par Apple) : il sert seulement à vérifier un mot de passe
// côté navigateur (client/src/lib/demo.ts). Le serveur ne lui ouvre rien : ni équipe, ni espace client.
const COMPTE_DEMO = "demo@ip5energie.fr";
const estCompteDemo = (request) => String(request?.auth?.token?.email ?? "").trim().toLowerCase() === COMPTE_DEMO;
module.exports = { COMPTE_DEMO, estCompteDemo };
