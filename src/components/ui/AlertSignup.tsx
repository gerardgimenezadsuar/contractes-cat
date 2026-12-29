"use client";

import { useId, useRef, useState } from "react";
import { trackEvent } from "@/lib/analytics";

interface Props {
  kind: "empresa" | "organisme";
  /** NIF or public body name. */
  id: string;
  name: string;
  feedHref: string;
}

type Status = "idle" | "sending" | "sent" | "invalid" | "busy" | "failed";

const ERRORS: Partial<Record<Status, string>> = {
  invalid: "Revisa l'adreça de correu.",
  busy: "Ara mateix hi ha massa peticions. Torna-ho a provar més tard.",
  failed: "No hem pogut enviar el correu. Torna-ho a provar d'aquí a una estona.",
};

/** "Follow by email" button and dialog for a company or public body. */
export default function AlertSignup({ kind, id, name, feedHref }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [status, setStatus] = useState<Status>("idle");
  const titleId = useId();
  const emailId = useId();

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setStatus("sending");
    try {
      const res = await fetch("/api/alertes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, id, email: form.get("email"), website: form.get("website") }),
      });
      const next: Status = res.ok ? "sent" : res.status === 400 ? "invalid" : res.status === 429 ? "busy" : "failed";
      setStatus(next);
      trackEvent("alert_signup", { page: kind, result: next });
    } catch {
      setStatus("failed");
    }
  }

  const error = ERRORS[status];
  return (
    <>
      <button
        type="button"
        onClick={() => {
          trackEvent("alert_open", { page: kind });
          if (status !== "sending") setStatus("idle");
          dialog.current?.showModal();
        }}
        className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-gray-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-gray-700"
      >
        <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M8 2a4 4 0 0 0-4 4v3l-1.25 2.25h10.5L12 9V6a4 4 0 0 0-4-4ZM6.5 13.5a1.5 1.5 0 0 0 3 0" strokeLinejoin="round" strokeLinecap="round" />
        </svg>
        Avisa&apos;m
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-lg p-6 text-left shadow-xl backdrop:bg-black/40"
      >
        <h2 id={titleId} className="mb-2 font-display text-xl font-semibold text-gray-900">
          Alertes per correu
        </h2>
        {status === "sent" ? (
          <p role="status" className="mb-6 text-sm text-gray-700">
            Mira el correu: si encara no tenies aquesta alerta, t&apos;hem enviat un enllaç per activar-la. Si no el veus,
            comprova la carpeta de correu brossa.
          </p>
        ) : (
          <form onSubmit={submit}>
            <p className="mb-4 break-words text-sm text-gray-700">
              {kind === "empresa" ? (
                <>T&apos;avisem quan es publiquin contractes nous de <strong>{name}</strong>.</>
              ) : (
                <>T&apos;avisem quan <strong>{name}</strong> publiqui licitacions o adjudicacions.</>
              )}{" "}
              Com a màxim un correu al dia.
            </p>
            <label htmlFor={emailId} className="mb-1 block text-sm font-medium text-gray-900">
              Correu electrònic
            </label>
            <input
              id={emailId}
              name="email"
              type="email"
              required
              maxLength={254}
              autoComplete="email"
              className="mb-2 min-h-11 w-full rounded-md border border-gray-300 px-3 text-base"
            />
            <div className="hidden" aria-hidden="true">
              <input name="website" tabIndex={-1} autoComplete="off" />
            </div>
            {error ? <p role="alert" className="mb-2 text-sm text-red-700">{error}</p> : null}
            <p className="mb-4 text-xs text-gray-500">
              Només farem servir l&apos;adreça per a aquestes alertes.{" "}
              <a href="/legal#alertes" className="text-accent hover:underline">Privacitat</a>
              {" · "}
              <a href={feedHref} type="application/rss+xml" onClick={() => trackEvent("follow_feed", { page: kind })} className="text-accent hover:underline">
                Prefereixo RSS
              </a>
            </p>
            <button
              type="submit"
              disabled={status === "sending"}
              className="min-h-11 w-full rounded-md bg-gray-900 px-4 text-sm font-semibold text-white hover:bg-gray-700 disabled:opacity-60"
            >
              {status === "sending" ? "Enviant…" : "Activa l'alerta"}
            </button>
          </form>
        )}
        <button type="button" onClick={() => dialog.current?.close()} className="mt-3 min-h-11 w-full text-sm text-gray-600 hover:underline">
          Tanca
        </button>
      </dialog>
    </>
  );
}
