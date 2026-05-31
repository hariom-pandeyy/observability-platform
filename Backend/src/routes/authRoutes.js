"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const bcrypt_1 = __importDefault(require("bcrypt"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const db_1 = require("../db/db");
const router = express_1.default.Router();
router.post("/register", async (req, res) => {
    try {
        const { email, password } = req.body;
        // check if user already exists
        const existingUser = await db_1.pool.query("SELECT * FROM users WHERE email = $1", [email]);
        if (existingUser.rows.length > 0) {
            return res.status(400).json({
                message: "User already exists",
            });
        }
        // hash password
        const hashedPassword = await bcrypt_1.default.hash(password, 10);
        // insert user
        const newUser = await db_1.pool.query(`INSERT INTO users (email, password)
       VALUES ($1, $2)
       RETURNING id, email`, [email, hashedPassword]);
        // create token
        const token = jsonwebtoken_1.default.sign({ id: newUser.rows[0].id }, process.env.JWT_SECRET);
        res.json({
            message: "User registered successfully",
            token,
            user: newUser.rows[0],
        });
    }
    catch (error) {
        console.log(error);
        res.status(500).json({
            message: "Server error",
        });
    }
});
exports.default = router;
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
//# sourceMappingURL=authRoutes.js.map