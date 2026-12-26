import AppError from "../errors/AppError.js";
import { getResend, getResendFromEmail } from "../config/resend.js";

const escapeHtml = (value: string): string => {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
};

interface SendEmailChangeVerificationParams {
  to: string;
  name: string;
  verificationUrl: string;
  expiresInMinutes: number;
}

export const sendEmailChangeVerificationEmail = async ({
  to,
  name,
  verificationUrl,
  expiresInMinutes,
}: SendEmailChangeVerificationParams): Promise<void> => {
  const resend = getResend();
  const from = getResendFromEmail();

  const safeName = escapeHtml(name);
  const safeUrl = escapeHtml(verificationUrl);

  const subject = "Confirm your new CaterPro email address";
  const text = [
    `Hi ${name},`,
    "",
    "We received a request to change the email address on your CaterPro account.",
    "Please open the link below to confirm your new email address:",
    "",
    verificationUrl,
    "",
    `This link will expire in ${expiresInMinutes} minutes and can only be used once.`,
    "If you did not request this change, you can safely ignore this email. Your current email address will remain unchanged.",
  ].join("\n");

  const html = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2937; max-width: 560px; margin: 0 auto;">
      <h2 style="margin-bottom: 16px;">Confirm your new email address</h2>
      <p>Hi ${safeName},</p>
      <p>We received a request to change the email address on your CaterPro account. Click the button below to confirm your new email address:</p>
      <p style="margin: 24px 0;">
        <a
          href="${safeUrl}"
          style="background-color: #111827; color: #ffffff; text-decoration: none; padding: 12px 20px; border-radius: 6px; display: inline-block; font-weight: 600;"
        >
          Confirm new email
        </a>
      </p>
      <p>If the button does not work, copy and paste this link into your browser:</p>
      <p style="word-break: break-all; color: #2563eb;">${safeUrl}</p>
      <p style="margin-top: 24px; font-size: 14px; color: #4b5563;">
        This link expires in ${expiresInMinutes} minutes and can only be used once. If you did not request this change, you can safely ignore this email and your current email address will stay the same.
      </p>
    </div>
  `.trim();

  const { error } = await resend.emails.send({
    from,
    to,
    subject,
    text,
    html,
  });

  if (error) {
    throw new AppError(
      502,
      "Failed to send verification email. Please try again later."
    );
  }
};
