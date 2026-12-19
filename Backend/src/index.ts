import http from "http";
import { initSocket } from "./socket";
import incidentRoutes from "./routes/incidents";
import express from "express";
import cors from "cors";
import { authMiddleware } from "./Middleware/Middleware";
import { pool } from "./db/db";
import authRoutes from "./routes/authRoutes";
import monitorRoutes from "./routes/monitors";
import aiRoutes from "./routes/ai";
import { initAiTables } from "./db/initAiTables";
import dotenv from "dotenv";
dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/monitors", monitorRoutes);
app.use("/api/incidents", incidentRoutes);
app.use("/api/ai", aiRoutes);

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


const PORT = Number(process.env.PORT) || 5000;

initAiTables().catch((err) => {
  console.error("Failed to initialize AI tables:", err);
});

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
