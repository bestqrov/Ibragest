"use client";

import { MessageCircle, Printer, Send } from "lucide-react";
import { useState } from "react";
import { fmt, type Dict } from "@/i18n/dictionaries";

type Msg = { text: string; omitted: number };

/** Envoi de la commande : bon A4 (imprimé ou enregistré en PDF) et message WhatsApp, sans les prix par défaut. */
export function SendOrder({ t, id, phone, plain, priced }: { t: Dict; id: string; phone: string; plain: Msg; priced: Msg }) {
  const a = t.purchases.send;
  const [prices, setPrices] = useState(false);
  const msg = prices ? priced : plain;
  return (
    <section className="card flex flex-col gap-3 p-5 text-sm">
      <h2 className="flex items-center gap-2 text-base font-bold"><Send className="size-5 text-violet-600" aria-hidden />{a.title}</h2>
      <label className="flex items-center gap-2"><input type="checkbox" checked={prices} onChange={(e) => setPrices(e.target.checked)} className="size-4" />{a.prices}</label>
      <div className="grid grid-cols-2 gap-2">
        <a href={`/achats/commandes/${id}/print?auto=1${prices ? "&prix=1" : ""}`} target="_blank" className="btn h-11 justify-center"><Printer className="size-4" aria-hidden />{a.print}</a>
        <a href={`https://wa.me/${phone}?text=${encodeURIComponent(msg.text)}`} target="_blank" rel="noopener noreferrer"
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#128c4b] font-semibold text-white hover:bg-[#0f7a41]"><MessageCircle className="size-4" aria-hidden />{a.whatsapp}</a>
      </div>
      {!phone && <p className="text-xs text-amber-800">{a.noPhone}</p>}
      {msg.omitted > 0 && <p className="text-xs text-amber-800">{fmt(a.omitted, { n: String(msg.omitted) })}</p>}
    </section>
  );
}
