import express from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { pool } from "../db/db";
import crypto from "crypto";
import { sendVerificationEmail } from "../../utils/email";

import { sendForgotPasswordEmail } from "../../utils/email";

const router = express.Router();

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
    const existingUser = await pool.query(
      "SELECT * FROM users WHERE email = $1",
      [email]
    );

    if (existingUser.rows.length > 0) {
      return res.status(400).json({
        message: "User already exists",
      });
    }

    // hash password
    const hashedPassword = await bcrypt.hash(password, 10);
    const verificationToken =
  crypto.randomBytes(32).toString("hex");

    // insert user
    const newUser = await pool.query(
  `INSERT INTO users
   (email, password, is_verified, verification_token)
   VALUES ($1, $2, $3, $4)
   RETURNING id, email`,
  [
    email,
    hashedPassword,
    false,
    verificationToken,
  ]
);

await sendVerificationEmail(
  email,
  verificationToken
);

    
   return res.status(201).json({
    message: " verification email sent. Please verify your email before logging in",
   });

  } catch (error) {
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
    const user = await pool.query(
      "SELECT * FROM users WHERE email = $1",
      [email]
    );

    if (user.rows.length === 0) {
      return res.status(400).json({
        message: "Invalid credentials",
      });
    }
    if(!user.rows[0].is_verified){
      return res.status(403).json({
        message:"Please verify your email first",
      });
    }

    // compare password
    const isMatch = await bcrypt.compare(
      password,
      user.rows[0].password
    );

    if (!isMatch) {
      return res.status(400).json({
        message: "Invalid credentials",
      });
    }

    // generate token
    const token = jwt.sign(
      { id: user.rows[0].id },
     process.env.JWT_SECRET as string
    );

    res.json({
      message: "Login successful",
      token,
      user: {
        id: user.rows[0].id,
        email: user.rows[0].email,
      },
    });

  } catch (error) {
    console.log(error);

    res.status(500).json({
      message: "Server error",
    });
  }
});


router.get("/verify-email", async (req, res) => {
  try {
    const token = req.query.token as string;

    if (!token) {
      return res.status(400).json({
        message: "Verification token missing",
      });
    }

    const result = await pool.query(
      `UPDATE users
       SET is_verified = true,
           verification_token = NULL
       WHERE verification_token = $1
       RETURNING id, email`,
      [token]
    );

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
  } catch (err) {
    console.error(err);
    res.status(500).json({
      message: "Server error",
    });
  }
});
router.post("/forgot-password", async (req, res) => {
  try {
    const { email } = req.body;

    const user = await pool.query(
      "SELECT * FROM users WHERE email = $1",
      [email]
    );

    if (user.rows.length === 0) {
      return res.json({
        message: "If the email exists, a reset link has been sent",
      });
    }

    const token = crypto.randomBytes(32).toString("hex");
    const expires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await pool.query(
      `UPDATE users
       SET reset_password_token = $1,
           reset_password_expires = $2
       WHERE email = $3`,
      [token, expires, email]
    );

    await sendForgotPasswordEmail(email, token);

    res.json({
      message: "Password reset link sent",
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      message: "Server error",
    });
  }
});

router.post("/reset-password", async (req, res) => {
  try {
    const { token, password } = req.body;

    const user = await pool.query(
      `SELECT * FROM users
       WHERE reset_password_token = $1
       AND reset_password_expires > NOW()`,
      [token]
    );

    if (user.rows.length === 0) {
      return res.status(400).json({
        message: "Invalid or expired reset token",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    await pool.query(
      `UPDATE users
       SET password = $1,
           reset_password_token = NULL,
           reset_password_expires = NULL
       WHERE id = $2`,
      [hashedPassword, user.rows[0].id]
    );

    res.json({
      message: "Password reset successfully",
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      message: "Server error",
    });
  }
});

export default router;
