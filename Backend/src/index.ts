import http from "http";
import { initSocket } from "./socket";
import incidentRoutes from "./routes/incidents";
import express from "express";
import cors from "cors";
import { authMiddleware } from "./Middleware/Middleware";
import { pool } from "./db/db";
import authRoutes from "./routes/authRoutes";
import monitorRoutes from "./routes/monitors";
import dotenv from "dotenv";
dotenv.config();

const app = express();
app.use(express.json());

app.use(cors());
app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/monitors", monitorRoutes);
app.use("/api/incidents", incidentRoutes);

app.get("/", (req, res) => {
    res.send("Server running 🚀");
});

app.get("/", async (req, res) => {
  const result = await pool.query("SELECT NOW()");

  res.json({
    message: "Database connected successfully",
    time: result.rows[0],
  });
});
app.get(
  "/api/protected",
  authMiddleware,
  async (req, res) => {
    res.json({
      message: "Protected route accessed successfully",
    });
  }
);

const server = http.createServer(app);
initSocket(server);


server.listen(5000, () => {
  console.log("Server running on port 5000");
});
