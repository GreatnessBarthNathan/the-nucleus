import type { Response } from "express";
import type { AuthRequest } from "../middleware/auth";
import { Category } from "../models/Category";
import { Assignment } from "../models/Assignment";
import mongoose from "mongoose";
import { routeParam } from "../utils/routeParam";

export async function listCategories(_req: AuthRequest, res: Response): Promise<void> {
  res.json(await Category.find().sort({ name: 1 }).lean());
}

export async function createCategory(req: AuthRequest, res: Response): Promise<void> {
  const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
  if (!name) {
    res.status(400).json({ message: "Category name is required." });
    return;
  }
  res.status(201).json(await Category.create({ name }));
}

export async function updateCategory(req: AuthRequest, res: Response): Promise<void> {
  const id = routeParam(req, "id");
  const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
  if (!mongoose.isValidObjectId(id)) {
    res.status(404).json({ message: "Category not found." });
    return;
  }
  if (!name || name.length > 80) {
    res.status(400).json({ message: "Category name must be between 1 and 80 characters." });
    return;
  }
  const category = await Category.findById(id);
  if (!category) {
    res.status(404).json({ message: "Category not found." });
    return;
  }
  const duplicate = await Category.exists({ name, _id: { $ne: id } });
  if (duplicate) {
    res.status(409).json({ message: "A category with this name already exists." });
    return;
  }
  category.name = name;
  await category.save();
  res.json(category);
}

export async function deleteCategory(req: AuthRequest, res: Response): Promise<void> {
  const id = routeParam(req, "id");
  if (!mongoose.isValidObjectId(id)) {
    res.status(404).json({ message: "Category not found." });
    return;
  }
  if (await Assignment.exists({ category: id })) {
    res.status(409).json({ message: "This category is used by an assignment and cannot be removed." });
    return;
  }
  const category = await Category.findByIdAndDelete(id);
  if (!category) {
    res.status(404).json({ message: "Category not found." });
    return;
  }
  res.status(204).end();
}
