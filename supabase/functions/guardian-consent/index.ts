import { createClient } from "jsr:@supabase/supabase-js@2";
import { SITE, esc, letter as frame, link as anchor, para } from "../_shared/mail.ts";

const RESEND_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const FROM = Deno.env.get("MAIL_FROM") ?? "Pinnacle <noreply@climbpinnacle.org>";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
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

const letter = (child: string, link: string, base: string) => frame({
  title: `${child} wants to join Pinnacle`,
  preview: `${child} needs your OK before their Pinnacle account opens.`,
  heading: `${child} wants to join Pinnacle`,
  body: para(`Pinnacle is a site for learning to code. ${child} is under 18, so their account stays closed until a parent or guardian says yes.`),
  button: { label: "Review and respond", href: link },
  note: `The link works once and expires in ${DAYS_VALID} days. Read the ${anchor(`${base}/terms`, "Terms")} and ${anchor(`${base}/privacy`, "Privacy Policy")} before you decide. Not expecting this? Ignore it and the account stays closed.`,
});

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
      subject: `${child} wants to join Pinnacle`,
      html: letter(child, link, base),
    }),
  });
  if (!res.ok) {
    console.error("resend failed", res.status, await res.text());
    return reply({ error: "The email could not be sent. Please check the address and try again." }, 502);
  }
  return reply({ sent: true });
});
