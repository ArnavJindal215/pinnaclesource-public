import React, { useState } from "react";
import { readableError, updateProfile } from "./api";
import { useAuth } from "./AuthProvider";
import { Mark } from "../design/Mark";

type Lang = {
  id: string;
  name: string;
  note: string;
  ready?: boolean;
};

const LANGUAGES: Lang[] = [
  { id: "python",     name: "Python",     note: "Easy to read, and used almost everywhere.", ready: true },
  { id: "javascript", name: "JavaScript", note: "The language of the web." },
  { id: "sql",        name: "SQL",        note: "Query and shape data." },
  { id: "typescript", name: "TypeScript", note: "JavaScript with types." },
  { id: "go",         name: "Go",         note: "Fast, simple backend code." },
  { id: "rust",       name: "Rust",       note: "Fast and memory safe." },
];

export const LanguageGate: React.FC = () => {
  const { setProfile, signOut } = useAuth();
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const choose = async (id: string) => {
    if (saving) return;
    setSaving(id);
    setError(null);
    try {
      const next = await updateProfile({ learning_language: id });
      setProfile(next);
    } catch (e) {
      setError(readableError(e));
      setSaving(null);
    }
  };

  return (
    <div className="pn pn-langgate" role="dialog" aria-modal="true" aria-labelledby="pn-lang-h">
      <div className="pn-langgate-in">
        <Mark size={26} className="pn-langgate-mark" />
        <p className="pn-mono pn-langgate-eyebrow">Pick a language</p>
        <h1 id="pn-lang-h" className="pn-langgate-h">What are you here to learn?</h1>

        <ul className="pn-langlist">
          {LANGUAGES.map((l, i) => (
            <li key={l.id}>
              <button
                type="button"
                className="pn-lang"
                data-ready={l.ready ? "true" : "false"}
                disabled={!l.ready || saving !== null}
                aria-disabled={!l.ready}
                onClick={() => l.ready && choose(l.id)}
              >
                <span className="pn-mono pn-lang-idx">{String(i + 1).padStart(2, "0")}</span>
                <span className="pn-lang-body">
                  <span className="pn-lang-name">{l.name}</span>
                  <span className="pn-lang-note">{l.note}</span>
                </span>
                <span className="pn-mono pn-lang-state">
                  {l.ready
                    ? (saving === l.id ? "Opening…" : "Open")
                    : "Coming soon"}
                </span>
              </button>
            </li>
          ))}
        </ul>

        {error && <p className="pn-langgate-err" role="alert">{error}</p>}

        <button type="button" className="pn-langgate-out" onClick={() => void signOut()}>
          Sign out instead
        </button>
      </div>
    </div>
  );
};

export default LanguageGate;
