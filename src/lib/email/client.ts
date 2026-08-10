import { Resend } from "resend";

export type SendEmailInput = {
  to: string;
  subject: string;
  html: string;
  text: string;
};

let cachedClient: Resend | null = null;

function client(): Resend | null {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return null;
  if (!cachedClient) cachedClient = new Resend(apiKey);
  return cachedClient;
}

function fromAddress(): string {
  return (
    process.env.RESEND_FROM ??
    "mypoke.trade <noreply@resend.dev>"
  );
}

/**
 * Send a transactional email via Resend. Never throws to the caller; returns
 * true on success and false on any failure (the caller decides whether to
 * surface it). For the password reset request flow, a send failure must not
 * change the HTTP response (no email enumeration).
 */
export async function sendEmail(input: SendEmailInput): Promise<boolean> {
  const resend = client();
  if (!resend) {
    console.warn("[email] RESEND_API_KEY not set; skipping send");
    return false;
  }
  try {
    const result = await resend.emails.send({
      from: fromAddress(),
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
    });
    if (result.error) {
      // Resend returns { data, error } without throwing — surface the reason.
      // Common local gotcha: with from=@resend.dev you may only send to the
      // Resend account owner's email until a custom domain is verified.
      console.error("[email] Resend rejected send", {
        to: input.to,
        from: fromAddress(),
        error: result.error,
      });
      return false;
    }
    return true;
  } catch (err) {
    console.error("[email] send failed", err);
    return false;
  }
}
