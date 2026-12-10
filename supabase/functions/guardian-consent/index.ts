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

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

const ageFrom = (birth: string) => {
  const [y, m, d] = birth.split("-").map(Number);
  const now = new Date();
  let age = now.getUTCFullYear() - y;
  if (now.getUTCMonth() + 1 < m || (now.getUTCMonth() + 1 === m && now.getUTCDate() < d)) age -= 1;
  return age;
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

const letter = (child: string, link: string, base: string) => `<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml"><head>
<meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Please review your child's Pinnacle account</title></head>
<body style="margin:0; padding:0; background-color:#F2EEE4;">
<div style="display:none; max-height:0; overflow:hidden; opacity:0;">${child} has asked to use Pinnacle. Their account opens once you consent.</div>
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
      <p style="margin:0 0 20px 0; font-family:'SFMono-Regular',Consolas,Menlo,monospace; font-size:10px; font-weight:700; letter-spacing:0.2em; text-transform:uppercase; color:#8A8C82;">Parental consent</p>
      <h1 style="margin:0 0 18px 0; font-family:${FONT}; font-size:28px; font-weight:800; letter-spacing:-0.026em; line-height:1.16; color:#141815;">${child} would like to use Pinnacle.</h1>
      <p style="margin:0 0 14px 0; font-family:${FONT}; font-size:15px; line-height:1.68; color:#4A544D;">
        Pinnacle is an interactive platform for learning how to code. ${child} has created an account and named you as their parent or guardian. Because they are under 18, the account cannot be used until a parent or legal guardian consents.</p>
      <p style="margin:0 0 14px 0; font-family:${FONT}; font-size:15px; line-height:1.68; color:#4A544D;">
        To provide the service, Pinnacle keeps their name, email address, date of birth and learning activity. It does not show advertising, does not use artificial intelligence on personal data, and the account and all of its data can be deleted at any time. Please read the
        <a href="${base}/terms" style="color:#96401F;">Terms of Use</a> and the
        <a href="${base}/privacy" style="color:#96401F;">Privacy Policy</a> before you decide.</p>
      <p style="margin:0 0 32px 0; font-family:${FONT}; font-size:15px; line-height:1.68; color:#4A544D;">
        The link below lets you consent or decline. It works once and expires in ${DAYS_VALID} days.</p>
      <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
        <td align="center" bgcolor="#C0552B" style="background-color:#C0552B; border-radius:3px;">
          <a href="${link}" style="display:inline-block; padding:15px 32px; font-family:${FONT}; font-size:14px; font-weight:700; color:#FFFFFF; text-decoration:none;">Review and respond</a>
        </td></tr></table>
      <p style="margin:34px 0 0 0; padding-top:24px; border-top:1px solid #E2D9C6; font-family:${FONT}; font-size:13px; line-height:1.66; color:#7A8279;">
        If you were not expecting this, you can ignore it: the account stays closed unless consent is given. Replies to this address are not read; to reach a person, write to
        <a href="mailto:support@climbpinnacle.org" style="color:#96401F;">support@climbpinnacle.org</a>.</p>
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
  const guardian = String((body as { guardianEmail?: unknown }).guardianEmail ?? "").trim().toLowerCase();
  if (!EMAIL_RE.test(guardian) || guardian.length > 254) {
    return reply({ error: "Enter a valid email address for your parent or guardian." }, 400);
  }
  if (guardian === who.user.email.toLowerCase()) {
    return reply({ error: "Use your parent's or guardian's own email address, not yours." }, 400);
  }

  const admin = createClient(SUPABASE_URL, SERVICE_KEY);
  const { data: profile } = await admin.from("profiles")
    .select("full_name, birth_date, guardian_status").eq("id", uid).single();
  if (!profile?.birth_date) return reply({ error: "Add your date of birth first." }, 409);
  if (ageFrom(profile.birth_date) >= 18 || profile.guardian_status === "granted") {
    return reply({ error: "This account does not need a parent's consent." }, 409);
  }

  const dayAgo = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { data: recent } = await admin.from("guardian_requests")
    .select("sent_at").eq("user_id", uid).gte("sent_at", dayAgo);
  if ((recent ?? []).length >= 5) {
    return reply({ error: "Five requests have been sent today. Please try again tomorrow." }, 429);
  }
  if ((recent ?? []).some((r) => Date.now() - new Date(r.sent_at).getTime() < 60 * 1000)) {
    return reply({ error: "Please wait a minute before sending another request." }, 429);
  }
  if (!RESEND_KEY) {
    console.error("RESEND_API_KEY is not set, guardian request not sent");
    return reply({ error: "Email is not available right now. Please try again later." }, 503);
  }

  const token = newToken();
  const expires = new Date(Date.now() + DAYS_VALID * 24 * 3600 * 1000).toISOString();

  await admin.from("guardian_requests").delete().eq("user_id", uid).is("responded_at", null);
  const { error: insertError } = await admin.from("guardian_requests").insert({
    user_id: uid, guardian_email: guardian, token_hash: await sha256hex(token), expires_at: expires,
  });
  if (insertError) {
    console.error("guardian request insert failed", insertError.message);
    return reply({ error: "The request could not be saved. Please try again." }, 500);
  }
  await admin.from("profiles").update({ guardian_email: guardian, guardian_status: "pending" }).eq("id", uid);

  const base = origin && ALLOWED.includes(origin) ? origin : SITE;
  const child = esc((profile.full_name ?? "").trim().split(/\s+/)[0] || "Your child");
  const link = `${base}/guardian?token=${encodeURIComponent(token)}`;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: FROM,
      to: [guardian],
      subject: `Please review ${child === "Your child" ? "your child's" : child + "'s"} Pinnacle account`,
      html: letter(child, link, base),
    }),
  });
  if (!res.ok) {
    console.error("resend failed", res.status, await res.text());
    return reply({ error: "The email could not be sent. Please check the address and try again." }, 502);
  }
  return reply({ sent: true });
});
