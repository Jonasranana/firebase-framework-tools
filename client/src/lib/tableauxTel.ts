// ─────────────────────────────────────────────────────────────────────────
// Appli du téléphone : un tableau d'ordinateur trop large pour l'écran devient une liste de fiches (une carte par ligne,
// chaque case avec le nom de sa colonne au-dessus). Vaut pour toutes les pages, sans les réécrire. Le style est dans
// crm-telephone.css (`table[data-fiches]`). `data-tableau-libre` : la page s'en occupe elle-même.
// ─────────────────────────────────────────────────────────────────────────
const vus = new WeakMap<HTMLTableElement, string>();

function ranger(t: HTMLTableElement) {
  const ths = Array.from(t.tHead?.rows[t.tHead.rows.length - 1]?.cells ?? []);
  if (ths.length < 3 || t.tHead!.rows.length > 1) return;
  const noms = ths.map((h) => (h.textContent ? (h.firstChild?.nodeType === 3 ? h.firstChild.textContent! : h.textContent) : "").trim());
  const cadre = t.parentElement!;
  const cle = `${noms.join("|")}#${window.innerWidth}#${t.tBodies[0]?.rows.length ? 1 : 0}`;
  if (vus.get(t) !== cle) {
    if (!t.offsetParent && !t.dataset.fiches) return; // pas encore affiché : on regardera plus tard
    delete t.dataset.fiches;
    if (!t.offsetWidth) return;
    vus.set(t, cle);
    if (t.scrollWidth > cadre.clientWidth + 1 || t.offsetWidth > cadre.clientWidth + 1) t.dataset.fiches = "";
  }
  if (t.dataset.fiches === undefined) return;
  for (const r of Array.from(t.rows)) {
    let i = 0;
    for (const c of Array.from(r.cells)) {
      const l = c.colSpan > 1 ? "" : (noms[i] ?? "");
      if (c.dataset.l !== l) c.dataset.l = l;
      // Une case vide (« — ») ne prend pas de place dans la carte.
      c.toggleAttribute("data-vide", i > 0 && /^[—–-]?$/.test((c.textContent ?? "").trim()) && !c.querySelector("button, input, select, a, svg"));
      i += c.colSpan;
    }
  }
}

/** Surveille une page de l'appli ; rend la fonction d'arrêt. */
export function tableauxEnFiches(page: HTMLElement) {
  let prevu = 0;
  const tout = () => {
    prevu = 0;
    page.querySelectorAll<HTMLTableElement>("table:not([data-tableau-libre])").forEach(ranger);
  };
  const plusTard = () => (prevu ||= requestAnimationFrame(tout));
  const m = new MutationObserver(plusTard);
  m.observe(page, { childList: true, subtree: true });
  window.addEventListener("resize", plusTard);
  plusTard();
  return () => {
    m.disconnect();
    window.removeEventListener("resize", plusTard);
    cancelAnimationFrame(prevu);
  };
}
