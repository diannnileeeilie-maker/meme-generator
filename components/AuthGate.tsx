"use client";

import { useState } from "react";
import { db } from "@/lib/db";

type Props = {
  onClose: () => void;
  title?: string;
  subtitle?: string;
};

export default function AuthGate({ onClose, title, subtitle }: Props) {
  const [email, setEmail] = useState("");
  const [sentEmail, setSentEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await db.auth.sendMagicCode({ email });
      setSentEmail(email);
    } catch (err: any) {
      setError(err?.body?.message ?? "Could not send the code. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const verifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await db.auth.signInWithMagicCode({ email: sentEmail, code });
      onClose();
    } catch (err: any) {
      setError(err?.body?.message ?? "Invalid code. Try again.");
      setCode("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modalOverlay" onPointerDown={onClose}>
      <div
        className="modalCard glass"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <button
          className="modalClose"
          type="button"
          aria-label="Close"
          onClick={onClose}
        >
          ×
        </button>

        {!sentEmail ? (
          <form onSubmit={sendCode} className="authForm">
            <h2>{title ?? "Sign in to continue"}</h2>
            <p className="authSub">
              {subtitle ??
                "Enter your email and we'll send you a verification code."}
            </p>
            <input
              className="toolbarInput"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoFocus
            />
            {error ? <p className="authError">{error}</p> : null}
            <button className="btn btnPrimary" type="submit" disabled={busy}>
              {busy ? "Sending…" : "Send code"}
            </button>
          </form>
        ) : (
          <form onSubmit={verifyCode} className="authForm">
            <h2>Enter your code</h2>
            <p className="authSub">
              We sent a code to <strong>{sentEmail}</strong>. Paste it below.
            </p>
            <input
              className="toolbarInput"
              type="text"
              inputMode="numeric"
              placeholder="123456"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              required
              autoFocus
            />
            {error ? <p className="authError">{error}</p> : null}
            <button className="btn btnPrimary" type="submit" disabled={busy}>
              {busy ? "Verifying…" : "Verify code"}
            </button>
            <button
              className="btn btnLink"
              type="button"
              onClick={() => {
                setSentEmail("");
                setCode("");
                setError(null);
              }}
            >
              Use a different email
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
