"use client";

import { useState, type FormEvent } from "react";
import { api, ClientError } from "@/components/api";
import { Button, Field, TextInput } from "@/components/ui/primitives";
import type { User } from "@/components/types";
import { IconVault } from "@/components/icons";

export function AuthScreen({ onAuthed }: { onAuthed: (user: User) => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const path = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login" ? { email, password } : { email, password, displayName: displayName || email.split("@")[0] };
      const data = await api.post<{ user: User }>(path, payload);
      onAuthed(data.user);
    } catch (err) {
      setError(err instanceof ClientError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-full items-center justify-center bg-bg-app px-4">
      <div className="w-full max-w-[380px]">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            <IconVault size={30} />
          </span>
          <div>
            <h1 className="text-[22px] font-bold text-text-primary">Mindvault</h1>
            <p className="mt-1 text-sm text-text-muted">A calm home for your linked notes.</p>
          </div>
        </div>

        <form onSubmit={submit} className="flex flex-col gap-4 rounded-lg border border-border-subtle bg-bg-panel p-5" noValidate>
          {mode === "register" ? (
            <Field label="Display name" htmlFor="auth-name">
              <TextInput
                id="auth-name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Ada Lovelace"
                autoComplete="name"
                required
              />
            </Field>
          ) : null}
          <Field label="Email" htmlFor="auth-email">
            <TextInput
              id="auth-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.test"
              autoComplete="email"
              required
            />
          </Field>
          <Field label="Password" htmlFor="auth-password" hint={mode === "register" ? "At least 8 characters, with a letter and a number." : undefined}>
            <TextInput
              id="auth-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              required
            />
          </Field>
          {error ? (
            <p role="alert" className="rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-[13px] text-danger">
              {error}
            </p>
          ) : null}
          <Button type="submit" variant="primary" size="lg" loading={busy} className="w-full">
            {mode === "login" ? "Sign in" : "Create account"}
          </Button>
          <p className="text-center text-[13px] text-text-muted">
            {mode === "login" ? (
              <>
                New to Mindvault?{" "}
                <button type="button" className="text-accent hover:underline" onClick={() => { setMode("register"); setError(""); }}>
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{" "}
                <button type="button" className="text-accent hover:underline" onClick={() => { setMode("login"); setError(""); }}>
                  Sign in
                </button>
              </>
            )}
          </p>
        </form>

        <div className="mt-4 rounded-md border border-border-subtle bg-bg-panel px-4 py-3 text-[12px] leading-relaxed text-text-muted">
          <p className="font-medium text-text-secondary">Demo account (seeded)</p>
          <p>
            <span className="font-mono text-text-secondary">ada@mindvault.example</span> ·{" "}
            <span className="font-mono text-text-secondary">Demo1234!</span> — opens the rich demo vault.
          </p>
        </div>
        <p className="mt-4 text-center text-[11px] text-text-muted">
          Independent reference implementation inspired by Obsidian. Not affiliated with or endorsed by Obsidian.
        </p>
      </div>
    </div>
  );
}
