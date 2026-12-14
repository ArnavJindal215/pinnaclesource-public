export interface Task { name: string; value: string; left: string; right: string; goal: string; answer: string; time: number }
export interface Run { out: string; err: string | null; note: boolean }

type V =
  | { t: "int"; n: number } | { t: "bool"; n: number } | { t: "float"; n: number }
  | { t: "str"; s: string } | { t: "NoneType" } | { t: "slice" }
  | { t: "list"; a: V[] } | { t: "tuple"; a: V[] }
  | { t: "builtin_function_or_method"; s: string; self?: string }
  | { t: "type"; s: string };

type N =
  | { k: "lit"; v: V; word?: boolean } | { k: "opaque" } | { k: "big" } | { k: "name"; id: string }
  | { k: "seq"; t: "list" | "tuple"; items: N[] } | { k: "un"; op: string; a: N } | { k: "bin"; op: string; a: N; b: N }
  | { k: "cmp"; ops: string[]; items: N[] } | { k: "not"; a: N } | { k: "and" | "or"; items: N[] }
  | { k: "attr"; a: N; id: string } | { k: "call"; f: N; args: N[] } | { k: "sub"; a: N; i: N }
  | { k: "slice"; lo: N | null; hi: N | null; st: N | null };

interface Tok { k: "name" | "num" | "str" | "op" | "end"; v: string; node?: N; bytes?: boolean; fault?: string; at?: number; to?: number }

export const SIMPLE = "This little editor only runs simple code.";
const BIG = "That's too big for this little editor.";

class Stop extends Error {
  note: boolean;
  constructor(msg: string, note = false) { super(msg); this.note = note; }
}
const raise = (msg: string): never => { throw new Stop(msg); };
const simple = (): never => { throw new Stop(SIMPLE, true); };
const big = (): never => { throw new Stop(BIG, true); };
const bad = (msg = "invalid syntax"): never => raise(`SyntaxError: ${msg}`);

const re = (src: string, fallback: RegExp) => { try { return new RegExp(src, "u"); } catch { return fallback; } };
const ID_START = re("[\\p{ID_Start}_]", /[A-Za-z_]/);
const ID_PART = re("[\\p{ID_Continue}]", /\w/);
const HIDDEN = re("[\\p{C}\\p{Z}]", /[^ -~¡-￿]/);
const SPACE = "[ \\t\\n\\r\\x0b\\x0c\\x1c-\\x1f\\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]";

const KEYWORDS = new Set(("False None True and as assert async await break class continue def del elif else except "
  + "finally for from global if import in is lambda nonlocal not or pass raise return try while with yield").split(" "));
const SOFT = new Set(["match", "case", "type", "_"]);
const GLOBALS = ["__name__", "__doc__", "__package__", "__loader__", "__spec__", "__builtins__", "__file__", "__cached__"];
const BUILTINS = ("__name__ __doc__ __package__ __loader__ __spec__ __build_class__ __import__ abs all any ascii bin "
  + "breakpoint callable chr compile delattr dir divmod eval exec format getattr globals hasattr hash hex id input "
  + "isinstance issubclass iter aiter len locals max min next anext oct ord pow print repr round setattr sorted sum "
  + "vars None Ellipsis NotImplemented False True bool memoryview bytearray bytes classmethod complex dict enumerate "
  + "filter float frozenset property int list map object range reversed set slice staticmethod str super tuple type "
  + "zip __debug__ BaseException BaseExceptionGroup Exception GeneratorExit KeyboardInterrupt SystemExit "
  + "ArithmeticError AssertionError AttributeError BufferError EOFError ImportError LookupError MemoryError NameError "
  + "OSError ReferenceError RuntimeError StopAsyncIteration StopIteration SyntaxError SystemError TypeError ValueError "
  + "Warning FloatingPointError OverflowError ZeroDivisionError BytesWarning DeprecationWarning EncodingWarning "
  + "FutureWarning ImportWarning PendingDeprecationWarning ResourceWarning RuntimeWarning SyntaxWarning UnicodeWarning "
  + "UserWarning BlockingIOError ChildProcessError ConnectionError FileExistsError FileNotFoundError InterruptedError "
  + "IsADirectoryError NotADirectoryError PermissionError ProcessLookupError TimeoutError IndentationError "
  + "_IncompleteInputError IndexError KeyError ModuleNotFoundError NotImplementedError PythonFinalizationError "
  + "RecursionError UnboundLocalError UnicodeError BrokenPipeError ConnectionAbortedError ConnectionRefusedError "
  + "ConnectionResetError TabError UnicodeDecodeError UnicodeEncodeError UnicodeTranslateError ExceptionGroup "
  + "EnvironmentError IOError open quit exit copyright credits license help").split(" ");
const FUNCS = new Set(("__build_class__ __import__ abs all any ascii bin breakpoint callable chr compile delattr dir "
  + "divmod eval exec format getattr globals hasattr hash hex id input isinstance issubclass iter aiter len locals max "
  + "min next anext oct ord pow print repr round setattr sorted sum vars open").split(" "));
const CLASSES = new Set(BUILTINS.filter((b) => /^(?:[A-Z]|_I)/.test(b) && !["None", "Ellipsis", "NotImplemented", "False", "True"].includes(b))
  .concat("bool memoryview bytearray bytes classmethod complex dict enumerate filter float frozenset property int list map object range reversed set slice staticmethod str super tuple type zip".split(" ")));
const MODULES = new Set(("abc annotationlib antigravity argparse array ast asyncio atexit base64 bdb binascii bisect "
  + "builtins bz2 cProfile calendar cmath cmd code codecs codeop collections colorsys compileall compression concurrent "
  + "configparser contextlib contextvars copy copyreg csv ctypes curses dataclasses datetime dbm decimal difflib dis "
  + "doctest email encodings ensurepip enum errno faulthandler fcntl filecmp fileinput fnmatch fractions ftplib "
  + "functools gc genericpath getopt getpass gettext glob graphlib grp gzip hashlib heapq hmac html http idlelib imaplib "
  + "importlib inspect io ipaddress itertools json keyword linecache locale logging lzma mailbox marshal math mimetypes "
  + "mmap modulefinder msvcrt multiprocessing netrc nt ntpath nturl2path numbers opcode operator optparse os pathlib pdb "
  + "pickle pickletools pkgutil platform plistlib poplib posix posixpath pprint profile pstats pty pwd py_compile "
  + "pyclbr pydoc pydoc_data pyexpat queue quopri random re readline reprlib resource rlcompleter runpy sched secrets "
  + "select selectors shelve shlex shutil signal site smtplib socket socketserver sqlite3 sre_compile sre_constants "
  + "sre_parse ssl stat statistics string stringprep struct subprocess symtable sys sysconfig syslog tabnanny tarfile "
  + "tempfile termios textwrap this threading time timeit tkinter token tokenize tomllib trace traceback tracemalloc "
  + "tty turtle turtledemo types typing unicodedata unittest urllib uuid venv warnings wave weakref webbrowser winreg "
  + "winsound wsgiref xml xmlrpc zipapp zipfile zipimport zlib zoneinfo").split(" "));
const INT_DIR = "as_integer_ratio bit_count bit_length conjugate denominator from_bytes imag is_integer numerator real to_bytes";
const DIRS: Record<string, string[]> = {
  str: ("capitalize casefold center count encode endswith expandtabs find format format_map index isalnum isalpha "
    + "isascii isdecimal isdigit isidentifier islower isnumeric isprintable isspace istitle isupper join ljust lower "
    + "lstrip maketrans partition removeprefix removesuffix replace rfind rindex rjust rpartition rsplit rstrip split "
    + "splitlines startswith strip swapcase title translate upper zfill").split(" "),
  int: INT_DIR.split(" "),
  bool: INT_DIR.split(" "),
  float: "as_integer_ratio conjugate from_number fromhex hex imag is_integer real".split(" "),
  list: "append clear copy count extend index insert pop remove reverse sort".split(" "),
  tuple: ["count", "index"],
  NoneType: [],
  builtin_function_or_method: [],
};
const METHODS = new Set(("upper lower title capitalize swapcase casefold strip lstrip rstrip split isupper islower "
  + "isalpha isdigit isdecimal isnumeric isalnum isspace isascii istitle").split(" "));

const cost = (a: string, b: string) => (a === b ? 0 : a.toLowerCase() === b.toLowerCase() ? 1 : 2);
const distance = (a: string, b: string) => {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j * 2);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i * 2;
    for (let j = 1; j <= b.length; j++) {
      const keep = row[j];
      row[j] = Math.min(row[j] + 2, row[j - 1] + 2, prev + cost(a[i - 1], b[j - 1]));
      prev = keep;
    }
  }
  return row[b.length];
};
const suggest = (name: string, pool: string[]) => {
  if (name.length > 40) return null;
  let best: string | null = null;
  let bestAt = Infinity;
  for (const item of pool) {
    if (item === name) continue;
    const most = Math.min(Math.floor(((item.length + name.length + 3) * 2) / 6), bestAt - 1);
    const d = distance(name, item);
    if (d <= most && (!best || d < bestAt)) { best = item; bestAt = d; }
  }
  return best;
};

const int = (n: number): V => { if (!Number.isSafeInteger(n)) big(); return { t: "int", n: n || 0 }; };
const flt = (n: number): V => ({ t: "float", n });
const str = (s: string): V => { if (s.length > 5000) big(); return { t: "str", s }; };
const bool = (b: boolean): V => ({ t: "bool", n: b ? 1 : 0 });
const NONE: V = { t: "NoneType" };
const chars = (s: string) => Array.from(s);
type Num = Extract<V, { n: number }>;
const isNum = (v: V): v is Num => v.t === "int" || v.t === "bool" || v.t === "float";
const isInt = (v: V): v is Num => v.t === "int" || v.t === "bool";
const truthy = (v: V): boolean => {
  if (isNum(v)) return v.n !== 0;
  if (v.t === "str") return v.s.length > 0;
  if (v.t === "list" || v.t === "tuple") return v.a.length > 0;
  return v.t !== "NoneType";
};

const pyFloat = (x: number): string => {
  if (Number.isNaN(x)) return "nan";
  if (!Number.isFinite(x)) return x > 0 ? "inf" : "-inf";
  if (x === 0) return Object.is(x, -0) ? "-0.0" : "0.0";
  const [m, e] = x.toExponential().split("e");
  const exp = Number(e);
  const sign = m[0] === "-" ? "-" : "";
  const digits = m.replace("-", "").replace(".", "");
  if (exp < -4 || exp >= 16) {
    const mant = digits.length > 1 ? `${digits[0]}.${digits.slice(1)}` : digits;
    return `${sign}${mant}e${exp < 0 ? "-" : "+"}${String(Math.abs(exp)).padStart(2, "0")}`;
  }
  if (exp < 0) return `${sign}0.${"0".repeat(-exp - 1)}${digits}`;
  const whole = digits.length > exp + 1 ? digits.slice(0, exp + 1) : digits.padEnd(exp + 1, "0");
  return `${sign}${whole}.${digits.slice(exp + 1) || "0"}`;
};

const quote = (s: string) => {
  const q = s.includes("'") && !s.includes('"') ? '"' : "'";
  let r = q;
  for (const ch of s) {
    const cp = ch.codePointAt(0) as number;
    if (ch === q || ch === "\\") r += "\\" + ch;
    else if (ch === "\n") r += "\\n";
    else if (ch === "\r") r += "\\r";
    else if (ch === "\t") r += "\\t";
    else if (ch !== " " && HIDDEN.test(ch)) {
      r += cp < 0x100 ? `\\x${cp.toString(16).padStart(2, "0")}` : cp < 0x10000
        ? `\\u${cp.toString(16).padStart(4, "0")}` : `\\U${cp.toString(16).padStart(8, "0")}`;
    } else r += ch;
  }
  return r + q;
};

const repr = (v: V): string => {
  switch (v.t) {
    case "int": return String(v.n);
    case "bool": return v.n ? "True" : "False";
    case "float": return pyFloat(v.n);
    case "str": return quote(v.s);
    case "NoneType": return "None";
    case "list": return `[${v.a.map(repr).join(", ")}]`;
    case "tuple": return v.a.length === 1 ? `(${repr(v.a[0])},)` : `(${v.a.map(repr).join(", ")})`;
    case "type": return `<class '${v.s}'>`;
    case "builtin_function_or_method": return v.self === undefined ? `<built-in function ${v.s}>` : simple();
    default: return simple();
  }
};
const show = (v: V) => (v.t === "str" ? v.s : repr(v));

const utf8 = (cs: string[]) => cs.reduce((n, c) => {
  const cp = c.codePointAt(0) as number;
  return n + (cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4);
}, 0);
const ESC: Record<string, string> = { "\\": "\\", "'": "'", '"': '"', a: "\x07", b: "\b", f: "\f", n: "\n", r: "\r", t: "\t", v: "\v" };
const unescape = (body: string[]): string | null => {
  let out = "";
  for (let k = 0; k < body.length; k++) {
    const c = body[k];
    if (c !== "\\") { out += c; continue; }
    const n = body[k + 1] ?? "";
    if (n in ESC) { out += ESC[n]; k++; continue; }
    if (/[0-7]/.test(n)) {
      let m = 1;
      while (m < 3 && /[0-7]/.test(body[k + 1 + m] ?? "")) m++;
      out += String.fromCodePoint(parseInt(body.slice(k + 1, k + 1 + m).join(""), 8));
      k += m;
      continue;
    }
    if (n === "x" || n === "u" || n === "U") {
      const len = n === "x" ? 2 : n === "u" ? 4 : 8;
      const hex = body.slice(k + 2, k + 2 + len);
      let got = 0;
      while (got < hex.length && /[0-9a-fA-F]/.test(hex[got])) got++;
      const from = utf8(body.slice(0, k));
      if (got < len) {
        const want = n === "x" ? "xXX" : n === "u" ? "uXXXX" : "UXXXXXXXX";
        raise(`SyntaxError: (unicode error) 'unicodeescape' codec can't decode bytes in position ${from}-${from + 1 + got}: truncated \\${want} escape`);
      }
      const cp = parseInt(hex.join(""), 16);
      if (cp > 0x10ffff) raise(`SyntaxError: (unicode error) 'unicodeescape' codec can't decode bytes in position ${from}-${from + 1 + len}: illegal Unicode character`);
      out += String.fromCodePoint(cp);
      k += 1 + len;
      continue;
    }
    if (n === "N") return null;
    out += c;
  }
  return out;
};

const PAIRS: Array<[string, string]> = [["u", "b"], ["u", "r"], ["u", "f"], ["u", "t"], ["b", "f"], ["b", "t"], ["f", "t"]];
const isPrefix = (w: string) => /^[bBuUrRfFtT]{1,5}$/.test(w) && new Set(w.toLowerCase()).size === w.length;
const OPS3 = ["**=", "//=", ">>=", "<<=", "..."];
const OPS2 = ["!=", "<>", "**", "//", "==", "<=", ">=", "<<", ">>", "->", ":=", "+=", "-=", "*=", "/=", "%=", "&=", "|=", "^=", "@="];
const SINGLE = "+-*/%@&|^~<>()[]{},:.;=!$?`";
const CLOSE: Record<string, string> = { ")": "(", "]": "[", "}": "{" };

const lex = (line: string) => {
  const s = Array.from(line);
  const toks: Tok[] = [];
  const open: string[] = [];
  const ch = (k: number) => s[k] ?? "";
  const dig = (c: string) => c >= "0" && c <= "9";
  const ending = (j: number, kind: string) => {
    const c = ch(j);
    let w = "";
    for (let k = j; ID_PART.test(ch(k)); k++) w += ch(k);
    if (["and", "else", "for", "if", "in", "is", "or", "not"].includes(w)) return;
    if (/^[A-Za-z0-9_]$/.test(c)) bad(`invalid ${kind} literal`);
  };
  const tail = (j: number) => {
    for (;;) {
      while (dig(ch(j))) j++;
      if (ch(j) !== "_") return j;
      j++;
      if (!dig(ch(j))) bad("invalid decimal literal");
    }
  };
  const number = (i: number): number => {
    let j = i;
    const radix = ch(j) === "0" ? ch(j + 1).toLowerCase() : "";
    if (radix === "x" || radix === "o" || radix === "b") {
      const ok = radix === "x" ? /^[0-9a-fA-F]$/ : radix === "o" ? /^[0-7]$/ : /^[01]$/;
      const name = radix === "x" ? "hexadecimal" : radix === "o" ? "octal" : "binary";
      j += 2;
      do {
        if (ch(j) === "_") j++;
        if (!ok.test(ch(j))) {
          if (radix !== "x" && dig(ch(j))) bad(`invalid digit '${ch(j)}' in ${name} literal`);
          bad(`invalid ${name} literal`);
        }
        while (ok.test(ch(j))) j++;
      } while (ch(j) === "_");
      if (radix !== "x" && dig(ch(j))) bad(`invalid digit '${ch(j)}' in ${name} literal`);
      ending(j, name);
      const n = parseInt(s.slice(i + 2, j).join("").replace(/_/g, ""), radix === "x" ? 16 : radix === "o" ? 8 : 2);
      toks.push({ k: "num", v: s.slice(i, j).join(""), node: Number.isSafeInteger(n) ? { k: "lit", v: { t: "int", n } } : { k: "big" } });
      return j;
    }
    let frac = false, expo = false, imag = false;
    if (ch(j) === "0") {
      let nonzero = false;
      for (;;) {
        if (ch(j) === "_") { j++; if (!dig(ch(j))) bad("invalid decimal literal"); }
        if (ch(j) !== "0") break;
        j++;
      }
      if (dig(ch(j))) { nonzero = true; j = tail(j); }
      if (ch(j) === ".") { j++; frac = true; }
      else if (!/^[eEjJ]$/.test(ch(j)) && nonzero) {
        bad("leading zeros in decimal integer literals are not permitted; use an 0o prefix for octal integers");
      }
    } else if (ch(j) === ".") { j++; frac = true; }
    else { j = tail(j); if (ch(j) === ".") { j++; frac = true; } }
    if (frac && dig(ch(j))) j = tail(j);
    if (ch(j) === "e" || ch(j) === "E") {
      const e = j;
      j++;
      if (ch(j) === "+" || ch(j) === "-") { j++; if (!dig(ch(j))) bad("invalid decimal literal"); j = tail(j); expo = true; }
      else if (dig(ch(j))) { j = tail(j); expo = true; }
      else j = e;
    }
    if (ch(j) === "j" || ch(j) === "J") { j++; imag = true; ending(j, "imaginary"); }
    else ending(j, "decimal");
    const raw = s.slice(i, j).join("");
    const clean = raw.replace(/_/g, "");
    let node: N;
    if (imag) node = { k: "opaque" };
    else if (frac || expo) node = { k: "lit", v: { t: "float", n: Number(clean) } };
    else node = Number.isSafeInteger(Number(clean)) ? { k: "lit", v: { t: "int", n: Number(clean) } } : { k: "big" };
    toks.push({ k: "num", v: raw, node });
    return j;
  };
  const text = (i: number, prefix: string): number => {
    const p = prefix.toLowerCase();
    for (const [a, b] of PAIRS) if (p.includes(a) && p.includes(b)) bad(`'${a}' and '${b}' prefixes are incompatible`);
    const q = s[i];
    const triple = ch(i + 1) === q && ch(i + 2) === q;
    let j = i + (triple ? 3 : 1);
    let esc = false;
    const body: string[] = [];
    for (;;) {
      if (j >= s.length) {
        bad(triple ? "unterminated triple-quoted string literal (detected at line 2)"
          : `unterminated string literal (detected at line 2)${esc ? "; perhaps you escaped the end quote?" : ""}`);
      }
      const c = s[j];
      if (c === "\\") {
        if (ch(j + 1) === q) esc = true;
        body.push(c);
        if (j + 1 < s.length) body.push(s[j + 1]);
        j += 2;
        continue;
      }
      if (c === q && (!triple || (ch(j + 1) === q && ch(j + 2) === q))) { j += triple ? 3 : 1; break; }
      body.push(c);
      j++;
    }
    let node: N = { k: "opaque" };
    let fault: string | undefined;
    if (!p.includes("b") && !p.includes("t") && !(p.includes("f") && (body.includes("{") || body.includes("}")))) {
      try {
        const v = p.includes("r") ? body.join("") : unescape(body);
        if (v !== null) node = { k: "lit", v: { t: "str", s: v } };
      } catch (e) {
        if (!(e instanceof Stop)) throw e;
        fault = e.message;
      }
    }
    toks.push({ k: "str", v: s.slice(i, j).join(""), node, bytes: p.includes("b"), fault });
    return j;
  };
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === " " || c === "\t" || c === "\f") { i++; continue; }
    if (c === "#") break;
    if (c === "\\") { toks.push({ k: "op", v: "\\" }); break; }
    if (dig(c) || (c === "." && dig(ch(i + 1)))) { i = number(i); continue; }
    if (ID_START.test(c)) {
      let j = i + 1;
      while (j < s.length && ID_PART.test(s[j])) j++;
      const word = s.slice(i, j).join("");
      if ((ch(j) === '"' || ch(j) === "'") && isPrefix(word)) { i = text(j, word); continue; }
      toks.push({ k: "name", v: word, at: i, to: j });
      i = j;
      continue;
    }
    if (c === '"' || c === "'") { i = text(i, ""); continue; }
    const three = s.slice(i, i + 3).join(""), two = s.slice(i, i + 2).join("");
    const op = OPS3.includes(three) ? three : OPS2.includes(two) ? two : SINGLE.includes(c) ? c : "";
    if (!op) {
      const cp = (c.codePointAt(0) as number).toString(16).toUpperCase().padStart(4, "0");
      if (HIDDEN.test(c) || c.charCodeAt(0) < 32) bad(`invalid non-printable character U+${cp}`);
      bad(`invalid character '${c}' (U+${cp})`);
    }
    if (op === "(" || op === "[" || op === "{") open.push(op);
    else if (op in CLOSE) {
      const top = open.pop();
      if (!top) bad(`unmatched '${op}'`);
      if (top !== CLOSE[op]) bad(`closing parenthesis '${op}' does not match opening parenthesis '${top}'`);
    }
    toks.push({ k: "op", v: op });
    i += op.length;
  }
  toks.push({ k: "end", v: "" });
  return { toks, open };
};

type Ctx = "call" | "paren" | "sub" | "top";
const CMP = ["==", "!=", "<", ">", "<=", ">="];
const STARTERS = ["True", "False", "None", "not", "lambda", "await"];

const parse = (toks: Tok[], open: string[], loose = false): N => {
  let strict = loose;
  let p = 0, depth = 0, elem = 0;
  const last = toks.length - 1;
  const look = (o = 0): Tok => {
    const k = Math.min(p + o, last);
    if (toks[k].v === "\\" && toks[k].k === "op") bad("unexpected character after line continuation character");
    if (k === last && open.length) bad(`'${open[open.length - 1]}' was never closed`);
    return toks[k];
  };
  const isOp = (v: string, o = 0) => { const t = look(o); return t.k === "op" && t.v === v; };
  const isKw = (v: string, o = 0) => { const t = look(o); return t.k === "name" && t.v === v; };
  const eat = (v: string) => { if (isOp(v)) { p++; return true; } return false; };
  const starts = (t: Tok) => t.k === "num" || t.k === "str"
    || (t.k === "name" && (!KEYWORDS.has(t.v) || STARTERS.includes(t.v)))
    || (t.k === "op" && ["(", "[", "{", "~", "...", "-", "+"].includes(t.v));

  const cond = (): N => {
    p++;
    if (!starts(look())) bad();
    disj();
    if (!isKw("else")) bad("expected 'else' after 'if' expression");
    if (!strict) simple();
    p++;
    expr();
    return { k: "opaque" };
  };
  const comprehension = () => {
    while (isKw("for") || isKw("async")) {
      if (isKw("async")) p++;
      if (!isKw("for")) bad();
      p++;
      do bor(); while (eat(",") && !isKw("in"));
      if (!isKw("in")) bad();
      p++;
      disj();
      while (isKw("if")) { p++; disj(); }
    }
  };
  const assign = (ctx: Ctx, first: N | null): never => {
    if (ctx === "call") {
      if (first && first.k === "name") simple();
      bad('expression cannot contain assignment, perhaps you meant "=="?');
    }
    if (ctx === "top" || !first) simple();
    const f = first as N;
    p++;
    try { bor(); } catch (e) { if (e instanceof Stop && / was never closed$|unicode error|line continuation/.test(e.message)) throw e; bad(); }
    if (isOp("=") || isOp(":=")) bad();
    if (f.k === "name") bad("invalid syntax. Maybe you meant '==' or ':=' instead of '='?");
    const what = (f.k === "lit" && !f.word) || f.k === "big" ? "literal"
      : ["bin", "un", "and", "or", "not"].includes(f.k) ? "expression"
        : f.k === "call" ? "function call" : f.k === "attr" ? "attribute" : f.k === "sub" ? "subscript"
          : f.k === "cmp" ? "comparison" : "";
    if (!what) bad();
    return bad(`cannot assign to ${what} here. Maybe you meant '==' instead of '='?`);
  };
  const junction = (ctx: Ctx, first: N | null): never => {
    const t = look();
    if (t.k === "name" && (t.v === "for" || t.v === "async") && ctx !== "top") simple();
    if (t.k === "op" && t.v === ":=") simple();
    if (t.k === "op" && t.v === ";" && ctx === "top") simple();
    if (t.k === "op" && t.v === "=") assign(ctx, first);
    if (depth > 0 && starts(t) && !strict) {
      const head = toks[elem];
      const at = p;
      const blocked = head.k === "name" && (toks[elem + 1].k === "str" || SOFT.has(head.v));
      const tryExpr = () => {
        const was = strict;
        strict = true;
        try { expr(); return true; } catch (e) { if (e instanceof Stop && / was never closed$|unicode error|line continuation/.test(e.message)) throw e; return false; } finally { strict = was; }
      };
      const prefix = () => {
        const from = p, was = strict;
        let ok = true;
        strict = true;
        try {
          while (isOp("-") || isOp("+") || isOp("~") || isKw("not")) p++;
          atom();
          look();
        } catch (e) {
          if (e instanceof Stop && / was never closed$|unicode error|line continuation/.test(e.message)) throw e;
          ok = false;
        } finally { strict = was; }
        p = from;
        return ok;
      };
      const hint = blocked ? tryExpr() && starts(look()) && prefix() : prefix();
      if (hint) { tryExpr(); bad("invalid syntax. Perhaps you forgot a comma?"); }
      p = at;
    }
    return bad();
  };

  const list = (close: string, ctx: Exclude<Ctx, "top">) => {
    const items: N[] = [];
    let comma = false;
    const saved = elem;
    while (!isOp(close)) {
      elem = p;
      const t = look();
      if (t.k === "op" && (t.v === "*" || t.v === "**")) { if (!strict) simple(); p++; }
      if (ctx === "call" && t.k === "name" && !KEYWORDS.has(t.v) && isOp("=", 1)) { if (!strict) simple(); p += 2; }
      const node = ctx === "sub" ? slot() : expr();
      items.push(node);
      if (strict && isOp(":=") && node.k === "name") { p++; expr(); }
      if (strict && ctx !== "sub") comprehension();
      if (eat(",")) { comma = true; continue; }
      if (!isOp(close)) junction(ctx, node);
    }
    elem = saved;
    return { items, comma };
  };
  const slot = (): N => {
    let lo: N | null = null;
    if (!isOp(":")) { lo = expr(); if (!isOp(":")) return lo; }
    p++;
    const hi = isOp(":") || isOp(",") || isOp("]") ? null : expr();
    let st: N | null = null;
    if (eat(":")) st = isOp(",") || isOp("]") ? null : expr();
    return { k: "slice", lo, hi, st };
  };
  const group = (close: string, ctx: Exclude<Ctx, "top">) => {
    p++;
    depth++;
    const r = list(close, ctx);
    p++;
    depth--;
    return r;
  };
  const atom = (): N => {
    const t = look();
    if (t.k === "num") { p++; return t.node as N; }
    if (t.k === "str") {
      p++;
      if (t.fault) raise(t.fault);
      let node = t.node as N;
      while (look().k === "str") {
        const u = look();
        p++;
        if (u.fault) raise(u.fault);
        if (!!u.bytes !== !!t.bytes) bad("cannot mix bytes and nonbytes literals");
        const un = u.node as N;
        node = node.k === "lit" && node.v.t === "str" && un.k === "lit" && un.v.t === "str"
          ? { k: "lit", v: { t: "str", s: node.v.s + un.v.s } } : { k: "opaque" };
      }
      return node;
    }
    if (t.k === "name") {
      if (t.v === "True" || t.v === "False") { p++; return { k: "lit", v: bool(t.v === "True"), word: true }; }
      if (t.v === "None") { p++; return { k: "lit", v: NONE, word: true }; }
      if (t.v === "lambda" && strict) {
        p++;
        while (!isOp(":")) {
          if (isOp("*") || isOp("**")) p++;
          const u = look();
          if (u.k !== "name" || KEYWORDS.has(u.v)) bad();
          p++;
          if (eat("=")) expr();
          if (!eat(",") && !isOp(":")) bad();
        }
        p++;
        expr();
        return { k: "opaque" };
      }
      if (t.v === "lambda" || t.v === "yield" || t.v === "await") simple();
      if (KEYWORDS.has(t.v)) bad();
      p++;
      return { k: "name", id: t.v };
    }
    if (t.k === "op" && t.v === "(") {
      if (isKw("yield", 1)) simple();
      const r = group(")", "paren");
      return r.items.length === 1 && !r.comma ? r.items[0] : { k: "seq", t: "tuple", items: r.items };
    }
    if (t.k === "op" && t.v === "[") return { k: "seq", t: "list", items: group("]", "paren").items };
    if (t.k === "op" && t.v === "{") {
      if (!strict) simple();
      p++;
      depth++;
      while (!isOp("}")) {
        if (eat("**") || eat("*")) bor();
        else { expr(); if (eat(":")) expr(); }
        comprehension();
        if (!eat(",") && !isOp("}")) junction("paren", null);
      }
      p++;
      depth--;
      return { k: "opaque" };
    }
    if (t.k === "op" && t.v === "...") { p++; return { k: "opaque" }; }
    return bad();
  };
  const primary = (): N => {
    let a = atom();
    for (;;) {
      if (isOp(".")) {
        p++;
        const t = look();
        if (t.k !== "name" || KEYWORDS.has(t.v)) bad();
        p++;
        a = { k: "attr", a, id: t.v };
      } else if (isOp("(")) {
        a = { k: "call", f: a, args: group(")", "call").items };
      } else if (isOp("[")) {
        if (isOp("]", 1)) junction("paren", null);
        const r = group("]", "sub");
        a = { k: "sub", a, i: r.items.length === 1 && !r.comma ? r.items[0] : { k: "seq", t: "tuple", items: r.items } };
      } else return a;
    }
  };
  const power = (): N => {
    const a = primary();
    if (isOp("**")) { p++; return { k: "bin", op: "**", a, b: factor() }; }
    return a;
  };
  const factor = (): N => {
    const t = look();
    if (t.k === "op" && (t.v === "-" || t.v === "+" || t.v === "~")) {
      p++;
      if (isKw("not")) bad("'not' after an operator must be parenthesized");
      return { k: "un", op: t.v, a: factor() };
    }
    return power();
  };
  const chain = (next: () => N, ops: string[]) => (): N => {
    let a = next();
    for (;;) {
      const t = look();
      if (t.k !== "op" || !ops.includes(t.v)) return a;
      p++;
      a = { k: "bin", op: t.v, a, b: next() };
    }
  };
  const term = chain(factor, ["*", "/", "//", "%", "@"]);
  const bor = chain(chain(chain(chain(chain(term, ["+", "-"]), ["<<", ">>"]), ["&"]), ["^"]), ["|"]);
  const comp = (): N => {
    const items = [bor()];
    const ops: string[] = [];
    for (;;) {
      const t = look();
      if (t.k === "op" && t.v === "<>") bad("invalid syntax.  Maybe you meant '!=' instead of '<>'?");
      if (t.k === "op" && CMP.includes(t.v)) { p++; ops.push(t.v); }
      else if (isKw("in")) { p++; ops.push("in"); }
      else if (isKw("not") && isKw("in", 1)) { p += 2; ops.push("not in"); }
      else if (isKw("is")) { if (!strict) simple(); p++; if (isKw("not")) p++; ops.push("is"); }
      else break;
      items.push(bor());
    }
    return ops.length ? { k: "cmp", ops, items } : items[0];
  };
  const inv = (): N => {
    if (isKw("not")) { p++; return { k: "not", a: inv() }; }
    return comp();
  };
  const bools = (op: "and" | "or", next: () => N) => (): N => {
    const items = [next()];
    while (isKw(op)) { p++; items.push(next()); }
    return items.length > 1 ? { k: op, items } : items[0];
  };
  const disj = bools("or", bools("and", inv));
  const expr = (): N => {
    const a = disj();
    return isKw("if") ? cond() : a;
  };

  elem = 0;
  let node = expr();
  if (isOp(",")) {
    const items = [node];
    while (eat(",")) {
      if (look().k === "end") break;
      elem = p;
      items.push(expr());
    }
    node = { k: "seq", t: "tuple", items };
  }
  if (look().k !== "end") junction("top", node);
  return node;
};

const unsupported = (op: string, a: V, b: V): never =>
  raise(`TypeError: unsupported operand type(s) for ${op === "**" ? "** or pow()" : op}: '${a.t}' and '${b.t}'`);
const fmod = (x: number, y: number) => {
  let m = x % y;
  if (m) { if ((y < 0) !== (m < 0)) m += y; } else m = y < 0 ? -0 : 0;
  return m;
};
const fdiv = (x: number, y: number) => {
  const m0 = x % y;
  let d = (x - m0) / y;
  if (m0 && (y < 0) !== (m0 < 0)) d -= 1;
  if (!d) return (x / y < 0 || Object.is(x / y, -0)) ? -0 : 0;
  let f = Math.floor(d);
  if (d - f > 0.5) f += 1;
  return f;
};
const power = (x: number, y: number, fl: boolean): V => {
  if (x === 0 && y < 0) raise("ZeroDivisionError: zero to a negative power");
  if (!fl && y >= 0) {
    if (Math.abs(x) > 1 && y > 60) big();
    let r = 1;
    for (let k = 0; k < y && Math.abs(x) > 1; k++) r = (int(r * x) as Num).n;
    if (Math.abs(x) <= 1) r = x === 0 ? (y === 0 ? 1 : 0) : x === 1 ? 1 : y % 2 ? -1 : 1;
    return int(r);
  }
  if (x < 0 && !Number.isInteger(y)) simple();
  const r = Math.pow(x, y);
  if (!Number.isFinite(r) && Number.isFinite(x) && Number.isFinite(y)) raise("OverflowError: (34, 'Result too large')");
  return flt(r);
};
const isSeq = (v: V): v is Extract<V, { t: "str" | "list" | "tuple" }> => v.t === "str" || v.t === "list" || v.t === "tuple";
const repeat = (s: Extract<V, { t: "str" | "list" | "tuple" }>, k: number): V => {
  if (s.t === "str") {
    if (k <= 0 || !s.s) return str("");
    if (s.s.length * k > 5000) big();
    return str(s.s.repeat(k));
  }
  if (k <= 0 || !s.a.length) return { t: s.t, a: [] };
  if (s.a.length * k > 1000) big();
  return { t: s.t, a: Array.from({ length: k }, () => s.a).flat() };
};
const arith = (op: string, a: V, b: V): V => {
  if (isNum(a) && isNum(b)) {
    const x = a.n, y = b.n;
    const fl = a.t === "float" || b.t === "float";
    if ((op === "/" || op === "//" || op === "%") && y === 0) raise("ZeroDivisionError: division by zero");
    switch (op) {
      case "+": return fl ? flt(x + y) : int(x + y);
      case "-": return fl ? flt(x - y) : int(x - y);
      case "*": return fl ? flt(x * y) : int(x * y);
      case "/": return flt(x / y);
      case "//": return fl ? flt(fdiv(x, y)) : int(Math.floor(x / y));
      case "%": return fl ? flt(fmod(x, y)) : int(x - y * Math.floor(x / y));
      case "**": return power(x, y, fl);
      case "@": return unsupported(op, a, b);
      default: {
        if (fl) unsupported(op, a, b);
        if ((op === "<<" || op === ">>") && y < 0) raise("ValueError: negative shift count");
        if (op === "<<") return x ? int(x * Math.pow(2, Math.min(y, 1100))) : int(0);
        if (op === ">>") return y >= 64 ? int(x < 0 ? -1 : 0) : int(Math.floor(x / Math.pow(2, y)));
        if (Math.abs(x) > 2147483647 || Math.abs(y) > 2147483647) big();
        const r = op === "&" ? x & y : op === "|" ? x | y : x ^ y;
        return a.t === "bool" && b.t === "bool" ? bool(!!r) : int(r);
      }
    }
  }
  if (op === "+") {
    if (a.t === "str" && b.t === "str") return str(a.s + b.s);
    if ((a.t === "list" || a.t === "tuple") && b.t === a.t) {
      if (a.a.length + b.a.length > 1000) big();
      return { t: a.t, a: [...a.a, ...b.a] };
    }
    if (isSeq(a)) raise(`TypeError: can only concatenate ${a.t} (not "${b.t}") to ${a.t}`);
  }
  if (op === "*" && (isSeq(a) || isSeq(b))) {
    const s = (isSeq(a) ? a : b) as Extract<V, { t: "str" | "list" | "tuple" }>;
    const k = isSeq(a) ? b : a;
    if (!isInt(k)) raise(`TypeError: can't multiply sequence by non-int of type '${k.t}'`);
    return repeat(s, (k as Num).n);
  }
  if (op === "%" && a.t === "str") {
    if (a.s.includes("%")) simple();
    if (b.t === "list" || (b.t === "tuple" && !b.a.length)) return a;
    raise("TypeError: not all arguments converted during string formatting");
  }
  return unsupported(op, a, b);
};
const unary = (op: string, v: V): V => {
  if (op === "~") {
    if (!isInt(v)) raise(`TypeError: bad operand type for unary ~: '${v.t}'`);
    return int(-(v as Num).n - 1);
  }
  if (!isNum(v)) raise(`TypeError: bad operand type for unary ${op}: '${v.t}'`);
  const n = op === "-" ? -(v as Num).n : (v as Num).n;
  return v.t === "float" ? flt(n) : int(n);
};

const equal = (a: V, b: V): boolean => {
  if (isNum(a) && isNum(b)) return a.n === b.n;
  if (a.t !== b.t) return false;
  if (a.t === "str") return a.s === (b as typeof a).s;
  if (a.t === "NoneType") return true;
  if (a.t === "list" || a.t === "tuple") {
    const c = (b as typeof a).a;
    return a.a.length === c.length && a.a.every((x, i) => equal(x, c[i]));
  }
  if (a.t === "type") return a.s === (b as typeof a).s;
  if (a.t === "builtin_function_or_method" && a.self === undefined && (b as typeof a).self === undefined) return a.s === (b as typeof a).s;
  return simple();
};
const order = <T extends number | string>(op: string, x: T, y: T) => (op === "<" ? x < y : op === ">" ? x > y : op === "<=" ? x <= y : x >= y);
const less = (op: string, a: V, b: V): boolean => {
  if (isNum(a) && isNum(b)) return order(op, a.n, b.n);
  if (a.t === "str" && b.t === "str") return order(op, a.s, b.s);
  if ((a.t === "list" || a.t === "tuple") && b.t === a.t) {
    const x = a.a, y = (b as typeof a).a;
    let i = 0;
    while (i < x.length && i < y.length && equal(x[i], y[i])) i++;
    if (i < x.length && i < y.length) return less(op, x[i], y[i]);
    return order(op, x.length, y.length);
  }
  return raise(`TypeError: '${op}' not supported between instances of '${a.t}' and '${b.t}'`);
};
const contains = (box: V, item: V): boolean => {
  if (box.t === "str") {
    if (item.t !== "str") raise(`TypeError: 'in <string>' requires string as left operand, not ${item.t}`);
    return box.s.includes((item as { s: string }).s);
  }
  if (box.t === "list" || box.t === "tuple") return box.a.some((x) => equal(x, item));
  return raise(`TypeError: argument of type '${box.t}' is not a container or iterable`);
};
const compare = (op: string, a: V, b: V) => (op === "==" ? equal(a, b) : op === "!=" ? !equal(a, b)
  : op === "in" ? contains(b, a) : op === "not in" ? !contains(b, a) : less(op, a, b));
const each = (v: V): V[] => {
  if (v.t === "str") return chars(v.s).map((c) => ({ t: "str", s: c }));
  if (v.t === "list" || v.t === "tuple") return v.a;
  return raise(`TypeError: '${v.t}' object is not iterable`);
};

const index = (box: V, i: V): V => {
  if (isSeq(box)) {
    const arr: Array<V | string> = box.t === "str" ? chars(box.s) : box.a;
    if (isInt(i)) {
      let k = i.n;
      if (k < 0) k += arr.length;
      if (k < 0 || k >= arr.length) raise(`IndexError: ${box.t === "str" ? "string" : box.t} index out of range`);
      const got = arr[k];
      return typeof got === "string" ? str(got) : got;
    }
    if (box.t === "str") raise(`TypeError: string indices must be integers, not '${i.t}'`);
    return raise(`TypeError: ${box.t} indices must be integers or slices, not ${i.t}`);
  }
  if (box.t === "type") {
    if (["str", "int", "float", "bool", "NoneType", "builtin_function_or_method"].includes(box.s)) raise(`TypeError: type '${box.s}' is not subscriptable`);
    simple();
  }
  return raise(`TypeError: '${box.t}' object is not subscriptable`);
};
const slice = (box: V, lo: V | null, hi: V | null, st: V | null): V => {
  if (!isSeq(box)) return index(box, { t: "slice" });
  const pick = (v: V | null): Num | null => {
    if (!v || v.t === "NoneType") return null;
    if (!isInt(v)) raise("TypeError: slice indices must be integers or None or have an __index__ method");
    return v as Num;
  };
  const c = pick(st);
  const step = c ? c.n : 1;
  if (step === 0) raise("ValueError: slice step cannot be zero");
  const a = pick(lo), b = pick(hi);
  const arr: Array<V | string> = box.t === "str" ? chars(box.s) : box.a;
  const len = arr.length;
  const fix = (v: Num | null, def: number) => {
    if (!v) return def;
    let k = v.n;
    if (k < 0) { k += len; if (k < 0) k = step < 0 ? -1 : 0; } else if (k >= len) k = step < 0 ? len - 1 : len;
    return k;
  };
  const from = fix(a, step < 0 ? len - 1 : 0);
  const to = fix(b, step < 0 ? -1 : len);
  const out: Array<V | string> = [];
  for (let k = from; step > 0 ? k < to : k > to; k += step) out.push(arr[k]);
  return box.t === "str" ? str(out.join("")) : { t: box.t, a: out as V[] };
};

const attr = (v: V, id: string): V => {
  if (v.t === "str" && METHODS.has(id)) return { t: "builtin_function_or_method", s: id, self: v.s };
  const dir = DIRS[v.t];
  if (id.startsWith("_") || !dir || dir.includes(id)) simple();
  const near = suggest(id, dir);
  return raise(`AttributeError: '${v.t}' object has no attribute '${id}'${near ? `. Did you mean: '${near}'?` : ""}`);
};

const WS = new RegExp(`^${SPACE}+|${SPACE}+$`, "g");
const ascii = (s: string) => { if (/[\u0080-￿]/.test(s)) simple(); return s; };
const cased = (s: string) => /[A-Za-z]/.test(s);
const method = (name: string, s: string, args: V[]): V => {
  if (args.length) simple();
  switch (name) {
    case "upper": return str(s.toUpperCase());
    case "lower": return str(s.toLowerCase());
    case "casefold": return str(ascii(s).toLowerCase());
    case "swapcase": return str(Array.from(ascii(s), (c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase())).join(""));
    case "capitalize": ascii(s); return str(s.slice(0, 1).toUpperCase() + s.slice(1).toLowerCase());
    case "title": {
      let prev = false;
      return str(Array.from(ascii(s), (c) => { const r = prev ? c.toLowerCase() : c.toUpperCase(); prev = cased(c); return r; }).join(""));
    }
    case "strip": return str(s.replace(WS, ""));
    case "lstrip": return str(s.replace(new RegExp(`^${SPACE}+`), ""));
    case "rstrip": return str(s.replace(new RegExp(`${SPACE}+$`), ""));
    case "split": return { t: "list", a: s.split(new RegExp(`${SPACE}+`)).filter(Boolean).map((w) => ({ t: "str", s: w })) };
    case "isupper": ascii(s); return bool(cased(s) && !/[a-z]/.test(s));
    case "islower": ascii(s); return bool(cased(s) && !/[A-Z]/.test(s));
    case "isalpha": return bool(/^[A-Za-z]+$/.test(ascii(s)));
    case "isdigit": case "isdecimal": case "isnumeric": return bool(/^[0-9]+$/.test(ascii(s)));
    case "isalnum": return bool(/^[A-Za-z0-9]+$/.test(ascii(s)));
    case "isspace": return bool(new RegExp(`^${SPACE}+$`).test(s));
    case "isascii": return bool(!/[\u0080-￿]/.test(s));
    default: {
      let prev = false, ok = false;
      for (const c of ascii(s)) {
        if (/[A-Z]/.test(c)) { if (prev) return bool(false); prev = true; ok = true; }
        else if (/[a-z]/.test(c)) { if (!prev) return bool(false); prev = true; ok = true; }
        else prev = false;
      }
      return bool(ok);
    }
  }
};

const toInt = (s: string): V => {
  if (!/^\s*[+-]?\d+(?:_\d+)*\s*$/.test(s)) raise(`ValueError: invalid literal for int() with base 10: ${quote(s)}`);
  return int(Number(s.trim().replace(/_/g, "")));
};
const toFloat = (s: string): V => {
  const m = /^\s*([+-]?)(?:(inf(?:inity)?|nan)|((?:\d(?:_?\d)*(?:\.(?:\d(?:_?\d)*)?)?|\.\d(?:_?\d)*)(?:[eE][+-]?\d(?:_?\d)*)?))\s*$/i.exec(s);
  if (!m) raise(`ValueError: could not convert string to float: ${quote(s)}`);
  const [, sign, word, digits] = m as RegExpExecArray;
  if (word) return flt(word.toLowerCase() === "nan" ? NaN : sign === "-" ? -Infinity : Infinity);
  return flt(Number(sign + digits.replace(/_/g, "")));
};
const sum = (pool: V[]): V => {
  let acc: V = int(0);
  let k = 0;
  for (; k < pool.length && isInt(pool[k]); k++) acc = int((acc as Num).n + (pool[k] as Num).n);
  if (k < pool.length) {
    acc = arith("+", acc, pool[k++]);
    if (acc.t === "float") {
      let f = acc.n, c = 0, done = true;
      for (; k < pool.length; k++) {
        const v = pool[k];
        if (v.t === "float") {
          const t = f + v.n;
          c += Math.abs(f) >= Math.abs(v.n) ? (f - t) + v.n : (v.n - t) + f;
          f = t;
        } else if (isInt(v)) f += v.n;
        else { done = false; break; }
      }
      if (c && Number.isFinite(c)) f += c;
      acc = flt(f);
      if (done) return acc;
    }
    for (; k < pool.length; k++) acc = arith("+", acc, pool[k]);
  }
  return acc;
};
const sorted = (pool: V[]): V => {
  const kinds = new Set(pool.map((v) => (isNum(v) ? "num" : v.t)));
  if (kinds.size > 1 || (pool.length > 1 && !["num", "str", "list", "tuple"].includes([...kinds][0]))) simple();
  const out = pool.slice();
  for (let i = 1; i < out.length; i++) {
    const v = out[i];
    let j = i;
    while (j > 0 && less("<", v, out[j - 1])) { out[j] = out[j - 1]; j--; }
    out[j] = v;
  }
  return { t: "list", a: out };
};
const one = (name: string, args: V[]) => {
  if (args.length !== 1) raise(`TypeError: ${name}() takes exactly one argument (${args.length} given)`);
  return args[0];
};
const atMost = (name: string, args: V[]) => {
  if (args.length > 1) raise(`TypeError: ${name} expected at most 1 argument, got ${args.length}`);
};
const call = (f: V, args: V[], out: string[]): V => {
  if (f.t === "builtin_function_or_method") {
    if (f.self !== undefined) return method(f.s, f.self, args);
    switch (f.s) {
      case "print": out.push(args.map(show).join(" ")); return NONE;
      case "len": {
        const x = one("len", args);
        if (x.t === "str") return int(chars(x.s).length);
        if (x.t === "list" || x.t === "tuple") return int(x.a.length);
        return raise(`TypeError: object of type '${x.t}' has no len()`);
      }
      case "abs": {
        const x = one("abs", args);
        if (!isNum(x)) raise(`TypeError: bad operand type for abs(): '${x.t}'`);
        return x.t === "float" ? flt(Math.abs((x as Num).n)) : int(Math.abs((x as Num).n));
      }
      case "repr": return str(repr(one("repr", args)));
      case "max": case "min": {
        if (!args.length) raise(`TypeError: ${f.s} expected at least 1 argument, got 0`);
        const pool = args.length === 1 ? each(args[0]) : args;
        if (!pool.length) raise(`ValueError: ${f.s}() iterable argument is empty`);
        let best = pool[0];
        for (const v of pool.slice(1)) if (less(f.s === "max" ? ">" : "<", v, best)) best = v;
        return best;
      }
      case "sorted":
        if (args.length !== 1) raise(`TypeError: sorted expected 1 argument, got ${args.length}`);
        return sorted(each(args[0]));
      case "sum":
        if (!args.length) raise("TypeError: sum() takes at least 1 positional argument (0 given)");
        if (args.length > 1) simple();
        return sum(each(args[0]));
      default: return simple();
    }
  }
  if (f.t === "type") {
    const x = args[0];
    switch (f.s) {
      case "str": if (args.length > 1) simple(); return str(x ? show(x) : "");
      case "int": {
        if (args.length > 1) simple();
        if (!x) return int(0);
        if (x.t === "float") {
          if (Number.isNaN(x.n)) raise("ValueError: cannot convert float NaN to integer");
          if (!Number.isFinite(x.n)) raise("OverflowError: cannot convert float infinity to integer");
          return int(Math.trunc(x.n));
        }
        if (isInt(x)) return int(x.n);
        if (x.t === "str") return toInt(x.s);
        return raise(`TypeError: int() argument must be a string, a bytes-like object or a real number, not '${x.t}'`);
      }
      case "float":
        atMost("float", args);
        if (!x) return flt(0);
        if (isNum(x)) return flt(x.n);
        if (x.t === "str") return toFloat(x.s);
        return raise(`TypeError: float() argument must be a string or a real number, not '${x.t}'`);
      case "bool": atMost("bool", args); return bool(!!x && truthy(x));
      case "list": atMost("list", args); return { t: "list", a: x ? each(x).slice() : [] };
      case "tuple": atMost("tuple", args); return { t: "tuple", a: x ? each(x).slice() : [] };
      case "type":
        if (args.length !== 1) raise("TypeError: type() takes 1 or 3 arguments");
        return { t: "type", s: x.t };
      default: return simple();
    }
  }
  return raise(`TypeError: '${f.t}' object is not callable`);
};

const lookup = (id: string, env: Map<string, V>): V => {
  const v = env.get(id);
  if (v) return v;
  if (id === "__name__") return str("__main__");
  if (["__doc__", "__package__", "__spec__", "__cached__"].includes(id)) return NONE;
  if (BUILTINS.includes(id) || GLOBALS.includes(id)) {
    if (FUNCS.has(id)) return { t: "builtin_function_or_method", s: id };
    if (CLASSES.has(id)) return { t: "type", s: id };
    return simple();
  }
  const near = suggest(id, [...GLOBALS, ...env.keys(), ...BUILTINS]);
  let msg = `NameError: name '${id}' is not defined`;
  if (near) msg += `. Did you mean: '${near}'?`;
  if (MODULES.has(id)) msg += near ? ` Or did you forget to import '${id}'?` : `. Did you forget to import '${id}'?`;
  return raise(msg);
};

const ev = (n: N, env: Map<string, V>, out: string[]): V => {
  const go = (m: N) => ev(m, env, out);
  const maybe = (m: N | null) => (m ? go(m) : null);
  switch (n.k) {
    case "lit": return n.v;
    case "opaque": return simple();
    case "big": return big();
    case "name": return lookup(n.id, env);
    case "seq": return { t: n.t, a: n.items.map(go) };
    case "un": return unary(n.op, go(n.a));
    case "bin": { const a = go(n.a); return arith(n.op, a, go(n.b)); }
    case "cmp": {
      let left = go(n.items[0]);
      for (let i = 0; i < n.ops.length; i++) {
        const right = go(n.items[i + 1]);
        if (!compare(n.ops[i], left, right)) return bool(false);
        left = right;
      }
      return bool(true);
    }
    case "not": return bool(!truthy(go(n.a)));
    case "and": case "or": {
      let v = go(n.items[0]);
      for (const m of n.items.slice(1)) {
        if (truthy(v) === (n.k === "or")) return v;
        v = go(m);
      }
      return v;
    }
    case "attr": return attr(go(n.a), n.id);
    case "call": { const f = go(n.f); return call(f, n.args.map(go), out); }
    case "sub": {
      const box = go(n.a);
      if (n.i.k === "slice") { const lo = maybe(n.i.lo), hi = maybe(n.i.hi); return slice(box, lo, hi, maybe(n.i.st)); }
      return index(box, go(n.i));
    }
    default: maybe(n.lo); maybe(n.hi); maybe(n.st); return { t: "slice" };
  }
};

const envs = new Map<string, Map<string, V>>();
const envOf = (task: Task) => {
  const key = `${task.name}=${task.value}`;
  let env = envs.get(key);
  if (!env) {
    const { toks, open } = lex(task.value);
    env = new Map([[task.name, ev(parse(toks, open), new Map(), [])]]);
    envs.set(key, env);
  }
  return env;
};

const KWLIST = ("False None True and as assert async await break class continue def del elif else except finally for "
  + "from global if import in is lambda nonlocal not or pass raise return try while with yield").split(" ");
const ratio = (a: string, b: string) => {
  let m = 0;
  const walk = (alo: number, ahi: number, blo: number, bhi: number) => {
    let bi = alo, bj = blo, size = 0;
    let lens = new Map<number, number>();
    for (let i = alo; i < ahi; i++) {
      const next = new Map<number, number>();
      for (let j = blo; j < bhi; j++) {
        if (a[i] !== b[j]) continue;
        const k = (lens.get(j - 1) ?? 0) + 1;
        next.set(j, k);
        if (k > size) { bi = i - k + 1; bj = j - k + 1; size = k; }
      }
      lens = next;
    }
    if (!size) return;
    m += size;
    walk(alo, bi, blo, bj);
    walk(bi + size, ahi, bj + size, bhi);
  };
  walk(0, a.length, 0, b.length);
  return (2 * m) / (a.length + b.length);
};
const close = (word: string) => KWLIST.map((k) => [ratio(k, word), k] as [number, string])
  .filter(([r]) => r >= 0.5).sort((x, y) => y[0] - x[0] || (y[1] > x[1] ? 1 : -1)).slice(0, 3).map(([, k]) => k);
const compiles = (line: string) => {
  try { const { toks, open } = lex(line); parse(toks, open, true); return true; } catch (e) {
    if (!(e instanceof Stop)) throw e;
    return / was never closed$/.test(e.message);
  }
};
const typo = (line: string, msg: string) => {
  if (msg !== "SyntaxError: invalid syntax" && !msg.includes("Perhaps you forgot a comma")) return msg;
  let toks: Tok[];
  try { toks = lex(line).toks; } catch { return msg; }
  const s = Array.from(line);
  let left = 10;
  for (const t of toks) {
    if (t.k !== "name" || KWLIST.includes(t.v)) continue;
    if (--left < 0) break;
    const first = suggest(t.v, KWLIST);
    const picks = [...(first ? [first] : []), ...close(t.v)].slice(0, 3);
    for (const k of picks) {
      if (k === t.v) continue;
      if (compiles([...s.slice(0, t.at), k, ...s.slice(t.to)].join(""))) return `SyntaxError: invalid syntax. Did you mean '${k}'?`;
    }
  }
  return msg;
};

export const run = (task: Task, input: string): Run => {
  const out: string[] = [];
  try {
    const env = envOf(task);
    const line = `print(${task.left}${input}${task.right})`;
    let tree: N;
    try {
      const { toks, open } = lex(line);
      tree = parse(toks, open);
    } catch (e) {
      if (e instanceof Stop && !e.note) throw new Stop(typo(line, e.message));
      throw e;
    }
    ev(tree, env, out);
    return { out: out.join("\n"), err: null, note: false };
  } catch (e) {
    if (e instanceof Stop) return { out: out.join("\n"), err: e.message, note: e.note };
    if (e instanceof RangeError) return { out: out.join("\n"), err: BIG, note: true };
    throw e;
  }
};
