"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.pool = void 0;
const pg_1 = require("pg");
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
exports.pool = new pg_1.Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DB_SSL === "false"
        ? false
        : {
            rejectUnauthorized: false,
        },
});
exports.pool.on("error", (err) => {
    console.error("PostgreSQL pool idle client error:", err.message);
});
//# sourceMappingURL=db.js.map