import "server-only";

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export async function sendReset(to: string, url: string): Promise<void> {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
    signal: AbortSignal.timeout(10_000),
    body: JSON.stringify({
      from: process.env.EMAIL_FROM,
      to: [to],
      subject: "Reset your Thresh password",
      text: `Someone asked to reset the password for this email address.\n\nChoose a new one here:\n${url}\n\nThe link works for one hour. If it was not you, ignore this email and nothing changes.`,
      html: `<p>Someone asked to reset the password for this email address.</p><p><a href="${escape(url)}">Choose a new password</a></p><p>The link works for one hour. If it was not you, ignore this email and nothing changes.</p>`,
    }),
  });
  // The visitor is never told, because that would reveal whether the address has an account.
  if (!res.ok) console.error("password reset email failed with status", res.status);
}
