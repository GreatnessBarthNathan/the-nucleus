import type { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { randomInt } from "node:crypto";
import jwt from "jsonwebtoken";
import { config } from "../config";
import { User } from "../models/User";
import type { AuthRequest } from "../middleware/auth";

const recoveryCodeAlphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

function createRecoveryCode(): string {
  const value = Array.from({ length: 12 }, () =>
    recoveryCodeAlphabet[randomInt(recoveryCodeAlphabet.length)],
  ).join("");
  return `TGN-${value.slice(0, 4)}-${value.slice(4, 8)}-${value.slice(8)}`;
}

function normalizeRecoveryCode(value: string): string {
  return value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
}

export async function login(req: Request, res: Response): Promise<void> {
  const username = typeof req.body.username === "string" ? req.body.username.trim().toLowerCase() : "";
  const password = typeof req.body.password === "string" ? req.body.password : "";
  const user = await User.findOne({ username });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    res.status(401).json({ message: "Incorrect username or password." });
    return;
  }
  let recoveryCode: string | undefined;
  if (!user.recoveryCodeHash) {
    const candidate = createRecoveryCode();
    const recoveryCodeHash = await bcrypt.hash(normalizeRecoveryCode(candidate), 12);
    const updatedUser = await User.findOneAndUpdate(
      { _id: user.id, recoveryCodeHash: { $exists: false } },
      { $set: { recoveryCodeHash } },
      { new: true },
    );
    if (updatedUser) recoveryCode = candidate;
  }
  const token = jwt.sign({ id: user.id, role: user.role }, config.jwtSecret, { expiresIn: "12h" });
  res.json({ token, user: { username: user.username, role: user.role }, ...(recoveryCode ? { recoveryCode } : {}) });
}

export async function generateRecoveryCode(req: AuthRequest, res: Response): Promise<void> {
  const user = req.user?.id ? await User.findById(req.user.id) : null;
  if (!user) {
    res.status(401).json({ message: "Sign in to continue." });
    return;
  }
  const recoveryCode = createRecoveryCode();
  user.recoveryCodeHash = await bcrypt.hash(normalizeRecoveryCode(recoveryCode), 12);
  await user.save();
  res.json({ recoveryCode });
}

export async function resetPassword(req: Request, res: Response): Promise<void> {
  const username = typeof req.body.username === "string" ? req.body.username.trim().toLowerCase() : "";
  const recoveryCode = typeof req.body.recoveryCode === "string" ? req.body.recoveryCode : "";
  const newPassword = typeof req.body.newPassword === "string" ? req.body.newPassword : "";
  if (newPassword.length < 8) {
    res.status(400).json({ message: "New password must be at least 8 characters long." });
    return;
  }

  const user = await User.findOne({ username });
  const normalizedCode = normalizeRecoveryCode(recoveryCode);
  if (
    !user?.recoveryCodeHash ||
    !/^TGN[A-Z0-9]{12}$/.test(normalizedCode) ||
    !(await bcrypt.compare(normalizedCode, user.recoveryCodeHash))
  ) {
    res.status(400).json({ message: "Username or recovery code is incorrect." });
    return;
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  const result = await User.updateOne(
    { _id: user.id, recoveryCodeHash: user.recoveryCodeHash },
    { $set: { passwordHash }, $unset: { recoveryCodeHash: "" } },
  );
  if (result.modifiedCount !== 1) {
    res.status(400).json({ message: "This recovery code has already been used. Generate a new code after signing in." });
    return;
  }
  res.status(204).end();
}

export async function changePassword(req: AuthRequest, res: Response): Promise<void> {
  const currentPassword = typeof req.body.currentPassword === "string" ? req.body.currentPassword : "";
  const newPassword = typeof req.body.newPassword === "string" ? req.body.newPassword : "";
  if (newPassword.length < 8) {
    res.status(400).json({ message: "New password must be at least 8 characters long." });
    return;
  }
  const user = req.user?.id ? await User.findById(req.user.id) : null;
  if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
    res.status(400).json({ message: "Current password is incorrect." });
    return;
  }
  user.passwordHash = await bcrypt.hash(newPassword, 12);
  await user.save();
  res.status(204).end();
}
