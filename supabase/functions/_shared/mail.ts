export const SITE = "https://climbpinnacle.org";

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
const PAGE = "#070708";
const CARD = "#111113";
const EDGE = "#26262B";
const WELL = "#17171A";
const RIM = "#2E2E34";
const KEY = "#1F1F23";
const KEY_RIM = "#45454C";
const TEXT = "#F2F1EE";
const SOFT = "#A9A8A3";
const FAINT = "#76756F";
const DIM = "#5E5D58";

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

const keep = (html: string) => `<div class="pn-s"><div class="pn-d">${html}</div></div>`;

const gap = (top: number, bottom: number, html: string) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:${top}px 0 ${bottom}px 0;">${html}</td></tr></table>`;

const box = (style: string, html: string, radius: number, wide = false, rim = RIM, bg = WELL, cls = "") =>
  `<table role="presentation"${wide ? ' width="100%"' : ""} cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${rim}" style="background-color:${rim}; border-radius:${radius + 1}px; padding:1px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td${cls ? ` class="${cls}"` : ""} bgcolor="${bg}" style="background-color:${bg}; border-radius:${radius}px; ${style}">${html}</td></tr></table></td></tr></table>`;

export const link = (href: string, text: string) =>
  `<a href="${href}" style="color:${SOFT}; text-decoration:underline;">${text}</a>`;

export const para = (text: string) =>
  `<p style="margin:0 0 14px 0; font-family:${FONT}; font-size:15px; line-height:24px; color:${SOFT};">${text}</p>`;

export const pill = (text: string) =>
  gap(2, 18, box(`padding:10px 16px; font-family:${FONT}; font-size:15px; line-height:21px; font-weight:600; color:${TEXT};`, text, 10));

const rule = () =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:26px 0 18px 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td height="1" bgcolor="${EDGE}" style="background-color:${EDGE}; height:1px; line-height:1px; font-size:0;">&nbsp;</td></tr></table></td></tr></table>`;

type Letter = {
  title: string;
  preview: string;
  heading: string;
  body: string;
  button?: { label: string; href: string };
  note: string;
};

export const letter = ({ title, preview, heading, body, button, note }: Letter) => `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml"><head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="light dark" />
<meta name="supported-color-schemes" content="light dark" />
<meta name="format-detection" content="telephone=no, date=no, address=no, email=no, url=no" />
<title>${title}</title>
<style>
  :root { color-scheme: light dark; supported-color-schemes: light dark; }
  u + .body .pn-s { background:#000; mix-blend-mode:screen; }
  u + .body .pn-d { background:#000; mix-blend-mode:difference; }
  u + .body a { color:inherit; text-decoration:none; }
  a[x-apple-data-detectors] { color:inherit !important; text-decoration:none !important; font-size:inherit !important; font-family:inherit !important; font-weight:inherit !important; line-height:inherit !important; }
  @media (max-width: 520px) { .pn-card { padding: 28px 22px !important; } }
</style>
</head>
<body class="body" style="margin:0; padding:0; background-color:${PAGE}; background-image:linear-gradient(${PAGE},${PAGE});" bgcolor="${PAGE}">
<div style="display:none; max-height:0; overflow:hidden; opacity:0; color:${PAGE};">${preview}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${PAGE}" style="background-color:${PAGE}; background-image:linear-gradient(${PAGE},${PAGE});">
<tr><td align="center" style="padding:48px 16px 40px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:460px;">
  <tr><td style="padding:0 4px 20px 4px;">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
      <td valign="middle" style="padding-right:10px;"><img src="${SITE}/icon-192.png" width="28" height="28" alt="" style="display:block; width:28px; height:28px; border:0; border-radius:7px;" /></td>
      <td valign="middle" width="96" style="width:96px; font-family:${FONT}; font-size:15px; line-height:20px; font-weight:700; letter-spacing:-0.01em; color:${TEXT};">${keep("Pinnacle")}</td>
    </tr></table>
  </td></tr>
  <tr><td>${keep(`${box("padding:36px 32px;", `
    <h1 style="margin:0 0 14px 0; font-family:${FONT}; font-size:22px; line-height:29px; font-weight:700; letter-spacing:-0.015em; color:${TEXT};">${heading}</h1>
    ${body}
    ${button ? gap(6, 0, box("padding:0;", `<a href="${button.href}" style="display:inline-block; padding:12px 22px; font-family:${FONT}; font-size:14px; line-height:17px; font-weight:600; color:${TEXT}; text-decoration:none;">${button.label}</a>`, 10, false, KEY_RIM, KEY)) : ""}
    ${rule()}
    <p style="margin:0; font-family:${FONT}; font-size:13px; line-height:20px; color:${FAINT};">${note}</p>
  `, 16, true, EDGE, CARD, "pn-card")}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:20px 4px 0 4px; font-family:${FONT}; font-size:12px; line-height:19px; color:${DIM};">
    <a href="${SITE}" style="color:${DIM}; text-decoration:none;">climbpinnacle.org</a>&nbsp;&nbsp;·&nbsp;&nbsp;<a href="mailto:support@climbpinnacle.org" style="color:${DIM}; text-decoration:none;">support@climbpinnacle.org</a>
  </td></tr></table>`)}</td></tr>
</table></td></tr></table></body></html>`;
