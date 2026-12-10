import { createClient } from "jsr:@supabase/supabase-js@2";

const RESEND_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const FROM = Deno.env.get("MAIL_FROM") ?? "Pinnacle <noreply@climbpinnacle.org>";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const MARK = "https://fikuimjetudwgxjwenqv.supabase.co/storage/v1/object/public/brand/mark.png";
const SITE = "https://climbpinnacle.org";
const DAYS_VALID = 7;

const ALLOWED = (Deno.env.get("ALLOWED_ORIGINS") ?? "")
  .split(",").map((o) => o.trim()).filter(Boolean);

const cors = (origin: string | null) => {
  const ok = origin && ALLOWED.includes(origin);
  return {
    "Access-Control-Allow-Origin": ok ? origin! : "null",
    "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
    "Content-Type": "application/json",
  };
};

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

const parseDay = (value: string): { y: number; m: number; d: number } | null => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split("-").map(Number);
  const at = new Date(Date.UTC(y, m - 1, d));
  if (at.getUTCFullYear() !== y || at.getUTCMonth() + 1 !== m || at.getUTCDate() !== d) return null;
  return { y, m, d };
};

const ageFrom = (birth: string) => {
  const [y, m, d] = birth.split("-").map(Number);
  const now = new Date();
  let age = now.getUTCFullYear() - y;
  if (now.getUTCMonth() + 1 < m || (now.getUTCMonth() + 1 === m && now.getUTCDate() < d)) age -= 1;
  return age;
};

const MONTHS = ["January", "February", "March", "April", "May", "June",
                "July", "August", "September", "October", "November", "December"];

const inWords = (birth: string) => {
  const [y, m, d] = birth.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};

const newToken = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

const sha256hex = async (s: string) => {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
};

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";

const letter = (name: string, date: string, link: string, base: string, minor: boolean) => `<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml"><head>
<meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Confirm your new date of birth</title></head>
<body style="margin:0; padding:0; background-color:#F2EEE4;">
<div style="display:none; max-height:0; overflow:hidden; opacity:0;">Confirm the change to ${date} on your Pinnacle account.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F2EEE4;">
<tr><td align="center" style="padding:56px 16px 40px 16px;">
<table role="presentation" width="536" cellpadding="0" cellspacing="0" border="0" style="width:536px; max-width:536px;">
  <tr><td align="left" style="padding:0 6px 30px 6px;">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
      <td valign="middle" style="padding-right:11px;">
        <img src="${MARK}" width="30" height="30" alt="Pinnacle" style="display:block; width:30px; height:30px; border:0;" /></td>
      <td valign="middle" style="font-family:${FONT}; font-size:13px; font-weight:700; letter-spacing:0.24em; color:#1A1F1C;">PINNACLE</td>
    </tr></table>
  </td></tr>
  <tr><td style="background-color:#FBF8F1; border:1px solid #CBC0AA; border-radius:3px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr><td height="3" bgcolor="#C0552B" style="height:3px; line-height:3px; font-size:0;">&nbsp;</td></tr></table>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:42px 44px 44px 44px;">
      <p style="margin:0 0 20px 0; font-family:'SFMono-Regular',Consolas,Menlo,monospace; font-size:10px; font-weight:700; letter-spacing:0.2em; text-transform:uppercase; color:#8A8C82;">Date of birth</p>
      <h1 style="margin:0 0 18px 0; font-family:${FONT}; font-size:28px; font-weight:800; letter-spacing:-0.026em; line-height:1.16; color:#141815;">Confirm your new date of birth.</h1>
      <p style="margin:0 0 14px 0; font-family:${FONT}; font-size:15px; line-height:1.68; color:#4A544D;">
        ${name}, someone asked to change the date of birth on your Pinnacle account to:</p>
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 18px 0;"><tr>
        <td style="padding:13px 20px; background-color:#F2EEE4; border:1px solid #E2D9C6; border-radius:3px; font-family:${FONT}; font-size:17px; font-weight:700; color:#141815;">${date}</td>
      </tr></table>
      <p style="margin:0 0 14px 0; font-family:${FONT}; font-size:15px; line-height:1.68; color:#4A544D;">
        Nothing has changed yet. Check the date above and follow the link to apply it. The link works once and expires in ${DAYS_VALID} days.</p>
      ${minor ? `<p style="margin:0 0 14px 0; font-family:${FONT}; font-size:15px; line-height:1.68; color:#4A544D;">
        <strong style="color:#141815;">This date makes the account a minor's.</strong> Because of that, applying it will close the account again until a parent or legal guardian consents. You will be asked for their email address next time you sign in.</p>` : ""}
      <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
        <td align="center" bgcolor="#C0552B" style="background-color:#C0552B; border-radius:3px;">
          <a href="${link}" style="display:inline-block; padding:15px 32px; font-family:${FONT}; font-size:14px; font-weight:700; color:#FFFFFF; text-decoration:none;">Confirm this date</a>
        </td></tr></table>
      <p style="margin:34px 0 0 0; padding-top:24px; border-top:1px solid #E2D9C6; font-family:${FONT}; font-size:13px; line-height:1.66; color:#7A8279;">
        If you did not ask for this, ignore it. Your date of birth stays as it is, and whoever asked cannot change it without this link. If you are getting these and did not request them, write to
        <a href="mailto:support@climbpinnacle.org" style="color:#96401F;">support@climbpinnacle.org</a>. Replies to this address are not read.</p>
      <p style="margin:14px 0 0 0; font-family:${FONT}; font-size:12px; line-height:1.6; color:#9AA096;">
        Pinnacle · <a href="${base}" style="color:#7A8279;">climbpinnacle.org</a></p>
    </td></tr></table>
  </td></tr>
</table></td></tr></table></body></html>`;

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  const head = cors(origin);
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: head });

  if (req.method === "OPTIONS") return new Response("ok", { headers: head });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);

  const auth = req.headers.get("Authorization") ?? "";
  if (!auth.startsWith("Bearer ")) return reply({ error: "Not signed in" }, 401);

  const asUser = createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: auth } } });
  const { data: who, error: whoError } = await asUser.auth.getUser();
  if (whoError || !who.user?.email) return reply({ error: "Not signed in" }, 401);
  const uid = who.user.id;

  const body = await req.json().catch(() => ({}));
  const wanted = String((body as { birthDate?: unknown }).birthDate ?? "").trim();
  const day = parseDay(wanted);
  if (!day) return reply({ error: "Enter a valid date of birth." }, 400);
  const todayUTC = new Date().toISOString().slice(0, 10);
  if (wanted > todayUTC || day.y < 1900) {
    return reply({ error: "Enter a valid date of birth." }, 400);
  }

  const admin = createClient(SUPABASE_URL, SERVICE_KEY);
  const { data: profile } = await admin.from("profiles")
    .select("full_name, birth_date").eq("id", uid).single();
  if (!profile?.birth_date) return reply({ error: "Add your date of birth first." }, 409);
  if (profile.birth_date === wanted) {
    return reply({ error: "That is already the date on your account." }, 409);
  }

  const dayAgo = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { data: recent } = await admin.from("birth_date_requests")
    .select("sent_at").eq("user_id", uid).gte("sent_at", dayAgo);
  if ((recent ?? []).length >= 5) {
    return reply({ error: "Five requests have been sent today. Please try again tomorrow." }, 429);
  }
  if ((recent ?? []).some((r) => Date.now() - new Date(r.sent_at).getTime() < 60 * 1000)) {
    return reply({ error: "Please wait a minute before asking again." }, 429);
  }
  if (!RESEND_KEY) {
    console.error("RESEND_API_KEY is not set, birth date confirmation not sent");
    return reply({ error: "Email is not available right now. Please try again later." }, 503);
  }

  const token = newToken();
  const expires = new Date(Date.now() + DAYS_VALID * 24 * 3600 * 1000).toISOString();

  await admin.from("birth_date_requests").delete().eq("user_id", uid).is("confirmed_at", null);
  const { error: insertError } = await admin.from("birth_date_requests").insert({
    user_id: uid, new_birth_date: wanted, token_hash: await sha256hex(token), expires_at: expires,
  });
  if (insertError) {
    console.error("birth date request insert failed", insertError.message);
    return reply({ error: "The request could not be saved. Please try again." }, 500);
  }

  const base = origin && ALLOWED.includes(origin) ? origin : SITE;
  const name = esc((profile.full_name ?? "").trim().split(/\s+/)[0] || "Hello");
  const link = `${base}/birth-date?token=${encodeURIComponent(token)}`;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: FROM,
      to: [who.user.email],
      subject: "Confirm your new date of birth",
      html: letter(name, esc(inWords(wanted)), link, base, ageFrom(wanted) < 18),
    }),
  });
  if (!res.ok) {
    console.error("resend failed", res.status, await res.text());
    return reply({ error: "The email could not be sent. Please try again." }, 502);
  }
  return reply({ sent: true });
});
