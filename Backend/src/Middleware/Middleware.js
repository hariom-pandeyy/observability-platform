"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authMiddleware = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const authMiddleware = (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        console.log("AUTH HEADER:", authHeader); // DEBUG
        if (!authHeader) {
            return res.status(401).json({ message: "No token provided" });
        }
        const token = authHeader.split(" ")[1];
        console.log("TOKEN:", token); // DEBUG
        if (!token) {
            return res.status(401).json({ message: "Invalid token" });
        }
        console.log("TOKEN RECEIVED:", token);
        console.log("TOKEN RECEIVED:", token);
        const decoded = jsonwebtoken_1.default.verify(token.trim(), process.env.JWT_SECRET);
        console.log(decoded);
        req.userId = decoded.id;
        next();
    }
    catch (error) {
        console.log("JWT ERROR:", error); // DEBUG
        return res.status(401).json({ message: "Unauthorized" });
    }
    console.log("AUTH HEADER:", req.headers.authorization);
};
exports.authMiddleware = authMiddleware;
//# sourceMappingURL=Middleware.js.map