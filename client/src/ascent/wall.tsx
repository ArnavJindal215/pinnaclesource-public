import React from "react";

const SNIPS: Array<{ k: string; code: string }> = [
  { k: "Print & Output", code: `print("Hello, world")\n# Hello, world` },
  { k: "Variables", code: `name = "Ada"\nlevel = 1\nprint(name, level)` },
  { k: "Strings", code: `peak = "olympus"\nprint(peak.title())\n# Olympus` },
  { k: "Conditionals", code: `if score >= 50:\n    print("Passed")\nelse:\n    print("Try again")` },
  { k: "While Loops", code: `lives = 5\nwhile lives > 0:\n    lives -= 1` },
  { k: "For Loops & Range", code: `for step in range(3):\n    print(step)` },
  { k: "Lists", code: `camps = ["Foothills"]\ncamps.append("Grove")\nprint(len(camps))` },
  { k: "Tuples", code: `point = (4, 7)\nx, y = point` },
  { k: "Sets", code: `seen = set()\nseen.add("ada")\nprint("ada" in seen)` },
  { k: "Dictionaries", code: `xp = {"ada": 120}\nxp["ada"] += 10` },
  { k: "Comprehensions", code: `sq = [n * n for n in range(5)]\n# [0, 1, 4, 9, 16]` },
  { k: "Functions", code: `def greet(name):\n    return f"Hi, {name}"` },
  { k: "Lambda, Map & Filter", code: `evens = list(filter(\n    lambda n: n % 2 == 0,\n    nums))` },
  { k: "File Handling", code: `with open("notes.txt") as f:\n    lines = f.readlines()` },
  { k: "JSON", code: `import json\ndata = json.loads(raw)` },
  { k: "Exceptions", code: `try:\n    n = int(text)\nexcept ValueError:\n    n = 0` },
  { k: "Classes & Objects", code: `class Climber:\n    def __init__(self, name):\n        self.name = name` },
  { k: "Decorators", code: `@cache\ndef fib(n):\n    if n < 2:\n        return n\n    return fib(n-1) + fib(n-2)` },
  { k: "Iterators & Generators", code: `def countdown(n):\n    while n > 0:\n        yield n\n        n -= 1` },
  { k: "Regular Expressions", code: `import re\nre.findall(r"\\d+", text)` },
  { k: "APIs", code: `r = requests.get(url)\ndata = r.json()` },
  { k: "Async & Await", code: `async def main():\n    await asyncio.sleep(1)\n    print("done")` },
  { k: "Testing", code: `def test_add():\n    assert add(2, 3) == 5` },
  { k: "Type Hints", code: `def area(w: int) -> int:\n    return w * w` },
];

const KW = new Set([
  "def", "return", "for", "in", "if", "elif", "else", "while", "import", "from", "class", "with", "as",
  "try", "except", "lambda", "async", "await", "yield", "assert", "raise", "pass", "is", "not", "and", "or",
  "True", "False", "None",
]);
const TOKEN = /(#.*$)|([rf]?"[^"]*"|[rf]?'[^']*')|(@\w+)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)|(\s+)|(\S)/g;

export const tokens = (line: string) => {
  const out: Array<[string, string]> = [];
  const re = new RegExp(TOKEN.source, "g");
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) {
    const [t, com, str, deco, num, word] = m;
    const tone = com ? "as-c" : str ? "as-s" : deco ? "as-d" : num ? "as-n"
      : word && KW.has(word) ? "as-k" : word && line[re.lastIndex] === "(" ? "as-f" : "";
    out.push([tone, t]);
  }
  return out;
};

const paint = (line: string) => tokens(line).map(([tone, t], k) => (tone ? <span key={k} className={tone}>{t}</span> : t));

const PAINTED = SNIPS.map((s) => s.code.split("\n").map((l, i) => (
  <span key={i} className="as-tile__l">{l ? paint(l) : " "}</span>
)));

const COLS = 6;
const REPS = 3;
const COLUMNS = Array.from({ length: COLS }, (_, c) => SNIPS.map((_, i) => i).filter((i) => i % COLS === c));
const SPEED = [74, 92, 66, 86, 80, 98];

const Tile: React.FC<{ i: number }> = ({ i }) => (
  <div className="as-tile">
    <p className="as-tile__k"><span>{SNIPS[i].k}</span><span>{String(i + 1).padStart(2, "0")}</span></p>
    <pre className="as-tile__code"><code>{PAINTED[i]}</code></pre>
  </div>
);

export const CodeWall: React.FC = () => (
  <div className="as-wall" aria-hidden="true">
    <div className="as-wall__in">
      {COLUMNS.map((col, c) => (
        <div key={c} className="as-wall__col" data-dir={c % 2 ? "down" : "up"}>
          <div className="as-wall__track" style={{ animationDuration: `${SPEED[c]}s`, animationDelay: `${-c * 13}s` }}>
            {Array.from({ length: REPS * 2 }, (_, r) => col.map((i) => <Tile key={`${r}-${i}`} i={i} />))}
          </div>
        </div>
      ))}
    </div>
  </div>
);

export const WALL_CSS = `
.as-wall { position: absolute; inset: -6% 0; display: flex; justify-content: center; opacity: 0.8; }
.as-wall__in {
  flex-shrink: 0; width: max(1180px, 118vw);
  display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); column-gap: 14px;
}
.as-wall__col { min-width: 0; }
.as-wall__track {
  display: grid; row-gap: 14px; padding-bottom: 14px;
  animation: as-drift 80s linear infinite; will-change: transform;
}
.as-wall__col[data-dir="down"] .as-wall__track { animation-direction: reverse; margin-top: -110px; }
.as-wall[data-paused] .as-wall__track { animation-play-state: paused; }
@keyframes as-drift { from { transform: translate3d(0, 0, 0); } to { transform: translate3d(0, -50%, 0); } }

.as-tile {
  border-radius: 14px; padding: 15px 18px 18px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.05) 0%, rgba(255, 255, 255, 0.022) 100%);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.065);
}
.as-tile__k {
  display: flex; justify-content: space-between; gap: 10px; margin-bottom: 12px;
  font-family: var(--mono); font-size: 10px; font-weight: 500; letter-spacing: 0.05em; text-transform: uppercase;
  color: rgba(242, 241, 238, 0.32); white-space: nowrap; overflow: hidden;
}
.as-tile__code {
  font-family: var(--mono); font-size: 12.5px; line-height: 1.7;
  color: rgba(242, 241, 238, 0.6); white-space: pre; overflow: hidden;
}
.as-tile__code code { font: inherit; }
.as-tile__l { display: block; }
.as-k { color: rgba(242, 241, 238, 0.92); }
.as-f { color: #A9B9CF; }
.as-s { color: #D3A587; }
.as-n { color: #A7BE9F; }
.as-d { color: #C9B27F; }
.as-c { color: rgba(242, 241, 238, 0.3); }
`;
