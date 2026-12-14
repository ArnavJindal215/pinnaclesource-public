import React from "react";
import { Mark } from "./gods";

export const MarkArt: React.FC<{ mark: Mark }> = ({ mark }) => {
  switch (mark) {
    case "blank":
      return <p className="pn-mk pn-mk-blank"><span>print(</span><i><b /></i><span>)</span><em>{"\u2713"}</em></p>;
    case "recall":
      return <div className="pn-mk pn-mk-recall"><span className="pn-mk-card"><i /><i /><i /></span></div>;
    case "forge":
      return <p className="pn-mk pn-mk-forge"><span>def</span><i><b /></i><span>():</span><u>{Array.from({ length: 6 }, (_, k) => <s key={k} style={{ ["--k" as string]: k }} />)}</u></p>;
    case "predict":
      return <p className="pn-mk pn-mk-predict"><span>?</span>{["a", "b", "c", "d"].map((t, k) => <i key={t} style={{ ["--k" as string]: k }}>{t}</i>)}</p>;
    case "heal":
      return (
        <svg className="pn-mk pn-mk-heal" viewBox="0 0 220 40" aria-hidden="true">
          <path d="M0 20 H40 L46 20 L50 6 L55 34 L60 20 H92 L98 20 L101 12 L104 28 L108 20 H140 L146 20 L150 8 L155 32 L160 20 H220" pathLength={1} />
        </svg>
      );
    default:
      return <p className="pn-mk pn-mk-judge"><i>A</i><span /><i>B</i></p>;
  }
};
