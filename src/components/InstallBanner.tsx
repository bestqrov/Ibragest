"use client";

import { HardDriveDownload, MonitorCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppDialog } from "./AppDialog";
import type { ActiveInstall } from "@/lib/installs";

const LATER = "ibragest.installLater";
const when = (iso: string) => new Date(iso).toLocaleString("fr-MA", { numberingSystem: "latn", dateStyle: "short", timeStyle: "short" });

/**
 * Accueil (administrateur, site en ligne) : propose d'installer la version hors ligne sur ce PC Windows,
 * ou indique le PC déjà installé (un seul possible) avec la possibilité de le libérer.
 */
export function InstallBanner({ active }: { active: ActiveInstall }) {
  const router = useRouter();
  const [show, setShow] = useState(false);
  const [ask, setAsk] = useState(false);
  const [free, setFree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    let later = false;
    try { later = localStorage.getItem(LATER) === "1"; } catch { /* stockage indisponible */ }
    setShow(Boolean(active) || (/Windows/.test(navigator.userAgent) && !later));
  }, [active]);
  if (!show) return null;

  const download = async () => {
    setBusy(true); setErr("");
    try {
      const res = await fetch("/api/install/token", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ origin: location.origin }) });
      if (!res.ok) throw new Error(String(res.status));
      const url = URL.createObjectURL(await res.blob());
      const a = Object.assign(document.createElement("a"), { href: url, download: "IbraGest-Installation.cmd" });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setAsk(false); setDone(true);
    } catch {
      setErr("Téléchargement impossible. Vérifiez la connexion et réessayez.");
    } finally { setBusy(false); }
  };
  const release = async () => {
    setBusy(true);
    try { await fetch("/api/install/status", { method: "DELETE" }); setFree(false); router.refresh(); }
    finally { setBusy(false); }
  };

  if (active) return (
    <section className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-950">
      <MonitorCheck className="size-6 shrink-0 text-emerald-700" aria-hidden />
      <p className="min-w-0 flex-1">
        <b>Version hors ligne installée sur le PC « {active.device} »</b> le {when(active.at)}{active.by ? ` (par ${active.by})` : ""}.
        {" "}Travaillez sur ce PC (icône IbraGest du bureau) : ce qui est saisi ici, sur le site en ligne, serait effacé par sa synchronisation.
      </p>
      <button type="button" className="btn h-9" onClick={() => setFree(true)}>Libérer…</button>
      {free && <AppDialog title="Libérer le PC du magasin" confirmLabel="Libérer" busy={busy}
        message={<>À faire seulement si le PC « {active.device} » est remplacé ou désinstallé. Un autre PC pourra alors être installé. Si l&apos;ancien PC reste branché, il continuera d&apos;envoyer ses données et les deux PC s&apos;effaceront l&apos;un l&apos;autre.</>}
        onConfirm={release} onClose={() => setFree(false)} />}
    </section>
  );

  return (
    <section className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-950">
      <HardDriveDownload className="size-6 shrink-0 text-blue-700" aria-hidden />
      <p className="min-w-0 flex-1">
        {done
          ? <><b>Fichier « IbraGest-Installation.cmd » téléchargé.</b> Ouvrez-le (si Windows affiche « Windows a protégé votre ordinateur » : Informations complémentaires, puis Exécuter quand même), acceptez l&apos;autorisation administrateur et laissez l&apos;installation finir. Une icône IbraGest apparaît ensuite sur le bureau. Le fichier n&apos;est valable que 2 heures.</>
          : <><b>Installer IbraGest sur ce PC ?</b> L&apos;application s&apos;ouvre alors depuis une icône du bureau, fonctionne sans internet et se synchronise seule au retour de la connexion.</>}
      </p>
      {!done && <button type="button" className="btn btn-primary h-9" onClick={() => setAsk(true)}>Installer sur ce PC</button>}
      <button type="button" className="btn h-9" onClick={() => { try { localStorage.setItem(LATER, "1"); } catch { /* */ } setShow(false); }}>{done ? "Fermer" : "Plus tard"}</button>
      {err && <p role="alert" className="basis-full text-red-700">{err}</p>}
      {ask && <AppDialog title="Installer sur ce PC" tone="info" confirmLabel="Télécharger l'installation" busy={busy}
        message={<div className="space-y-2">
          <p>Windows 10 ou 11 en 64 bits, internet pendant l&apos;installation (environ 1 Go à télécharger).</p>
          <p><b>Un seul PC par magasin.</b> Une fois installé, c&apos;est ce PC qui fait foi : ne saisissez plus rien sur le site en ligne, ces saisies seraient effacées par sa synchronisation.</p>
        </div>}
        onConfirm={download} onClose={() => setAsk(false)} />}
    </section>
  );
}
