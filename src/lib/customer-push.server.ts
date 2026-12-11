/** Send a support reply as a phone notification to every device registered for this phone. Never throws. */
export async function pushSupportReply(phone: string, text: string): Promise<void> {
  try {
    const lovable = process.env["LOVABLE_API_KEY"], key = process.env["FIREBASE_MESSAGING_API_KEY"];
    if (!lovable || !key) return;
    const { supabaseAdmin } = await import("@/lib/db.server");
    const { data: rows } = await supabaseAdmin.from("customer_push_tokens").select("token").eq("phone", phone);
    for (const r of rows ?? []) {
      const res = await fetch("https://connector-gateway.lovable.dev/firebase_messaging/v1/projects/_/messages:send", {
        method: "POST",
        headers: { Authorization: `Bearer ${lovable}`, "X-Connection-Api-Key": key, "Content-Type": "application/json" },
        body: JSON.stringify({ message: { token: r.token, notification: { title: "رد من الدعم الفني — أكتس", body: text.slice(0, 180) }, data: { path: "/customer?support=1" }, webpush: { fcm_options: { link: "/customer?support=1" } } } }),
      });
      if (!res.ok) {
        const body = await res.text();
        console.error(`FCM send failed [${res.status}]: ${body}`);
        if (res.status === 404 || (res.status === 400 && body.includes("INVALID_ARGUMENT")) || body.includes("UNREGISTERED")) await supabaseAdmin.from("customer_push_tokens").delete().eq("token", r.token);
      }
    }
  } catch (e) { console.error("push failed", e); }
}
