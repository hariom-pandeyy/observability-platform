import nodemailer from "nodemailer";
import { Result } from "pg";
import { Resend} from "resend";
const resend = new Resend(
  process.env.RESEND_API_KEY)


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
  console.log("SENDING VERIFICATION EMAIL TO:",
    to
  );
  const verifyUrl = `${process.env.FRONTEND_URL}/verify-email?token=${token}`;
await resend.emails.send({
  from: "onboarding@resend.dev",
  to,
  subject: "Verify your email",
  html:`
  <h2> Email verification </h2>
  <p> Click the link below to verify your account: 
  </p>
  <a href="${verifyUrl}"> Veify Email </a>
  `,
});
  console.log("RESEND RESULT:", resend)
};