"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendRecoveryEmail = exports.sendDownAlertEmail = void 0;
const nodemailer_1 = __importDefault(require("nodemailer"));
const sendDownAlertEmail = async (to, monitorUrl) => {
    const transporter = nodemailer_1.default.createTransport({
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
exports.sendDownAlertEmail = sendDownAlertEmail;
const sendRecoveryEmail = async (to, monitorUrl) => {
    const transporter = nodemailer_1.default.createTransport({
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
exports.sendRecoveryEmail = sendRecoveryEmail;
//# sourceMappingURL=email.js.map