// Bandeau bleu du haut de l'appli, le même sur tous les écrans (demande de Jonas du 27/12) :
// le titre en gros (« Tableau »), et dessous ce que c'est (« Pac Pac », « PRAIMY », « BETS »).
export const TitreBandeau = ({ titre, sous }: { titre: string; sous?: string }) => (
  <div className="min-w-0 flex-1">
    <h1 className="truncate text-[20px] font-extrabold leading-[1.2] tracking-tight">{titre}</h1>
    {sous && <p data-sous-titre="" className="truncate text-[14px] font-semibold leading-[1.25] text-white/75">{sous}</p>}
  </div>
);
