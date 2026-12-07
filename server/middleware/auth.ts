import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { config } from "../config";
import type { UserRole } from "../models/User";

export interface AuthRequest extends Request {
  user?: { id: string; role: UserRole };
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  const token = req.header("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) {
    res.status(401).json({ message: "Sign in to continue." });
    return;
  }
  try {
    req.user = jwt.verify(token, config.jwtSecret) as { id: string; role: UserRole };
    next();
  } catch {
    res.status(401).json({ message: "Your session is invalid or has expired. Please sign in again." });
  }
}

export function requireManager(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.user || !["admin", "assigner"].includes(req.user.role)) {
    res.status(403).json({ message: "You do not have permission to perform this action." });
    return;
  }
  next();
}
