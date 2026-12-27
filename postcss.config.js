// CRM en version appli (classe crm-appli) : la mise en page du téléphone reste la même sur une tablette, donc les styles
// « grand écran » de Tailwind (md, lg, xl, 2xl) ne s'y appliquent pas. « :where » ne change pas leur priorité ailleurs.
const appliTablette = {
  postcssPlugin: "appli-tablette",
  OnceExit(root) {
    root.walkAtRules("media", (m) => {
      if (!/^\(min-width:\s*(768|1024|1280|1536)px\)$/.test(m.params)) return;
      m.walkRules((r) => {
        if (r.parent.type === "atrule" && /keyframes$/.test(r.parent.name)) return;
        r.selectors = r.selectors.map((s) => (/^\s*(html|body|:root)/.test(s) ? s : `:where(html:not(.crm-appli)) ${s}`));
      });
    });
  },
};

export default {
  plugins: [(await import("tailwindcss")).default, (await import("autoprefixer")).default, appliTablette],
}
