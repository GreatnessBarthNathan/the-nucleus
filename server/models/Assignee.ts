import { Schema, model } from "mongoose";

export const positions = ["Bishop", "The 12", "The 7", "The 24 males", "The 23 Females", "The 40 males", "The 40 females"] as const;

const assigneeSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    position: { type: String, enum: positions, required: true },
    tokenHash: { type: String, required: true, unique: true },
    tokenEncrypted: { type: String },
  },
  { timestamps: true },
);

export const Assignee = model("Assignee", assigneeSchema);
