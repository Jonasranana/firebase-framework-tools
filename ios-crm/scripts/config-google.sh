#!/bin/bash
# Déclare l'application « CRM IP5 » dans Firebase si elle n'y est pas, puis récupère sa configuration
# (jamais gardée dans le dépôt).
set -euo pipefail
cd "$(dirname "$0")/.."
P=kachoto-7554c; B=fr.ip5energie.crm
FB="npx --yes firebase-tools@latest"
trouver() { $FB apps:list IOS --project $P --json | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const a=(JSON.parse(s).result||[]).find(x=>x.bundleId===process.argv[1]||x.namespace===process.argv[1]);process.stdout.write(a?a.appId:"")})' $B; }
ID=$(trouver)
if [ -z "$ID" ]; then
  $FB apps:create IOS "CRM IP5 (iPhone)" --bundle-id $B --project $P --non-interactive > /dev/null
  sleep 5; ID=$(trouver); echo "Application créée dans Firebase"
fi
[ -n "$ID" ] || { echo "Application introuvable dans Firebase"; exit 1; }
mkdir -p Config; rm -f Config/GoogleService-Info.plist
$FB apps:sdkconfig IOS "$ID" --project $P --out Config/GoogleService-Info.plist --non-interactive > /dev/null
/usr/libexec/PlistBuddy -c "Print :CLIENT_ID" Config/GoogleService-Info.plist > /dev/null && echo "Connexion Google : configurée"
