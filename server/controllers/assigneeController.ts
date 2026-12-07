import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import type { Response } from "express";
import type { AuthRequest } from "../middleware/auth";
import { Assignee, positions } from "../models/Assignee";
import { Assignment } from "../models/Assignment";
import { config } from "../config";
import { routeParam } from "../utils/routeParam";
import { decryptPublicToken, encryptPublicToken, hashPublicToken } from "../utils/publicLinkToken";

export async function listAssignees(_req: AuthRequest, res: Response): Promise<void> {
  const assignees = await Assignee.find().sort({ name: 1 });
  const assignments = await Assignment.find().select("participants").lean();
  const counts = new Map<string, number>();
  assignments.forEach((assignment) => assignment.participants.forEach(({ assignee }) => {
    const id = String(assignee);
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }));
  const results = await Promise.all(assignees.map(async (assignee) => {
    let token = assignee.tokenEncrypted ? decryptPublicToken(assignee.tokenEncrypted) : "";
    if (!token) {
      token = randomBytes(32).toString("base64url");
      assignee.tokenHash = hashPublicToken(token);
      assignee.tokenEncrypted = encryptPublicToken(token);
      await assignee.save();
    }
    return {
      _id: assignee.id,
      name: assignee.name,
      position: assignee.position,
      createdAt: assignee.createdAt,
      updatedAt: assignee.updatedAt,
      assignmentCount: counts.get(assignee.id) ?? 0,
      publicUrl: `${config.publicAppUrl.replace(/\/$/, "")}/public/${token}`,
    };
  }));
  res.json(results);
}

export async function createAssignee(req: AuthRequest, res: Response): Promise<void> {
  const { name, position } = req.body;
  if (typeof name !== "string" || !name.trim() || !positions.includes(position)) {
    res.status(400).json({ message: "Provide a name and a valid ministry position." });
    return;
  }
  const token = randomBytes(32).toString("base64url");
  const assignee = await Assignee.create({
    name: name.trim(),
    position,
    tokenHash: hashPublicToken(token),
    tokenEncrypted: encryptPublicToken(token),
  });
  res.status(201).json({
    assignee: { id: assignee.id, name: assignee.name, position: assignee.position },
    publicUrl: `${config.publicAppUrl.replace(/\/$/, "")}/public/${token}`,
  });
}

export async function updateAssignee(req: AuthRequest, res: Response): Promise<void> {
  const id = routeParam(req, "id");
  const { name, position } = req.body;
  if (!mongoose.isValidObjectId(id)) {
    res.status(404).json({ message: "Assignee not found." });
    return;
  }
  if (typeof name !== "string" || !name.trim() || name.trim().length > 120 ||
      !positions.includes(position)) {
    res.status(400).json({ message: "Provide a name and a valid ministry position." });
    return;
  }
  const assignee = await Assignee.findByIdAndUpdate(
    id,
    { $set: { name: name.trim(), position } },
    { new: true, runValidators: true },
  ).select("name position");
  if (!assignee) {
    res.status(404).json({ message: "Assignee not found." });
    return;
  }
  res.json({ _id: assignee.id, name: assignee.name, position: assignee.position });
}

export async function deleteAssignee(req: AuthRequest, res: Response): Promise<void> {
  const id = routeParam(req, "id");
  if (!mongoose.isValidObjectId(id)) {
    res.status(404).json({ message: "Assignee not found." });
    return;
  }
  const assignee = await Assignee.findByIdAndDelete(id);
  if (!assignee) {
    res.status(404).json({ message: "Assignee not found." });
    return;
  }
  await Assignment.updateMany({}, { $pull: { participants: { assignee: assignee._id } } });
  await Assignment.deleteMany({ participants: { $size: 0 } });
  res.status(204).end();
}

export async function getPublicAssignee(req: AuthRequest, res: Response): Promise<void> {
  const assignee = await Assignee.findOne({ tokenHash: hashPublicToken(routeParam(req, "token")) }).select("-tokenHash -tokenEncrypted").lean();
  if (!assignee) {
    res.status(404).json({ message: "This assignee link is invalid. Contact your assigner for a new link." });
    return;
  }
  res.json(assignee);
}
