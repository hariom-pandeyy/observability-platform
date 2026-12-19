"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const http_1 = __importDefault(require("http"));
const socket_1 = require("./socket");
const incidents_1 = __importDefault(require("./routes/incidents"));
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const Middleware_1 = require("./Middleware/Middleware");
const db_1 = require("./db/db");
const authRoutes_1 = __importDefault(require("./routes/authRoutes"));
const monitors_1 = __importDefault(require("./routes/monitors"));
const ai_1 = __importDefault(require("./routes/ai"));
const initAiTables_1 = require("./db/initAiTables");
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const app = (0, express_1.default)();
app.use((0, cors_1.default)());
app.use(express_1.default.json());
app.use("/api/auth", authRoutes_1.default);
app.use("/api/monitors", monitors_1.default);
app.use("/api/incidents", incidents_1.default);
app.use("/api/ai", ai_1.default);
app.get("/", (req, res) => {
    res.send("Server running 🚀");
});
app.get("/", async (req, res) => {
    const result = await db_1.pool.query("SELECT NOW()");
    res.json({
        message: "Database connected successfully",
        time: result.rows[0],
    });
});
app.get("/api/protected", Middleware_1.authMiddleware, async (req, res) => {
    res.json({
        message: "Protected route accessed successfully",
    });
});
const server = http_1.default.createServer(app);
(0, socket_1.initSocket)(server);
const PORT = Number(process.env.PORT) || 5000;
(0, initAiTables_1.initAiTables)().catch((err) => {
    console.error("Failed to initialize AI tables:", err);
});
server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
//# sourceMappingURL=index.js.map