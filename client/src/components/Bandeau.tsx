// Haut des écrans de l'appli, le même partout (demandes de Jonas du 27/12) : en petit ce que c'est
// (« Tableau »), et en grand le nom (« Pac Pac », « PRAIMY », « BETS »).
export const TitreBandeau = ({ titre, sous }: { titre: string; sous?: string }) => (
  <div className="min-w-0 flex-1">
    {sous && <p data-sous-titre="" className="truncate text-[14px] font-medium leading-[1.25] text-[#566c86]">{sous}</p>}
    <h1 className={`truncate font-semibold leading-[1.15] tracking-[-.045em] text-[#0b1b2e] ${titre.length > 22 ? "text-[21px]" : titre.length > 14 ? "text-[25px]" : "text-[32px]"}`}>{titre}</h1>
  </div>
);

/** Rond blanc du haut (recherche, retour, plus d'actions). */
export const rondTel = "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/80 text-[#1f4b7f] shadow-[0_4px_16px_-8px_rgba(31,75,127,.45)] transition-transform active:scale-95";
