import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

interface AuthRequest extends Request {
  userId?: number;
}

export const authMiddleware = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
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

const decoded = jwt.verify(
  token.trim(),
  process.env.JWT_SECRET as string
) as any;

console.log(decoded);

    req.userId = decoded.id;

    next();
  } catch (error) {
    console.log("JWT ERROR:", error); // DEBUG
    return res.status(401).json({ message: "Unauthorized" });
  }
  console.log("AUTH HEADER:", req.headers.authorization);

  
};

