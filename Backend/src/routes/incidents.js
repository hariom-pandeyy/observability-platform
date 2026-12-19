"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const db_1 = require("../db/db");
const Middleware_1 = require("../Middleware/Middleware");
const router = express_1.default.Router();
router.get("/", Middleware_1.authMiddleware, async (req, res) => {
    try {
        const result = await db_1.pool.query(`SELECT incidents.*, monitors.url
         FROM incidents
         JOIN monitors ON incidents.monitor_id = monitors.id
         WHERE monitors.user_id = $1
         ORDER BY incidents.started_at DESC`, [req.userId]);
        res.json(result.rows);
    }
    catch (err) {
        console.error(err);
        res.status(500).json({
            error: "server error",
        });
    }
});
exports.default = router;
//# sourceMappingURL=incidents.js.map