import type { Response } from "express";
import { Types } from "mongoose";
import type { AuthRequest } from "../middleware/auth";
import { Assignment } from "../models/Assignment";
import { Assignee } from "../models/Assignee";
import { Category } from "../models/Category";
import { routeParam } from "../utils/routeParam";
import { decryptPublicToken, hashPublicToken } from "../utils/publicLinkToken";
import { sendPushToSubscriptions } from "../services/pushNotifications";

export async function listAssignments(req: AuthRequest, res: Response): Promise<void> {
  const requestedPage = req.query.page === undefined ? 1 : Number(req.query.page);
  const requestedPageSize = req.query.pageSize === undefined ? 10 : Number(req.query.pageSize);
  const categoryId = req.query.categoryId;
  const assigneeId = req.query.assigneeId;
  if (!Number.isInteger(requestedPage) || requestedPage < 1 ||
      !Number.isInteger(requestedPageSize) || requestedPageSize < 1) {
    res.status(400).json({ message: "Page and page size must be positive integers." });
    return;
  }
  if ((categoryId !== undefined &&
       (typeof categoryId !== "string" || !Types.ObjectId.isValid(categoryId))) ||
      (assigneeId !== undefined &&
       (typeof assigneeId !== "string" || !Types.ObjectId.isValid(assigneeId)))) {
    res.status(400).json({ message: "Choose a valid category and assignee filter." });
    return;
  }
  const pageSize = Math.min(requestedPageSize, 10);
  const filter = {
    ...(categoryId ? { category: categoryId } : {}),
    ...(assigneeId ? { "participants.assignee": assigneeId } : {}),
  };
  const total = await Assignment.countDocuments(filter);
  const items = await Assignment.find(filter)
    .populate("category", "name")
    .populate("participants.assignee", "name position")
    .sort({ createdAt: -1, _id: -1 })
    .skip((requestedPage - 1) * pageSize)
    .limit(pageSize)
    .lean();
  res.json({ items, total, page: requestedPage, pageSize });
}

export async function getAssignmentSummary(_req: AuthRequest, res: Response): Promise<void> {
  const [totalAssignments, reportCounts, categoryIds, recentAssignments] = await Promise.all([
    Assignment.countDocuments(),
    Assignment.aggregate([
      { $unwind: "$participants" },
      {
        $group: {
          _id: null,
          totalReports: { $sum: 1 },
          completedReports: {
            $sum: { $cond: [{ $ifNull: ["$participants.completedAt", false] }, 1, 0] },
          },
        },
      },
    ]),
    Assignment.distinct("category"),
    Assignment.find()
      .populate("category", "name")
      .populate("participants.assignee", "name position")
      .sort({ createdAt: -1, _id: -1 })
      .limit(5)
      .lean(),
  ]);
  res.json({
    totalAssignments,
    totalReports: reportCounts[0]?.totalReports ?? 0,
    completedReports: reportCounts[0]?.completedReports ?? 0,
    categoriesInUse: categoryIds.length,
    recentAssignments,
  });
}

function isEncryptedValue(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 40000) return false;
  const parts = value.split(".");
  return parts.length === 2 &&
    /^[A-Za-z0-9+/]{16}={0,2}$/.test(parts[0]) &&
    /^[A-Za-z0-9+/]+=*$/.test(parts[1]);
}

async function createAssignment(req: AuthRequest, res: Response): Promise<void> {
  const { categoryId } = req.body;
  const assigneeIds: string[] = Array.isArray(req.body.assigneeIds) ? req.body.assigneeIds : [];
  const encryptedPayloads: unknown = req.body.encryptedPayloads;
  if (typeof categoryId !== "string" || !Types.ObjectId.isValid(categoryId) || assigneeIds.length === 0 ||
      !encryptedPayloads || typeof encryptedPayloads !== "object" || Array.isArray(encryptedPayloads)) {
    res.status(400).json({ message: "Encrypted assignment data, a category, and at least one assignee are required." });
    return;
  }
  const categoryExists = await Category.exists({ _id: categoryId });
  if (assigneeIds.some((id) => typeof id !== "string" || !Types.ObjectId.isValid(id))) {
    res.status(400).json({ message: "Choose a valid category and valid assignees." });
    return;
  }
  const uniqueIds = [...new Set(assigneeIds)];
  const payloads = encryptedPayloads as Record<string, unknown>;
  if (uniqueIds.some((id) => {
    const item = payloads[id];
    return !item || typeof item !== "object" || Array.isArray(item) ||
      !isEncryptedValue((item as Record<string, unknown>).contentEncrypted) ||
      !isEncryptedValue((item as Record<string, unknown>).reportEncrypted);
  })) {
    res.status(400).json({ message: "Assignment data must be encrypted for every selected assignee." });
    return;
  }
  const assignees = await Assignee.find({ _id: { $in: uniqueIds } })
    .select("_id name tokenEncrypted");
  if (!categoryExists || assignees.length !== uniqueIds.length) {
    res.status(400).json({ message: "Choose a valid category and valid assignees." });
    return;
  }
  const assignment = await Assignment.create({
    category: categoryId,
    participants: assignees.map(({ _id }) => ({
      assignee: _id,
      contentEncrypted: (payloads[String(_id)] as Record<string, string>).contentEncrypted,
      reportEncrypted: (payloads[String(_id)] as Record<string, string>).reportEncrypted,
    })),
    createdBy: req.user?.role,
  });
  await assignment.populate(["category", "participants.assignee"]);
  await Promise.all(assignees.map((assignee) => {
    const token = assignee.tokenEncrypted
      ? decryptPublicToken(assignee.tokenEncrypted)
      : "";
    return sendPushToSubscriptions(
      { ownerType: "assignee", assignee: assignee._id },
      {
        title: "New assignment",
        body: "A new assignment is available in your workspace.",
        url: token ? `/public/${token}` : "/",
      },
    );
  }));
  res.status(201).json(assignment);
}

export async function createManagerAssignment(req: AuthRequest, res: Response): Promise<void> {
  await createAssignment(req, res);
}

export async function encryptExistingAssignment(req: AuthRequest, res: Response): Promise<void> {
  const assignmentId = routeParam(req, "assignmentId");
  const payloads: unknown = req.body.participants;
  if (!Types.ObjectId.isValid(assignmentId) || !Array.isArray(payloads)) {
    res.status(400).json({ message: "Provide valid encrypted assignment data." });
    return;
  }
  const encryptedByAssignee = new Map<string, { contentEncrypted: string; reportEncrypted: string }>();
  for (const item of payloads) {
    if (!item || typeof item !== "object" || typeof item.assigneeId !== "string" ||
        !Types.ObjectId.isValid(item.assigneeId) || !isEncryptedValue(item.contentEncrypted) ||
        !isEncryptedValue(item.reportEncrypted) || encryptedByAssignee.has(item.assigneeId)) {
      res.status(400).json({ message: "Provide valid encrypted data for each assignee." });
      return;
    }
    encryptedByAssignee.set(item.assigneeId, {
      contentEncrypted: item.contentEncrypted,
      reportEncrypted: item.reportEncrypted,
    });
  }
  const assignment = await Assignment.findById(assignmentId);
  if (!assignment) {
    res.status(404).json({ message: "Assignment not found." });
    return;
  }
  if (assignment.participants.length !== encryptedByAssignee.size ||
      assignment.participants.some((participant) => !encryptedByAssignee.has(String(participant.assignee)))) {
    res.status(400).json({ message: "Encrypted data must match every assignment participant." });
    return;
  }
  assignment.participants.forEach((participant) => {
    const encrypted = encryptedByAssignee.get(String(participant.assignee));
    if (!encrypted) return;
    participant.contentEncrypted = encrypted.contentEncrypted;
    participant.reportEncrypted = encrypted.reportEncrypted;
    participant.report = undefined;
  });
  assignment.title = undefined;
  assignment.description = undefined;
  await assignment.save();
  res.json({ encrypted: true });
}

export async function submitReport(req: AuthRequest, res: Response): Promise<void> {
  const { reportEncrypted } = req.body;
  if (!isEncryptedValue(reportEncrypted)) {
    res.status(400).json({ message: "Write a report before submitting." });
    return;
  }
  const assignee = await Assignee.findOne({ tokenHash: hashPublicToken(routeParam(req, "token")) }).select("_id name");
  if (!assignee) {
    res.status(404).json({ message: "This assignee link is invalid. Contact your assigner for a new link." });
    return;
  }
  const assignment = await Assignment.findOneAndUpdate(
    { _id: routeParam(req, "assignmentId"), "participants.assignee": assignee._id },
    {
      $set: { "participants.$.reportEncrypted": reportEncrypted, "participants.$.completedAt": new Date() },
      $unset: { "participants.$.report": "" },
    },
    { new: true },
  );
  if (!assignment) {
    res.status(404).json({ message: "Assignment not found for this assignee." });
    return;
  }
  await sendPushToSubscriptions({ ownerType: "manager" }, {
    title: "Completion report received",
    body: "An assignee submitted a completion report.",
    url: "/",
  });
  res.json({ submitted: true });
}

export async function listPublicAssignments(req: AuthRequest, res: Response): Promise<void> {
  const assignee = await Assignee.findOne({ tokenHash: hashPublicToken(routeParam(req, "token")) }).select("_id");
  if (!assignee) {
    res.status(404).json({ message: "This assignee link is invalid. Contact your assigner for a new link." });
    return;
  }
  const assignments = await Assignment.find({ "participants.assignee": assignee._id })
    .populate("category", "name")
    .populate("participants.assignee", "name position")
    .sort({ createdAt: -1, _id: -1 })
    .limit(6)
    .lean();
  res.json(assignments.map((item) => ({
    ...item,
    participants: item.participants.filter((participant) => String(participant.assignee?._id ?? participant.assignee) === String(assignee._id)),
  })));
}
