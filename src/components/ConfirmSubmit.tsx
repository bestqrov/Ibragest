"use client";

/** Bouton de formulaire qui demande une confirmation avant l'envoi. */
export function ConfirmSubmit({ message, className = "btn", children }: { message: string; className?: string; children: React.ReactNode }) {
  return (
    <button className={className} onClick={(e) => { if (!window.confirm(message)) e.preventDefault(); }}>
      {children}
    </button>
  );
}
