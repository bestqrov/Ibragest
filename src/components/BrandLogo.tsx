/** Logo BiblioPro (bleu foncé) sur fond blanc, pour rester lisible sur le panneau sombre. */
export function BrandLogo() {
  return (
    <div className="w-full max-w-52 rounded-3xl bg-white p-5 shadow-xl lg:max-w-sm lg:p-8" dir="ltr">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.png" alt="BiblioPro" className="h-auto w-full" />
    </div>
  );
}
