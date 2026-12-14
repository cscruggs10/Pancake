const CREAM = "#F3F0E8";

export function codeEmailHtml(code: string) {
  return `<!doctype html>
<html>
  <body style="margin:0;background:${CREAM};font-family:Nunito,Helvetica,sans-serif;color:#1c1c1c;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CREAM};padding:32px 16px;">
      <tr><td align="center">
        <table role="presentation" width="100%" style="max-width:420px;background:#fffdf8;border-radius:28px;padding:28px 24px;">
          <tr><td style="font-size:28px;font-weight:900;letter-spacing:-0.04em;">Pancake</td></tr>
          <tr><td style="padding-top:12px;font-size:18px;font-weight:700;">Your Pancake code is</td></tr>
          <tr><td style="padding-top:12px;font-size:40px;font-weight:900;letter-spacing:0.18em;">${code}</td></tr>
          <tr><td style="padding-top:12px;color:#5e584f;font-weight:700;">It expires in 10 minutes. If you didn't ask, you can ignore this.</td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
}

export async function sendLoginCode(email: string, code: string) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || "Pancake <login@pancake.test>";
  if (!key) {
    console.info(`[pancake] login code for ${email}: ${code}`);
    return { delivered: false, devCode: process.env.NODE_ENV === "production" ? undefined : code };
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      from,
      to: [email],
      subject: "Your Pancake code",
      html: codeEmailHtml(code),
    }),
  });
  if (!response.ok) console.error("[pancake] resend failed", response.status);
  return { delivered: response.ok };
}
