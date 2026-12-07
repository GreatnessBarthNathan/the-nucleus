import type { Request, Response } from "express";
import mongoose from "mongoose";
import type { AuthRequest } from "../middleware/auth";
import { Assignee } from "../models/Assignee";
import { PushSubscription } from "../models/PushSubscription";
import { config } from "../config";
import { hashPublicToken } from "../utils/publicLinkToken";
import { routeParam } from "../utils/routeParam";
import { pushConfigured } from "../services/pushNotifications";

type SubscriptionPayload = {
  endpoint: string;
  keys: { p256dh: string; auth: string };
};

function readSubscription(value: unknown): SubscriptionPayload | null {
  if (typeof value !== "object" || value === null) return null;
  const { endpoint, keys } = value as Record<string, unknown>;
  if (
    typeof endpoint !== "string" ||
    !endpoint.startsWith("https://") ||
    typeof keys !== "object" ||
    keys === null
  ) {
    return null;
  }
  const { p256dh, auth } = keys as Record<string, unknown>;
  if (typeof p256dh !== "string" || typeof auth !== "string") return null;
  return { endpoint, keys: { p256dh, auth } };
}

function statusEndpoint(req: Request): string {
  return typeof req.query.endpoint === "string" ? req.query.endpoint : "";
}

export function getPushConfig(_req: Request, res: Response): void {
  res.json({
    configured: pushConfigured(),
    publicKey: config.vapidPublicKey || null,
  });
}

export async function getManagerPushStatus(req: AuthRequest, res: Response): Promise<void> {
  const endpoint = statusEndpoint(req);
  const enabled = endpoint
    ? Boolean(await PushSubscription.exists({ endpoint, ownerType: "manager", user: req.user?.id }))
    : false;
  res.json({ enabled });
}

export async function saveManagerPushSubscription(req: AuthRequest, res: Response): Promise<void> {
  await saveSubscription(req.body?.subscription, { ownerType: "manager", user: req.user?.id }, res);
}

export async function deleteManagerPushSubscription(req: AuthRequest, res: Response): Promise<void> {
  await deleteSubscription(req.body?.endpoint, { ownerType: "manager", user: req.user?.id }, res);
}

export async function getAssigneePushStatus(req: Request, res: Response): Promise<void> {
  const assignee = await findAssignee(routeParam(req, "token"));
  if (!assignee) {
    res.status(404).json({ message: "This assignee link is invalid. Contact your assigner for a new link." });
    return;
  }
  const endpoint = statusEndpoint(req);
  const enabled = endpoint
    ? Boolean(await PushSubscription.exists({ endpoint, ownerType: "assignee", assignee: assignee._id }))
    : false;
  res.json({ enabled });
}

export async function saveAssigneePushSubscription(req: Request, res: Response): Promise<void> {
  const assignee = await findAssignee(routeParam(req, "token"));
  if (!assignee) {
    res.status(404).json({ message: "This assignee link is invalid. Contact your assigner for a new link." });
    return;
  }
  await saveSubscription(req.body?.subscription, { ownerType: "assignee", assignee: assignee._id }, res);
}

export async function deleteAssigneePushSubscription(req: Request, res: Response): Promise<void> {
  const assignee = await findAssignee(routeParam(req, "token"));
  if (!assignee) {
    res.status(404).json({ message: "This assignee link is invalid. Contact your assigner for a new link." });
    return;
  }
  await deleteSubscription(req.body?.endpoint, { ownerType: "assignee", assignee: assignee._id }, res);
}

async function findAssignee(token: string) {
  return Assignee.findOne({ tokenHash: hashPublicToken(token) }).select("_id");
}

async function saveSubscription(
  value: unknown,
  owner: { ownerType: "manager"; user: string | undefined } | { ownerType: "assignee"; assignee: mongoose.Types.ObjectId },
  res: Response,
): Promise<void> {
  if (!pushConfigured()) {
    res.status(503).json({ message: "Push notifications are not configured on this server." });
    return;
  }
  const subscription = readSubscription(value);
  if (!subscription) {
    res.status(400).json({ message: "A valid push subscription is required." });
    return;
  }
  if (owner.ownerType === "manager" && !owner.user) {
    res.status(401).json({ message: "Sign in to continue." });
    return;
  }
  const ownership = owner.ownerType === "manager"
    ? { ownerType: owner.ownerType, user: owner.user, assignee: null }
    : { ownerType: owner.ownerType, user: null, assignee: owner.assignee };
  await PushSubscription.findOneAndUpdate(
    { endpoint: subscription.endpoint },
    { $set: { ...subscription, ...ownership } },
    { upsert: true, new: true, runValidators: true },
  );
  res.status(204).end();
}

async function deleteSubscription(
  endpoint: unknown,
  owner: { ownerType: "manager"; user: string | undefined } | { ownerType: "assignee"; assignee: mongoose.Types.ObjectId },
  res: Response,
): Promise<void> {
  if (typeof endpoint !== "string" || !endpoint.startsWith("https://")) {
    res.status(400).json({ message: "A valid push subscription endpoint is required." });
    return;
  }
  if (owner.ownerType === "manager" && !owner.user) {
    res.status(401).json({ message: "Sign in to continue." });
    return;
  }
  await PushSubscription.deleteOne({ endpoint, ...owner });
  res.status(204).end();
}
