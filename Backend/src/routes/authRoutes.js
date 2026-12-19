"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const bcrypt_1 = __importDefault(require("bcrypt"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const db_1 = require("../db/db");
const crypto_1 = __importDefault(require("crypto"));
const email_1 = require("../../utils/email");
const email_2 = require("../../utils/email");
const Middleware_1 = require("../Middleware/Middleware");
const router = express_1.default.Router();
router.post("/register", async (req, res) => {
    try {
        console.log(req.body);
        const { email, password } = req.body;
        console.log("REGISTER EMAIL:", email);
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            return res.status(400).json({
                message: "Invalid email format",
            });
        }
        // check if user already exists
        const existingUser = await db_1.pool.query("SELECT * FROM users WHERE email = $1", [email]);
        if (existingUser.rows.length > 0 && existingUser.rows[0].is_verified) {
            return res.status(400).json({
                message: "User already exists",
            });
        }
        // hash password
        const hashedPassword = await bcrypt_1.default.hash(password, 10);
        const verificationToken = crypto_1.default.randomBytes(32).toString("hex");
        const hasBrevoConfig = Boolean(process.env.BREVO_API_KEY?.trim() && process.env.EMAIL_USER?.trim());
        let userId;
        const isExistingUnverified = existingUser.rows.length > 0;
        if (isExistingUnverified) {
            const updatedUser = await db_1.pool.query(`UPDATE users
         SET password = $1,
             is_verified = $2,
             verification_token = $3
         WHERE id = $4
         RETURNING id, email`, [
                hashedPassword,
                !hasBrevoConfig,
                hasBrevoConfig ? verificationToken : null,
                existingUser.rows[0].id,
            ]);
            userId = updatedUser.rows[0].id;
        }
        else {
            const newUser = await db_1.pool.query(`INSERT INTO users
         (email, password, is_verified, verification_token)
         VALUES ($1, $2, $3, $4)
         RETURNING id, email`, [
                email,
                hashedPassword,
                !hasBrevoConfig,
                hasBrevoConfig ? verificationToken : null,
            ]);
            userId = newUser.rows[0].id;
        }
        if (!hasBrevoConfig) {
            return res.status(201).json({
                message: "Account created successfully! You can now log in.",
            });
        }
        try {
            await (0, email_1.sendVerificationEmail)(email, verificationToken);
        }
        catch (emailErr) {
            console.error("Verification email failed:", emailErr);
            if (!isExistingUnverified) {
                await db_1.pool.query("DELETE FROM users WHERE id = $1", [userId]);
            }
            const reason = emailErr instanceof Error ? emailErr.message : "Email delivery failed";
            return res.status(502).json({
                message: `Failed to send verification email: ${reason}`,
            });
        }
        return res.status(201).json({
            message: "Verification email sent. Please verify your email before logging in",
        });
    }
    catch (error) {
        console.log(error);
        res.status(500).json({
            message: "Server error",
        });
    }
});
router.post("/login", async (req, res) => {
    try {
        const { email, password } = req.body;
        // check user exists
        const user = await db_1.pool.query("SELECT * FROM users WHERE email = $1", [email]);
        if (user.rows.length === 0) {
            return res.status(400).json({
                message: "Invalid credentials",
            });
        }
        if (!user.rows[0].is_verified) {
            return res.status(403).json({
                message: "Please verify your email first",
            });
        }
        // compare password
        const isMatch = await bcrypt_1.default.compare(password, user.rows[0].password);
        if (!isMatch) {
            return res.status(400).json({
                message: "Invalid credentials",
            });
        }
        // generate token
        const token = jsonwebtoken_1.default.sign({ id: user.rows[0].id }, process.env.JWT_SECRET);
        res.json({
            message: "Login successful",
            token,
            user: {
                id: user.rows[0].id,
                email: user.rows[0].email,
            },
        });
    }
    catch (error) {
        console.log(error);
        res.status(500).json({
            message: "Server error",
        });
    }
});
router.get("/verify-email", async (req, res) => {
    try {
        const token = req.query.token;
        if (!token) {
            return res.status(400).json({
                message: "Verification token missing",
            });
        }
        const result = await db_1.pool.query(`UPDATE users
       SET is_verified = true,
           verification_token = NULL
       WHERE verification_token = $1
       RETURNING id, email`, [token]);
        if (result.rows.length === 0) {
            return res.status(400).json({
                message: "Invalid or expired verification token",
            });
        }
        return res.send(`
  <h1>Email verified successfully ✅</h1>
  <p>You can now login to your account.</p>
  <a href="${process.env.FRONTEND_URL}">
    Go to Login
  </a>
`);
    }
    catch (err) {
        console.error(err);
        res.status(500).json({
            message: "Server error",
        });
    }
});
router.post("/forgot-password", async (req, res) => {
    try {
        const { email } = req.body;
        const user = await db_1.pool.query("SELECT * FROM users WHERE email = $1", [email]);
        if (user.rows.length === 0) {
            return res.json({
                message: "If the email exists, a reset link has been sent",
            });
        }
        const token = crypto_1.default.randomBytes(32).toString("hex");
        const expires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
        await db_1.pool.query(`UPDATE users
       SET reset_password_token = $1,
           reset_password_expires = $2
       WHERE email = $3`, [token, expires, email]);
        await (0, email_2.sendForgotPasswordEmail)(email, token);
        res.json({
            message: "Password reset link sent",
        });
    }
    catch (error) {
        console.log(error);
        res.status(500).json({
            message: "Server error",
        });
    }
});
router.post("/reset-password", async (req, res) => {
    try {
        const { token, password } = req.body;
        const user = await db_1.pool.query(`SELECT * FROM users
       WHERE reset_password_token = $1
       AND reset_password_expires > NOW()`, [token]);
        if (user.rows.length === 0) {
            return res.status(400).json({
                message: "Invalid or expired reset token",
            });
        }
        const hashedPassword = await bcrypt_1.default.hash(password, 10);
        await db_1.pool.query(`UPDATE users
       SET password = $1,
           reset_password_token = NULL,
           reset_password_expires = NULL
       WHERE id = $2`, [hashedPassword, user.rows[0].id]);
        res.json({
            message: "Password reset successfully",
        });
    }
    catch (error) {
        console.log(error);
        res.status(500).json({
            message: "Server error",
        });
    }
});
router.get("/me", Middleware_1.authMiddleware, async (req, res) => {
    try {
        const userId = req.userId;
        const userResult = await db_1.pool.query("SELECT id, email, created_at FROM users WHERE id = $1", [userId]);
        const monitorResult = await db_1.pool.query(`
      SELECT 
        COUNT(*) AS total_monitors
      FROM monitors
      WHERE user_id = $1
      `, [userId]);
        const incidentResult = await db_1.pool.query(`
      SELECT COUNT(*) AS total_incidents
      FROM incidents i
      JOIN monitors m ON i.monitor_id = m.id
      WHERE m.user_id = $1
      `, [userId]);
        res.json({
            user: userResult.rows[0],
            stats: {
                totalMonitors: Number(monitorResult.rows[0].total_monitors),
                totalIncidents: Number(incidentResult.rows[0].total_incidents),
            },
        });
    }
    catch (error) {
        console.error("Profile error:", error);
        res.status(500).json({ message: "Server error" });
    }
});
exports.default = router;
//# sourceMappingURL=authRoutes.js.map