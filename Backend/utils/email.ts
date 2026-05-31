import nodemailer from "nodemailer";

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