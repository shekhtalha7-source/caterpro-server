
import { Resend } from "resend";
import AppError from "../errors/AppError.js";
import { env } from "./env.js";

// Lazily created Resend client
let resendClient: Resend | null = null;

export const getResend = (): Resend => {
  if (!env.RESEND_API_KEY.trim()) {
    throw new AppError(
      503,
      "Email service is not configured. Add RESEND_API_KEY to your .env file"
    );
  }

  if (!resendClient) {
    resendClient = new Resend(env.RESEND_API_KEY.trim());
  }

  return resendClient;
};

export const getResendFromEmail = (): string => {
  const fromEmail = env.RESEND_FROM_EMAIL.trim();

  if (!fromEmail) {
    throw new AppError(
      503,
      "Email service is not configured. Add RESEND_FROM_EMAIL to your .env file"
    );
  }

  return fromEmail;
};

export const assertEmailConfigured = (): void => {
  if (!env.RESEND_API_KEY.trim() || !env.RESEND_FROM_EMAIL.trim()) {
    throw new AppError(
      503,
      "Email service is not configured. Add RESEND_API_KEY and RESEND_FROM_EMAIL to your .env file"
    );
  }
};
