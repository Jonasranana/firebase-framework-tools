import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { readFileSync } from "fs";
import runtimeErrorOverlay from "@replit/vite-plugin-runtime-error-modal";

// CRM : tous les morceaux nécessaires à l'ouverture sont demandés en même temps, dès l'arrivée de la page, au lieu de l'un
// après l'autre. Leurs noms (qui changent à chaque version) sont écrits dans client/index.html à la place de « __CRM__ ».
const demarrageCrm = (): Plugin => ({
  name: "demarrage-crm",
  transformIndexHtml: {
    order: "post",
    handler(html, { bundle }) {
      const morceaux = Object.values(bundle ?? {}).filter((c) => c.type === "chunk");
      const vus = new Set<string>();
      const prendre = (nom: string) => {
        const c = morceaux.find((m) => m.fileName === nom);
        if (!c || vus.has(nom)) return;
        vus.add(nom);
        c.viteMetadata?.importedCss.forEach((f) => vus.add(f));
        c.imports.forEach(prendre);
      };
      for (const c of morceaux)
        if (/^(OutilDevis|espacePro|vendor-firebase(-auth|-firestore)?)$/.test(c.name)) prendre(c.fileName);
      // Déjà demandés par la page elle-même.
      return html.replace("__CRM__", Array.from(vus).filter((f) => !html.includes(`/${f}"`)).join(" "));
    },
  },
});

export default defineConfig({
  // Numéro du bouton « Mettre à jour » du CRM (components/BoutonMaj.tsx).
  define: { __MAJ__: JSON.stringify(JSON.parse(readFileSync(path.resolve(import.meta.dirname, "client/public/maj.json"), "utf8")).id) },
  plugins: [
    react(),
    demarrageCrm(),
    runtimeErrorOverlay(),
    ...(process.env.NODE_ENV !== "production" &&
    process.env.REPL_ID !== undefined
      ? [
          await import("@replit/vite-plugin-cartographer").then((m) =>
            m.cartographer(),
          ),
          await import("@replit/vite-plugin-dev-banner").then((m) =>
            m.devBanner(),
          ),
        ]
      : []),
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client", "src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
      "@assets": path.resolve(import.meta.dirname, "attached_assets"),
    },
  },
  root: path.resolve(import.meta.dirname, "client"),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
    rollupOptions: {
      output: {
        // Bibliothèques séparées du code du site : elles changent rarement, donc le navigateur les garde en cache
        // d'une mise en ligne à l'autre (seul le code modifié est retéléchargé) et les télécharge en parallèle.
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;
          if (/node_modules\/(react|react-dom|scheduler|wouter)\//.test(id)) return "vendor-react";
          // Firebase découpé par module : le CRM ne charge au départ que app + connexion + base,
          // et le reste (fichiers, fonctions, IA, notifications) seulement quand il sert.
          const fb = /node_modules\/(?:@firebase|firebase)\/(firestore|auth|storage|functions|ai|messaging|installations)/.exec(id);
          if (fb) return `vendor-firebase-${fb[1] === "installations" ? "messaging" : fb[1]}`;
          if (/node_modules\/(@firebase|firebase)\//.test(id)) return "vendor-firebase";
          if (/node_modules\/(@radix-ui|cmdk|vaul|lucide-react|class-variance-authority|clsx|tailwind-merge)\//.test(id)) return "vendor-ui";
          if (/node_modules\/(date-fns|react-day-picker)\//.test(id)) return "vendor-date";
          return undefined;
        },
      },
    },
  },
  server: {
    fs: {
      strict: true,
      deny: ["**/.*"],
    },
  },
});
