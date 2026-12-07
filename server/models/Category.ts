import { Schema, model } from "mongoose";

const categorySchema = new Schema(
  { name: { type: String, required: true, unique: true, trim: true, maxlength: 80 } },
  { timestamps: true },
);

export const Category = model("Category", categorySchema);
