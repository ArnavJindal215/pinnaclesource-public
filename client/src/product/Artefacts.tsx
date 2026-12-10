import React from "react";
import { Artefact } from "./types";

const Note: React.FC<{ label: string; body: string }> = ({ label, body }) => (
  <div className="pn-art" data-kind="note">
    <p className="pn-mono pn-art-label">{label}</p>
    <p className="pn-art-body">{body}</p>
  </div>
);

const Lines: React.FC<{ label: string; lines: string[]; kind: "log" | "code" }> = ({
  label, lines, kind,
}) => (
  <div className="pn-art" data-kind={kind}>
    <p className="pn-mono pn-art-label">{label}</p>
    <div className="pn-art-lines">
      {lines.map((l, i) => (
        <div key={i} className="pn-art-line">
          <span className="pn-art-n">{String(i + 1).padStart(2, "0")}</span>
          <code>{l}</code>
        </div>
      ))}
    </div>
  </div>
);

const Timeline: React.FC<{
  label: string; rows: Array<{ at: string; who: string; what: string }>;
}> = ({ label, rows }) => (
  <div className="pn-art" data-kind="timeline">
    <p className="pn-mono pn-art-label">{label}</p>
    <ol className="pn-art-tl">
      {rows.map((r, i) => (
        <li key={i}>
          <span className="pn-art-tl-at">{r.at}</span>
          <span className="pn-art-tl-who">{r.who}</span>
          <span className="pn-art-tl-what">{r.what}</span>
        </li>
      ))}
    </ol>
  </div>
);

const Table: React.FC<{ label: string; head: string[]; rows: string[][] }> = ({
  label, head, rows,
}) => (
  <div className="pn-art" data-kind="table">
    <p className="pn-mono pn-art-label">{label}</p>
    <div className="pn-art-scroll">
      <table className="pn-art-table">
        <thead>
          <tr>{head.map((h) => <th key={h}>{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);

export const Artefacts: React.FC<{ items: Artefact[] }> = ({ items }) => {
  if (!items?.length) return null;
  return (
    <div className="pn-arts">
      {items.map((a, i) => {
        switch (a.type) {
          case "note":     return <Note key={i} label={a.label} body={a.body} />;
          case "log":      return <Lines key={i} label={a.label} lines={a.lines} kind="log" />;
          case "code":     return <Lines key={i} label={a.label} lines={a.lines} kind="code" />;
          case "timeline": return <Timeline key={i} label={a.label} rows={a.rows} />;
          case "table":    return <Table key={i} label={a.label} head={a.head} rows={a.rows} />;
          default:         return null;
        }
      })}
    </div>
  );
};

export default Artefacts;
