#!/usr/bin/env python3
"""Exporte les données de Gesfots (fichiers HFSQL .fic) en CSV pour l'import d'IbraGest.

Usage : python3 tools/gesfots_export.py <dossier_gesfots> <dossier_sortie> [--keep-negative]

Disposition des enregistrements déduite des fichiers (WinDev 25, enregistrements de taille fixe) :
  Produit.fic (939 octets) : 0 statut · 1-15 référence (ASCII) · 333 état (16 actif / 128 supprimé)
    · 354 nom (UTF-16, 204 car.) · 756 quantité (double) · 788 prix de vente · 798 prix d'achat
    (monétaire = entier / 1 000 000) · 812 code-barre (ASCII, 25)
  Tiers.fic (1255 octets) : 50 nom (UTF-16) · 452 téléphone (UTF-16) · 1015 solde (monétaire)
    · 1025 type (1 client / 2 fournisseur)
"""
import csv, os, re, struct, sys

def u16(b: bytes) -> str:
    for k in range(0, len(b) - 1, 2):
        if b[k] == 0 and b[k + 1] == 0:
            b = b[:k]; break
    return b.decode("utf-16le", "replace").replace("￿", "").strip()

def ascii_(b: bytes) -> str:
    return b.split(b"\0", 1)[0].decode("latin-1").strip()

def money(r: bytes, o: int) -> str:
    v = struct.unpack_from("<q", r, o)[0] / 1_000_000
    return f"{v:.2f}".replace(".", ",")

def products(src: str, keep_negative: bool):
    d = open(os.path.join(src, "Produit.fic"), "rb").read()
    R = 939
    first = d.find(b"\x01", 4096)  # premier enregistrement après l'en-tête compressé
    # recalage : le nom UTF-16 commence 354 octets après le statut
    start = next(s for s in range(first, first + R) if d[s] == 1 and d[s + 333] in (16, 128) and (d[s + 355] in (0, 6)))
    out, skipped = [], 0
    for n in range((len(d) - start) // R):
        r = d[start + n * R:start + (n + 1) * R]
        if r[333] != 16:
            skipped += 1; continue
        name = u16(r[354:762])
        if not name:
            skipped += 1; continue
        q = struct.unpack_from("<d", r, 756)[0]
        if q < 0 and not keep_negative: q = 0
        IDS[struct.unpack_from("<q", r, 346)[0]] = (ascii_(r[1:16]), name, ascii_(r[812:837]))
        out.append({"Référence": ascii_(r[1:16]), "Désignation": name, "Prix d'achat": money(r, 798), "Prix de vente": money(r, 788),
                    "Quantité": f"{q:g}", "Code-barre": ascii_(r[812:837])})
    return out, skipped

def parties(src: str):
    d = open(os.path.join(src, "Tiers.fic"), "rb").read()
    R = 1255
    import re
    # premier nom (au moins 3 caractères UTF-16 latins ou arabes) après l'en-tête
    m = re.compile(rb"(?:[\x20-\x7e]\x00|[\x00-\xff]\x06){3,}").search(d, 3000)
    start = m.start() - 50
    clients, suppliers = [], []
    for n in range((len(d) - start) // R):
        r = d[start + n * R:start + (n + 1) * R]
        name = u16(r[50:450])
        if not name: continue
        row = {"Nom": name, "Téléphone": "".join(ch for ch in u16(r[452:964]) if ch.isdigit() or ch in "+ "), "Solde": money(r, 1015)}
        (suppliers if r[1025] == 2 else clients).append(row)
    return clients, suppliers

IDS: dict = {}  # IDProduit (offset 346) -> (référence, nom, code-barre principal)

def barcodes(src: str):
    """CodeBarre.fic (128 octets) : IDCodeBarre int64 · code (UTF-16, 50 car.) · IDProduit int64 (+102).
    Ne garde que les codes en plus du code principal, pour les articles actifs."""
    d = open(os.path.join(src, "CodeBarre.fic"), "rb").read()
    out, seen = [], set()
    for m in re.finditer(rb"(?:[\x20-\xff]\x00){3,}", d):
        code = m.group().decode("utf-16le").strip()
        pid = struct.unpack_from("<q", d, m.start() + 102)[0]
        p = IDS.get(pid)
        if not p or not code or code == p[2] or (pid, code) in seen: continue
        seen.add((pid, code))
        out.append({"Référence": p[0], "Désignation": p[1], "Code principal": p[2], "Code-barre": code})
    return out

def sales(src: str):
    """Historique des ventes comptoir.
    Document.fic (171 o.) : 11 IDDocument · 19 date AAAAMMJJ · 28 heure HHMM · 71 n° · 76 rendu · 43 total · 86 versement · 96 réglé (autre)
    LigneDocument.fic (638 o.) : 11 IDLigne · 19 quantité (double) · 27 prix · 37 total ligne · 47 IDDocument · 59 IDProduit · 67 prix d'achat · 77 désignation (UTF-16)."""
    q = lambda r, o: struct.unpack_from("<q", r, o)[0]
    m6 = lambda v: f"{v / 1e6:.2f}".replace(".", ",")
    D = open(os.path.join(src, "Document.fic"), "rb").read(); RD = 171
    base = next(i for i in range(0, RD) if all(D[i + k * RD] == 0x10 for k in range(30, 40)))
    docs = {}
    for i in range(base, len(D) - RD + 1, RD):
        r = D[i:i + RD]
        if r[0] != 0x10: continue
        docs[q(r, 11)] = r
    L = open(os.path.join(src, "LigneDocument.fic"), "rb").read(); RL = 638
    base = next(i for i in range(0, RL) if all(L[i + k * RL] == 0x10 for k in range(30, 40)))
    out = []
    for i in range(base, len(L) - RL + 1, RL):
        l = L[i:i + RL]
        if l[0] != 0x10: continue
        d = docs.get(q(l, 47))
        if d is None: continue
        total, given, change, other = q(d, 43), q(d, 86), q(d, 76), q(d, 96)
        paid = max(0, min(total, given - change)) if given else max(0, min(total, other))
        prod = IDS.get(q(l, 59), ("", "", ""))
        name = u16(l[77:77 + 400]) or prod[1]
        if not name: continue
        dt, hm = ascii_(d[19:27]), ascii_(d[28:32])
        out.append({"N° vente": f"G-{q(d, 11)}", "Date": f"{dt[:4]}-{dt[4:6]}-{dt[6:8]}", "Heure": f"{hm[:2]}:{hm[2:4]}" if len(hm) == 4 else "00:00",
                    "Total": m6(total), "Payé": m6(paid), "Versement": m6(given), "Rendu": m6(change),
                    "Référence": prod[0], "Code-barre": prod[2], "Désignation": name, "Quantité": f"{struct.unpack_from('<d', l, 19)[0]:g}",
                    "Prix": m6(q(l, 27)), "Prix d'achat": m6(q(l, 67)), "Total ligne": m6(q(l, 37))})
    return out

def write(path, rows):
    if not rows: return
    with open(path, "w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()), delimiter=";")
        w.writeheader(); w.writerows(rows)

if __name__ == "__main__":
    src, dst = sys.argv[1], sys.argv[2]
    os.makedirs(dst, exist_ok=True)
    prods, skipped = products(src, "--keep-negative" in sys.argv)
    write(os.path.join(dst, "produits.csv"), prods)
    cl, su = parties(src)
    write(os.path.join(dst, "clients.csv"), cl)
    write(os.path.join(dst, "fournisseurs.csv"), su)
    ve = sales(src)
    write(os.path.join(dst, "ventes.csv"), ve)
    print(f"lignes de ventes : {len(ve)} ({len({v['N° vente'] for v in ve})} ventes)")
    cb = barcodes(src)
    write(os.path.join(dst, "codes_barres.csv"), cb)
    print(f"codes-barres en plus : {len(cb)}")
    print(f"produits: {len(prods)} (ignorés : {skipped} supprimés ou vides) · clients: {len(cl)} · fournisseurs: {len(su)}")
