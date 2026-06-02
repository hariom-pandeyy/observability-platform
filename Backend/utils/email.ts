import nodemailer from "nodemailer";
import { Result } from "pg";


export const sendDownAlertEmail = async (
  to: string,
  monitorUrl: string
) => {
  
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });

  await transporter.sendMail({
    from: process.env.EMAIL_USER,
    to,
    subject: "🚨 Monitor Down Alert",
    html: `
      <h2>Website Down Alert</h2>
      <p><b>URL:</b> ${monitorUrl}</p>
      <p><b>Status:</b> DOWN</p>
      <p><b>Time:</b> ${new Date().toLocaleString()}</p>
    `,
  });
};

export const sendRecoveryEmail = async (
  to: string,
  monitorUrl: string
) => {
  
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });

  await transporter.sendMail({
    from: process.env.EMAIL_USER,
    to,
    subject: "Monitor Recovered",
    html: `
      <h2>Website Recovered</h2>
      <p><b>URL:</b> ${monitorUrl}</p>
      <p><b>Status:</b> UP</p>
      <p>The monitor is responding normally again</p>
      <p><b>Time:</b> ${new Date().toLocaleString()}</p>
    `,
  });
};

export const sendVerificationEmail = async (
  to: string,
  token: string
) => {
  console.log("SENDING VERIFICATION EMAIL TO:", to);

  const verifyUrl =
    `${process.env.BACKEND_URL}/api/auth/verify-email?token=${token}`;

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT),
    secure: false,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
try {
  const result = await transporter.sendMail({
    from: process.env.SMTP_USER,
    to,
    subject: "Verify your email",
    html: `
      <h2>Email Verification</h2>
      <a href="${verifyUrl}">Verify Email</a>
    `,
  });

  console.log("BREVO RESULT:", result);
} catch (error) {
  console.log("BREVO ERROR:", error);
}}
