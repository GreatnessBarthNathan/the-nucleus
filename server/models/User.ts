import { Schema, model } from "mongoose";

export type UserRole = "admin" | "assigner";

const userSchema = new Schema(
  {
    username: { type: String, required: true, unique: true, trim: true, lowercase: true },
    passwordHash: { type: String, required: true },
    recoveryCodeHash: { type: String },
    role: { type: String, enum: ["admin", "assigner"], required: true },
  },
  { timestamps: true },
);

export const User = model("User", userSchema);
