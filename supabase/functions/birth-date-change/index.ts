import { createClient } from "jsr:@supabase/supabase-js@2";
import { SITE, esc, letter as frame, para, pill } from "../_shared/mail.ts";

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

const letter = (name: string, date: string, link: string, minor: boolean) => frame({
  title: "Confirm your new date of birth",
  preview: `Confirm the change to ${date}.`,
  heading: "Confirm your new date of birth",
  body: para(name ? `Hi ${name}, confirm you want to change your date of birth to:` : "Confirm you want to change your date of birth to:")
    + pill(date)
    + (minor ? para("This makes you under 18, so your account will need a parent or guardian's OK again.") : ""),
  button: { label: "Confirm this date", href: link },
  note: `The link expires in ${DAYS_VALID} days. Didn't ask for this? Ignore it and nothing changes.`,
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
  const name = esc((profile.full_name ?? "").trim().split(/\s+/)[0] || "");
  const link = `${base}/birth-date?token=${encodeURIComponent(token)}`;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: FROM,
      to: [who.user.email],
      subject: "Confirm your new date of birth",
      html: letter(name, esc(inWords(wanted)), link, ageFrom(wanted) < 18),
    }),
  });
  if (!res.ok) {
    console.error("resend failed", res.status, await res.text());
    return reply({ error: "The email could not be sent. Please try again." }, 502);
  }
  return reply({ sent: true });
});
