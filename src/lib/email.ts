import { Resend } from "resend";
import { render } from "@react-email/render";
import React from "react";
import { VerificationCodeEmail } from "@/components/emails/verification-code-email";
import { PasswordResetEmail } from "@/components/emails/password-reset-email";
import { WelcomeUserEmail } from "@/components/emails/welcome-user-email";

// Created lazily so builds succeed without RESEND_API_KEY set
let resendClient: Resend | null = null;
function getResend() {
  if (!resendClient) resendClient = new Resend(process.env.RESEND_API_KEY);
  return resendClient;
}
const fromEmail =
  process.env.RESEND_FROM_EMAIL || "Waste Manager <onboarding@resend.dev>";

if (!process.env.RESEND_API_KEY) {
  console.warn(" RESEND_API_KEY is not set. Emails will not be sent.");
}

export interface SendEmailParams {
  to: string;
  subject: string;
  react: React.ReactElement;
}

export const sendEmail = async (params: SendEmailParams, retries = 3) => {
  const { to, subject, react } = params;

  if (!process.env.RESEND_API_KEY) {
    console.error("RESEND_API_KEY is not configured");
    throw new Error("Email service not configured");
  }

  const html = await render(react);

  for (let attempt = 1; attempt <= retries; attempt++) {
    const { data, error } = await getResend().emails.send({
      from: fromEmail,
      to,
      subject,
      html,
    });

    if (!error) {
      return { success: true, data };
    }

    // Resend rate-limit: statusCode 429 — wait 1 second and retry
    const isRateLimit =
      (error as { statusCode?: number }).statusCode === 429 ||
      error.message?.toLowerCase().includes("rate");

    console.error(
      `[EMAIL] Attempt ${attempt}/${retries} failed for ${to}:`,
      JSON.stringify(error)
    );

    if (isRateLimit && attempt < retries) {
      console.warn(`[EMAIL] Rate limited — waiting 1s before retry ${attempt + 1}`);
      await new Promise((r) => setTimeout(r, 1000));
      continue;
    }

    throw new Error(`Failed to send email: ${error.message || JSON.stringify(error)}`);
  }

  throw new Error("Failed to send email after all retries");
};

/**
 * Sends a verification code email.
 */
export async function sendVerificationCode(props: {
  to: string;
  verificationCode: string;
}) {
  return sendEmail({
    to: props.to,
    subject: "Your Waste Manager Verification Code",
    react: VerificationCodeEmail({
      userEmail: props.to,
      verificationCode: props.verificationCode,
    }),
  });
}

/**
 * Props for the password reset email.
 */
interface PasswordResetEmailProps {
  to: string;
  code: string;
  userName?: string;
}

/**
 * Sends a password reset email with a verification code.
 */
export async function sendPasswordResetEmail(props: PasswordResetEmailProps) {
  return sendEmail({
    to: props.to,
    subject: "Reset Your Waste Manager Password",
    react: PasswordResetEmail(props),
  });
}

/**
 * Sends the welcome email to a user created by an admin, with their
 * temporary (default) password. Does not throw; logs and returns gracefully.
 */
export async function sendWelcomeUserEmail(props: {
  to: string;
  userName: string;
  temporaryPassword: string;
}): Promise<{ success: boolean; skipped?: boolean; error?: string }> {
  if (!process.env.RESEND_API_KEY) {
    console.warn("[EMAIL] RESEND_API_KEY not set; skipping welcome email");
    return { success: false, skipped: true, error: "Email service not configured" };
  }

  try {
    await sendEmail({
      to: props.to,
      subject: "Your Waste Manager account is ready",
      react: WelcomeUserEmail({
        userName: props.userName,
        userEmail: props.to,
        temporaryPassword: props.temporaryPassword,
      }),
    });
    return { success: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Email delivery failed";
    console.error("Failed to send welcome email:", error);
    return { success: false, error: message };
  }
}

export function generateVerificationCode(): string {
  // Generate a 6-digit verification code
  return Math.floor(100000 + Math.random() * 900000).toString();
}
