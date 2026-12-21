/** Application sur téléphone : seuls les écrans demandés par le client (stock, articles, recette, clients, fournisseurs, dépenses). */
export const isPhone = (ua: string | null) => /Android|iPhone|iPod|Mobi/i.test(ua ?? "");

const PHONE_PATHS = ["/stock", "/entree-stock", "/articles", "/recette", "/clients", "/fournisseurs", "/depenses", "/mot-de-passe", "/interdit"];
export const phonePathAllowed = (path: string) => path === "/" || PHONE_PATHS.some((p) => path === p || path.startsWith(p + "/"));
