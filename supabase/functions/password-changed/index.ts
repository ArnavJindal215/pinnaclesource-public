import { createClient } from "jsr:@supabase/supabase-js@2";

const RESEND_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const FROM = Deno.env.get("MAIL_FROM") ?? "Pinnacle <noreply@climbpinnacle.org>";
const MARK = "https://fikuimjetudwgxjwenqv.supabase.co/storage/v1/object/public/brand/mark.png";

const ALLOWED = (Deno.env.get("ALLOWED_ORIGINS") ?? "")
  .split(",").map((o) => o.trim()).filter(Boolean);

const cors = (origin: string | null) => {
  const ok = origin && ALLOWED.includes(origin);
  return {
    "Access-Control-Allow-Origin": ok ? origin! : "null",
    "Access-Control-Allow-Headers": "authorization, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
};

const letter = (email: string, whenUTC: string) => `<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml"><head>
<meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Your password was changed</title></head>
<body style="margin:0; padding:0; background-color:#F2EEE4;">
<div style="display:none; max-height:0; overflow:hidden; opacity:0;">If this was not you, act now.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F2EEE4;">
<tr><td align="center" style="padding:56px 16px 40px 16px;">
<table role="presentation" width="536" cellpadding="0" cellspacing="0" border="0" style="width:536px; max-width:536px;">
  <tr><td align="left" style="padding:0 6px 30px 6px;">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
      <td valign="middle" style="padding-right:11px;">
        <img src="${MARK}" width="30" height="30" alt="Pinnacle" style="display:block; width:30px; height:30px; border:0;" /></td>
      <td valign="middle" style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif; font-size:13px; font-weight:700; letter-spacing:0.24em; color:#1A1F1C;">PINNACLE</td>
    </tr></table>
  </td></tr>
  <tr><td style="background-color:#FBF8F1; border:1px solid #CBC0AA; border-radius:3px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr><td height="3" bgcolor="#C0552B" style="height:3px; line-height:3px; font-size:0;">&nbsp;</td></tr></table>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:42px 44px 44px 44px;">
      <p style="margin:0 0 20px 0; font-family:'SFMono-Regular',Consolas,Menlo,monospace; font-size:10px; font-weight:700; letter-spacing:0.2em; text-transform:uppercase; color:#8A8C82;">Account</p>
      <h1 style="margin:0 0 18px 0; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif; font-size:30px; font-weight:800; letter-spacing:-0.028em; line-height:1.14; color:#141815;">Your password was changed.</h1>
      <p style="margin:0 0 14px 0; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif; font-size:15px; line-height:1.68; color:#4A544D;">
        The password on <strong style="color:#141815; font-weight:600;">${email}</strong> was changed on ${whenUTC}.</p>
      <p style="margin:0 0 32px 0; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif; font-size:15px; line-height:1.68; color:#4A544D;">
        If that was you, there is nothing to do. If it was not, use the link
        below to set a new password straight away. Whoever changed it can
        sign in until you do.</p>
      <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
        <td align="center" bgcolor="#C0552B" style="background-color:#C0552B; border-radius:3px;">
          <a href="https://climbpinnacle.org/auth" style="display:inline-block; padding:15px 32px; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif; font-size:14px; font-weight:700; color:#FFFFFF; text-decoration:none;">Secure my account</a>
        </td></tr></table>
      <p style="margin:34px 0 0 0; padding-top:24px; border-top:1px solid #E2D9C6; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif; font-size:13px; line-height:1.66; color:#7A8279;">
        Replies to this address are not read. If you need a person, write to
        <a href="mailto:support@climbpinnacle.org" style="color:#96401F;">support@climbpinnacle.org</a>.</p>
    </td></tr></table>
  </td></tr>
</table></td></tr></table></body></html>`;

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  const head = cors(origin);

  if (req.method === "OPTIONS") return new Response("ok", { headers: head });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: head });

  const auth = req.headers.get("Authorization") ?? "";
  if (!auth.startsWith("Bearer ")) {
    return new Response(JSON.stringify({ error: "Not signed in" }), { status: 401, headers: head });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: auth } } },
  );
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user?.email) {
    return new Response(JSON.stringify({ error: "Not signed in" }), { status: 401, headers: head });
  }

  if (!RESEND_KEY) {
    console.error("RESEND_API_KEY is not set, notification skipped");
    return new Response(JSON.stringify({ sent: false }), { status: 200, headers: head });
  }

  const when = new Date().toUTCString();
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: FROM,
      to: [data.user.email],
      subject: "Your Pinnacle password was changed",
      html: letter(data.user.email, when),
    }),
  });

  if (!res.ok) console.error("resend failed", res.status, await res.text());
  return new Response(JSON.stringify({ sent: res.ok }), { status: 200, headers: head });
});
