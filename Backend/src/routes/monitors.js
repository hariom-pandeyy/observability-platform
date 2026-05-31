"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const db_1 = require("../db/db");
const Middleware_1 = require("../Middleware/Middleware");
const router = express_1.default.Router();
router.get("/public/status", async (_req, res) => {
    try {
        const result = await db_1.pool.query(`SELECT
    m.id,
    m.url,
    m.interval_seconds,
    CASE
      WHEN EXISTS (
        SELECT 1
        FROM incidents i
        WHERE i.monitor_id = m.id
        AND i.status = 'OPEN'
      )
      THEN 'DOWN'
      ELSE 'UP'
    END AS status
  FROM monitors m
  ORDER BY m.id DESC`);
        res.json(result.rows);
    }
    catch (err) {
        console.error(err);
        res.status(500).json({
            error: "server error",
        });
    }
});
/**
 * CREATE MONITOR
 */
router.post("/", Middleware_1.authMiddleware, async (req, res) => {
    try {
        const userId = req.userId;
        const { url, interval } = req.body;
        if (!url) {
            return res.status(400).json({
                error: "url required",
            });
        }
        const result = await db_1.pool.query(`INSERT INTO monitors
        (user_id, url, interval_seconds)
        VALUES ($1, $2, $3)
        RETURNING *`, [
            userId,
            url,
            interval || 60,
        ]);
        res.json({
            success: true,
            monitor: result.rows[0],
        });
    }
    catch (err) {
        console.error(err);
        res.status(500).json({
            error: "server error",
        });
    }
});
/**
 * GET ALL MONITORS
 */
router.get("/", Middleware_1.authMiddleware, async (req, res) => {
    try {
        const userId = req.userId;
        const result = await db_1.pool.query(`SELECT * FROM monitors
         WHERE user_id = $1
         ORDER BY created_at DESC`, [userId]);
        res.json(result.rows);
    }
    catch (err) {
        console.error(err);
        res.status(500).json({
            error: "server error",
        });
    }
});
router.get("/:id/logs", Middleware_1.authMiddleware, async (req, res) => {
    try {
        const monitorId = req.params.id;
        const result = await db_1.pool.query(`SELECT * FROM monitor_logs
         WHERE monitor_id = $1
         ORDER BY checked_at DESC`, [monitorId]);
        res.json(result.rows);
    }
    catch (err) {
        console.error(err);
        res.status(500).json({
            error: "server error",
        });
    }
});
router.get("/:id/stats", Middleware_1.authMiddleware, async (req, res) => {
    try {
        const monitorId = req.params.id;
        // get all logs
        const result = await db_1.pool.query(`SELECT * FROM monitor_logs
         WHERE monitor_id = $1`, [monitorId]);
        const logs = result.rows;
        const totalChecks = logs.length;
        const upChecks = logs.filter((log) => log.status === "UP").length;
        const downChecks = totalChecks - upChecks;
        const uptime = totalChecks > 0
            ? ((upChecks / totalChecks) * 100)
                .toFixed(2)
            : "0";
        const responseTimes = logs
            .filter((log) => log.response_time)
            .map((log) => log.response_time);
        const avgResponse = responseTimes.length > 0
            ? Math.floor(responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length)
            : 0;
        res.json({
            totalChecks,
            upChecks,
            downChecks,
            uptime: `${uptime}%`,
            avgResponse: `${avgResponse}ms`,
        });
    }
    catch (err) {
        console.error(err);
        res.status(500).json({
            error: "server error",
        });
    }
});
router.get("/:id/status", Middleware_1.authMiddleware, async (req, res) => {
    try {
        const monitorId = req.params.id;
        const result = await db_1.pool.query(`SELECT status
         FROM monitor_logs
         WHERE monitor_id = $1
         ORDER BY checked_at DESC
         LIMIT 1`, [monitorId]);
        if (result.rows.length === 0) {
            return res.json({
                status: "UNKNOWN",
            });
        }
        res.json(result.rows[0]);
    }
    catch (err) {
        console.error(err);
        res.status(500).json({
            error: "server error",
        });
    }
});
router.get("/:id/analytics", Middleware_1.authMiddleware, async (req, res) => {
    try {
        const monitorId = req.params.id;
        const result = await db_1.pool.query(`SELECT * FROM monitor_logs
         WHERE monitor_id = $1`, [monitorId]);
        const logs = result.rows;
        const totalChecks = logs.length;
        const upChecks = logs.filter((log) => log.status === "UP").length;
        const downChecks = totalChecks - upChecks;
        const uptime = totalChecks > 0
            ? ((upChecks / totalChecks) * 100).toFixed(2)
            : "0.00";
        const responseTimes = logs
            .filter((log) => log.response_time !== null)
            .map((log) => log.response_time);
        const avgResponse = responseTimes.length > 0
            ? Math.floor(responseTimes.reduce((a, b) => a + b, 0) /
                responseTimes.length)
            : 0;
        res.json({
            totalChecks,
            upChecks,
            downChecks,
            uptime: `${uptime}%`,
            avgResponse: `${avgResponse}ms`,
        });
    }
    catch (err) {
        console.error(err);
        res.status(500).json({
            error: "server error",
        });
    }
});
router.delete("/:id", Middleware_1.authMiddleware, async (req, res) => {
    try {
        const monitorId = req.params.id;
        await db_1.pool.query(`DELETE FROM monitor_logs WHERE monitor_id = $1`, [monitorId]);
        await db_1.pool.query(`DELETE FROM incidents WHERE monitor_id = $1`, [monitorId]);
        await db_1.pool.query(`DELETE FROM monitors WHERE id = $1`, [monitorId]);
        res.json({
            success: true,
            message: "Monitor deleted successfully",
        });
    }
    catch (err) {
        console.error(err);
        res.status(500).json({
            error: "server error",
        });
    }
});
router.put("/:id", Middleware_1.authMiddleware, async (req, res) => {
    try {
        const monitorId = req.params.id;
        const { url, interval } = req.body;
        const result = await db_1.pool.query(`UPDATE monitors
         SET url = $1,
             interval_seconds = $2
         WHERE id = $3
         RETURNING *`, [url, interval, monitorId]);
        res.json({
            success: true,
            monitor: result.rows[0],
        });
    }
    catch (err) {
        console.error(err);
        res.status(500).json({
            error: "server error",
        });
    }
});
exports.default = router;
//# sourceMappingURL=monitors.js.map