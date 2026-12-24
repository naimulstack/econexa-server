import nodemailer, { type Transporter } from "nodemailer";
import { env } from "../config/env.js";

type OtpMail = {
  email: string;
  otp: string;
  type: "sign-in" | "email-verification" | "forget-password" | "change-email";
};

const TYPE_LABELS: Record<OtpMail["type"], string> = {
  "sign-in": "Sign-in verification",
  "email-verification": "Email verification",
  "forget-password": "Password reset",
  "change-email": "Email change",
};

let transporter: Transporter | null = null;

const getTransporter = (): Transporter | null => {
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
    return null;
  }

  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
  }

  return transporter;
};

/**
 * Send an OTP email via Gmail SMTP.
 *
 * When SMTP_* env vars are not configured (local dev), the OTP is printed
 * to the server console instead so the flow can still be tested end-to-end.
 */
export const sendOtpEmail = async ({ email, otp, type }: OtpMail): Promise<void> => {
  const tx = getTransporter();

  if (!tx) {
    console.log(
      `[OTP] ${TYPE_LABELS[type]} → ${email} | code: ${otp} ` +
        "(SMTP not configured — set SMTP_HOST/SMTP_USER/SMTP_PASS to send real emails)",
    );
    return;
  }

  await tx.sendMail({
    from: `"EcoNexa" <${env.SMTP_USER}>`,
    to: email,
    subject: `${TYPE_LABELS[type]} code: ${otp}`,
    text:
      `Your ${TYPE_LABELS[type]} verification code is: ${otp}\n\n` +
      "This code expires in 5 minutes. If you did not request this, you can safely ignore this email.",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px;">
        <h2 style="color: #16A34A; margin: 0 0 8px;">EcoNexa</h2>
        <p style="color: #374151; margin: 0 0 16px;">Your ${TYPE_LABELS[type]} verification code is:</p>
        <p style="font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #111827; text-align: center; background: #F0FDF4; padding: 16px; border-radius: 8px; margin: 0;">${otp}</p>
        <p style="color: #6B7280; font-size: 13px; margin: 16px 0 0;">This code expires in 5 minutes. If you did not request this, you can safely ignore this email.</p>
      </div>`,
  });
};
