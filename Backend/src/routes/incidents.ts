import express, { Request, Response } from "express";
import { pool } from "../db/db";
import { authMiddleware } from "../Middleware/Middleware";

const router = express.Router();

interface AuthRequest extends Request {
  userId?: number;
}

router.get(
  "/",
  authMiddleware,
  async (req: AuthRequest, res: Response) => {
    try {
      const result = await pool.query(
        `SELECT incidents.*, monitors.url
         FROM incidents
         JOIN monitors ON incidents.monitor_id = monitors.id
         WHERE monitors.user_id = $1
         ORDER BY incidents.started_at DESC`,
        [req.userId]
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

export default router;