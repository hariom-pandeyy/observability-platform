"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendForgotPasswordEmail = exports.sendVerificationEmail = exports.sendRecoveryEmail = exports.sendDownAlertEmail = void 0;
const sendDownAlertEmail = async (to, monitorUrl) => {
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
            accept: "application/json",
            "api-key": process.env.BREVO_API_KEY,
            "content-type": "application/json",
        },
        body: JSON.stringify({
            sender: {
                name: "Observability Platform",
                email: process.env.EMAIL_USER,
            },
            to: [{ email: to }],
            subject: "🚨 Monitor Down Alert",
            htmlContent: `
          <h2>Website Down Alert</h2>
          <p><b>URL:</b> ${monitorUrl}</p>
          <p><b>Status:</b> DOWN</p>
          <p><b>Time:</b> ${new Date().toLocaleString()}</p>
        `,
        }),
    });
    const data = await response.json();
    if (!response.ok) {
        throw new Error(JSON.stringify(data));
    }
};
exports.sendDownAlertEmail = sendDownAlertEmail;
const sendRecoveryEmail = async (to, monitorUrl) => {
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
            accept: "application/json",
            "api-key": process.env.BREVO_API_KEY,
            "content-type": "application/json",
        },
        body: JSON.stringify({
            sender: {
                name: "Observability Platform",
                email: process.env.EMAIL_USER,
            },
            to: [{ email: to }],
            subject: "✅ Monitor Recovered",
            htmlContent: `
          <h2>Website Recovered</h2>
          <p><b>URL:</b> ${monitorUrl}</p>
          <p><b>Status:</b> UP</p>
          <p>The monitor is responding normally again.</p>
          <p><b>Time:</b> ${new Date().toLocaleString()}</p>
        `,
        }),
    });
    const data = await response.json();
    if (!response.ok) {
        throw new Error(JSON.stringify(data));
    }
};
exports.sendRecoveryEmail = sendRecoveryEmail;
const sendVerificationEmail = async (to, token) => {
    console.log("SENDING VERIFICATION EMAIL TO:", to);
    const verifyUrl = `${process.env.BACKEND_URL}/api/auth/verify-email?token=${token}`;
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
            "accept": "application/json",
            "api-key": process.env.BREVO_API_KEY,
            "content-type": "application/json",
        },
        body: JSON.stringify({
            sender: {
                name: "Observability Platform",
                email: process.env.EMAIL_USER,
            },
            to: [
                {
                    email: to,
                },
            ],
            subject: "Verify your email",
            htmlContent: `
          <h2>Email Verification</h2>
          <p>Click the link below to verify your account:</p>
          <a href="${verifyUrl}">Verify Email</a>
        `,
        }),
    });
    const data = await response.json();
    console.log("BREVO API RESULT:", data);
    if (!response.ok) {
        throw new Error(JSON.stringify(data));
    }
};
exports.sendVerificationEmail = sendVerificationEmail;
const sendForgotPasswordEmail = async (to, token) => {
    const resetUrl = `${process.env.FRONTEND_URL}/reset-password?token=${token}`;
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
            accept: "application/json",
            "api-key": process.env.BREVO_API_KEY,
            "content-type": "application/json",
        },
        body: JSON.stringify({
            sender: {
                name: "Observability Platform",
                email: process.env.EMAIL_USER,
            },
            to: [{ email: to }],
            subject: "Reset your password",
            htmlContent: `
          <h2>Password Reset</h2>
          <p>Click below to reset your password:</p>
          <a href="${resetUrl}">Reset Password</a>
          <p>This link will expire in 1 hour.</p>
        `,
        }),
    });
    const data = await response.json();
    if (!response.ok) {
        throw new Error(JSON.stringify(data));
    }
};
exports.sendForgotPasswordEmail = sendForgotPasswordEmail;
//# sourceMappingURL=email.js.map