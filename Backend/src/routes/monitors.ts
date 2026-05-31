
import express, { Request, Response } from "express";
import { pool } from "../db/db";
import { authMiddleware } from "../Middleware/Middleware";
 import { sendDownAlertEmail } from "../../utils/email";

const router = express.Router();
router.get("/public/status", async (_req, res) => {
  try {
    const result = await pool.query(
       `SELECT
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
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: "server error",
    });
  }
});

interface AuthRequest extends Request {
  userId?: number;
}

/**
 * CREATE MONITOR
 */
router.post(
  "/",
  authMiddleware,
  async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.userId;

      const { url, interval } = req.body;

      if (!url) {
        return res.status(400).json({
          error: "url required",
        });
      }

      const result = await pool.query(
        `INSERT INTO monitors
        (user_id, url, interval_seconds)
        VALUES ($1, $2, $3)
        RETURNING *`,
        [
          userId,
          url,
          interval || 60,
        ]
      );

      res.json({
        success: true,
        monitor: result.rows[0],
      });

    } catch (err) {
      console.error(err);

      res.status(500).json({
        error: "server error",
      });
    }
  }
);

/**
 * GET ALL MONITORS
 */
router.get(
  "/",
  authMiddleware,
  async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.userId;

      const result = await pool.query(
        `SELECT * FROM monitors
         WHERE user_id = $1
         ORDER BY created_at DESC`,
        [userId]
      );

      res.json(result.rows);

    } catch (err) {
      console.error(err);

      res.status(500).json({
        error: "server error",
      });
    }
  }
);
router.get(
  "/:id/logs",
  authMiddleware,
  async (req: AuthRequest, res: Response) => {
    try {

      const monitorId = req.params.id;

      const result = await pool.query(
        `SELECT * FROM monitor_logs
         WHERE monitor_id = $1
         ORDER BY checked_at DESC`,
        [monitorId]
      );

      res.json(result.rows);

    } catch (err) {

      console.error(err);

      res.status(500).json({
        error: "server error",
      });

    }
  }
);
router.get(
  "/:id/stats",
  authMiddleware,
  async (req: AuthRequest, res: Response) => {
    try {

      const monitorId = req.params.id;

      // get all logs
      const result = await pool.query(
        `SELECT * FROM monitor_logs
         WHERE monitor_id = $1`,
        [monitorId]
      );

      const logs = result.rows;

      const totalChecks = logs.length;

      const upChecks = logs.filter(
        (log) => log.status === "UP"
      ).length;

      const downChecks =
        totalChecks - upChecks;

      const uptime =
        totalChecks > 0
          ? ((upChecks / totalChecks) * 100)
              .toFixed(2)
          : "0";

      const responseTimes = logs
        .filter((log) => log.response_time)
        .map((log) => log.response_time);

      const avgResponse =
        responseTimes.length > 0
          ? Math.floor(
              responseTimes.reduce(
                (a, b) => a + b,
                0
              ) / responseTimes.length
            )
          : 0;

      res.json({
        totalChecks,
        upChecks,
        downChecks,
        uptime: `${uptime}%`,
        avgResponse: `${avgResponse}ms`,
      });

    } catch (err) {

      console.error(err);

      res.status(500).json({
        error: "server error",
      });

    }
  }
);
router.get(
  "/:id/status",
  authMiddleware,
  async (req: AuthRequest, res: Response) => {
    try {
      const monitorId = req.params.id;

      const result = await pool.query(
        `SELECT status
         FROM monitor_logs
         WHERE monitor_id = $1
         ORDER BY checked_at DESC
         LIMIT 1`,
        [monitorId]
      );

      if (result.rows.length === 0) {
        return res.json({
          status: "UNKNOWN",
        });
      }

      res.json(result.rows[0]);

    } catch (err) {
      console.error(err);

      res.status(500).json({
        error: "server error",
      });
    }
  }
);
router.get(
  "/:id/analytics",
  authMiddleware,
  async (req: AuthRequest, res: Response) => {
    try {
      const monitorId = req.params.id;

      const result = await pool.query(
        `SELECT * FROM monitor_logs
         WHERE monitor_id = $1`,
        [monitorId]
      );

      const logs = result.rows;

      const totalChecks = logs.length;

      const upChecks = logs.filter(
        (log) => log.status === "UP"
      ).length;

      const downChecks = totalChecks - upChecks;

      const uptime =
        totalChecks > 0
          ? ((upChecks / totalChecks) * 100).toFixed(2)
          : "0.00";

      const responseTimes = logs
        .filter((log) => log.response_time !== null)
        .map((log) => log.response_time);

      const avgResponse =
        responseTimes.length > 0
          ? Math.floor(
              responseTimes.reduce((a, b) => a + b, 0) /
                responseTimes.length
            )
          : 0;

      res.json({
        totalChecks,
        upChecks,
        downChecks,
        uptime: `${uptime}%`,
        avgResponse: `${avgResponse}ms`,
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({
        error: "server error",
      });
    }
  }
);
router.delete(
  "/:id",
  authMiddleware,
  async (req: AuthRequest, res: Response) => {
    try {
      const monitorId = req.params.id;

      await pool.query(
        `DELETE FROM monitor_logs WHERE monitor_id = $1`,
        [monitorId]
      );

      await pool.query(
        `DELETE FROM incidents WHERE monitor_id = $1`,
        [monitorId]
      );

      await pool.query(
        `DELETE FROM monitors WHERE id = $1`,
        [monitorId]
      );

      res.json({
        success: true,
        message: "Monitor deleted successfully",
      });

    } catch (err) {
      console.error(err);
      res.status(500).json({
        error: "server error",
      });
    }
  }
);
router.put(
  "/:id",
  authMiddleware,
  async (req: AuthRequest, res: Response) => {
    try {
      const monitorId = req.params.id;
      const { url, interval } = req.body;

      const result = await pool.query(
        `UPDATE monitors
         SET url = $1,
             interval_seconds = $2
         WHERE id = $3
         RETURNING *`,
        [url, interval, monitorId]
      );

      res.json({
        success: true,
        monitor: result.rows[0],
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({
        error: "server error",
      });
    }
  }
);



export default router;