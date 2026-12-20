// Supabase Edge Function: notify-admin-scout
// Triggered by a Supabase Database Webhook on INSERT to public.scout_applications (or public.profiles where role = 'scout_pending')
// Environment variables required:
//   RESEND_API_KEY  -> Your Resend API key (https://resend.com)
//   ADMIN_EMAIL     -> snehithgowda688@gmail.com (defaults to snehithgowda688@gmail.com)

import { serve } from "https://deno.land/std@0.177.0/http/server.ts";

const ADMIN_EMAIL = Deno.env.get("ADMIN_EMAIL") || "snehithgowda688@gmail.com";
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  try {
    const payload = await req.json();
    const record = payload?.record || payload;

    const fullName = record?.scout_name || record?.full_name || "Unknown Applicant";
    const email = record?.email || "Not provided";
    const district = record?.district || "N/A";
    const taluk = record?.taluk || "N/A";
    const org = record?.organization_name || "N/A";
    const officialId = record?.official_scout_id || "N/A";
    const timestamp = record?.applied_at || record?.created_at || new Date().toISOString();

    if (!RESEND_API_KEY) {
      console.error("RESEND_API_KEY is not configured.");
      return new Response(JSON.stringify({ error: "RESEND_API_KEY not configured" }), {
        status: 500,
        headers: { "Content-Type": "application/json" }
      });
    }

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: "RuralAthlete <onboarding@resend.dev>",
        to: [ADMIN_EMAIL],
        subject: `New Scout Registration Pending Approval: ${fullName}`,
        html: `
          <h2>New Scout Registration</h2>
          <p>A new Scout has registered and is awaiting Admin approval:</p>
          <ul>
            <li><strong>Full Name:</strong> ${fullName}</li>
            <li><strong>Email:</strong> ${email}</li>
            <li><strong>District / Taluk:</strong> ${district} / ${taluk}</li>
            <li><strong>Organization / Club:</strong> ${org}</li>
            <li><strong>Official Scout ID:</strong> ${officialId}</li>
            <li><strong>Timestamp:</strong> ${timestamp}</li>
          </ul>
          <p>Log in to the RuralAthlete Admin Dashboard to Approve or Reject this application.</p>
        `
      })
    });

    const data = await res.json();
    return new Response(JSON.stringify({ sent: res.ok, data }), {
      status: res.ok ? 200 : 502,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 400,
      headers: { "Content-Type": "application/json" }
    });
  }
});
