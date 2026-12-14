import React from "react";
import { Pill, Words } from "./parts";
import { CodeWall, WALL_CSS } from "./wall";

const FACES: Array<[string, string, string]> = [
  ["A", "#D3A587", "#8C5E44"], ["M", "#A9B9CF", "#56677F"], ["S", "#A7BE9F", "#566E50"],
  ["J", "#C9B27F", "#7D6838"], ["R", "#D9A0A0", "#8A4F52"],
];

export const Hero: React.FC = () => (
  <section id="top" className="as-hero" aria-labelledby="as-hero-title">
    <div className="as-hero__stage">
      <CodeWall />
      <div className="as-hero__shade" aria-hidden="true" />
      <div className="as-hero__body as-pad">
        <div className="as-hero__badge as-trust">
          <span className="as-trust__faces" aria-hidden="true">
            {FACES.map((f, i) => (
              <i key={i} style={{ ["--i" as string]: i, ["--a" as string]: f[1], ["--b" as string]: f[2] }}>{f[0]}</i>
            ))}
          </span>
          <p className="as-trust__text">
            <b aria-hidden="true">{"{"}</b>Trusted by users across 15 countries<b aria-hidden="true">{"}"}</b>
          </p>
        </div>
        <h1 id="as-hero-title" className="as-hero__title" aria-label="Code your way to the top">
          <span className="as-hero__line" aria-hidden="true"><Words text="Code your way" /></span>
          <span className="as-hero__line" aria-hidden="true"><Words text="to the top" /></span>
        </h1>
        <p className="as-hero__lede">
          What if Python was alive? Every problem you solve takes you further up Olympus, where six monsters are waiting.
        </p>
        <div className="as-hero__go">
          <Pill to="/auth?mode=signup" size="lg" arrow>Start climbing</Pill>
          <Pill to="/auth" size="lg" tone="ghost">Sign in</Pill>
        </div>
      </div>
    </div>
    <div className="as-intro" aria-hidden="true">
      <div className="as-intro__frame" />
      <div className="as-intro__foot">
        <span className="as-intro__lights">{[0, 1, 2, 3, 4].map((i) => <i key={i} />)}</span>
        <span className="as-label as-intro__count">000</span>
      </div>
    </div>
  </section>
);

export const HERO_CSS = WALL_CSS + `
.as-hero { position: relative; height: 100svh; min-height: 620px; }
.as-hero__stage { position: absolute; inset: 0; overflow: hidden; background: var(--bg); }

.as-hero__shade {
  position: absolute; inset: 0; pointer-events: none;
  background:
    radial-gradient(60% 56% at 50% 52%, rgba(10, 10, 11, 0.97) 0%, rgba(10, 10, 11, 0.88) 40%, rgba(10, 10, 11, 0.5) 76%, rgba(10, 10, 11, 0.36) 100%),
    linear-gradient(180deg, rgba(10, 10, 11, 0.9) 0%, rgba(10, 10, 11, 0) 20%, rgba(10, 10, 11, 0) 62%, var(--bg) 100%);
}

.as-hero__body {
  position: relative; z-index: 2; height: 100%;
  display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center;
  padding-top: calc(var(--head) * 0.5);
}
.as-hero__badge { margin-bottom: 30px; }
.as-trust { display: flex; flex-direction: column; align-items: center; gap: 14px; }
.as-trust__faces { display: flex; padding-left: 10px; }
.as-trust__faces i {
  display: grid; place-items: center; width: 38px; height: 38px; margin-left: -10px; border-radius: 50%;
  font-style: normal; font-size: 14px; font-weight: 600; color: rgba(11, 11, 12, 0.78);
  background: radial-gradient(circle at 32% 28%, var(--a), var(--b));
  box-shadow: 0 0 0 2.5px var(--bg), inset 0 1px 0 rgba(255, 255, 255, 0.35), 0 6px 14px -6px rgba(0, 0, 0, 0.8);
  transition: transform 420ms cubic-bezier(0.34, 1.56, 0.64, 1);
  transition-delay: calc(var(--i) * 30ms);
}
@media (hover: hover) {
  .as-trust:hover .as-trust__faces i { transform: translateX(calc((var(--i) - 2) * 5px)) translateY(-2px); }
}
.as-trust__text { display: flex; align-items: center; gap: 8px; font-size: 16px; color: var(--dim); }
.as-trust__text b { font-family: var(--mono); font-size: 17px; font-weight: 500; color: #D9A441; }
.as-hero__title { font-size: clamp(48px, 7.4vw, 124px); font-weight: 500; letter-spacing: -0.045em; line-height: 0.98; }
.as-hero__line { display: block; overflow: hidden; padding: 0 0.05em 0.12em; margin-bottom: -0.12em; }
.as-hero__lede {
  margin-top: 28px; max-width: 32em;
  font-size: clamp(16px, 1.3vw, 19px); line-height: 1.5; color: var(--dim); text-wrap: balance;
}
.as-hero__go { margin-top: 36px; display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; }

.as-intro { display: none; position: absolute; inset: 0; z-index: 5; pointer-events: none; }
.as[data-intro] .as-intro { display: block; }
.as-intro__frame { position: absolute; box-shadow: inset 0 0 0 1.5px rgba(242, 241, 238, 0.92); }
.as-intro__foot { position: absolute; display: flex; align-items: center; justify-content: space-between; }
.as-intro__lights { display: flex; gap: 7px; }
.as-intro__lights i {
  width: 7px; height: 7px; border-radius: 50%; background: rgba(255, 255, 255, 0.14);
  transition: background-color 90ms linear, box-shadow 90ms linear;
}
.as-intro__lights i[data-on] { background: var(--accent); box-shadow: 0 0 10px rgba(226, 112, 63, 0.55); }
.as-intro__count { color: var(--dim); font-variant-numeric: tabular-nums; }

@media (max-width: 640px) {
  .as-hero__badge { margin-bottom: 24px; }
  .as-trust__faces i { width: 32px; height: 32px; font-size: 12px; }
  .as-trust__text { font-size: 14px; }
  .as-hero__title { font-size: clamp(42px, 12.6vw, 64px); }
  .as-hero__lede { font-size: 16px; margin-top: 22px; }
  .as-hero__go { margin-top: 30px; flex-direction: column; align-items: stretch; width: 100%; max-width: 320px; }
  .as-wall { opacity: 0.6; }
}
`;
