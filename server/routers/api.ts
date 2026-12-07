import { Router, type Request, type RequestHandler, type Response } from "express";
import { changePassword, generateRecoveryCode, login, resetPassword } from "../controllers/authController";
import { createAssignee, deleteAssignee, getPublicAssignee, listAssignees, updateAssignee } from "../controllers/assigneeController";
import { createCategory, deleteCategory, listCategories, updateCategory } from "../controllers/categoryController";
import { createManagerAssignment, encryptExistingAssignment, getAssignmentSummary, listAssignments, listPublicAssignments, submitReport } from "../controllers/assignmentController";
import {
  deleteAssigneePushSubscription,
  deleteManagerPushSubscription,
  getAssigneePushStatus,
  getManagerPushStatus,
  getPushConfig,
  saveAssigneePushSubscription,
  saveManagerPushSubscription,
} from "../controllers/pushNotificationController";
import { requireAuth, requireManager } from "../middleware/auth";

const router = Router();
const asyncRoute = (handler: (req: Request, res: Response) => Promise<void>): RequestHandler =>
  (req, res, next) => { void handler(req, res).catch(next); };

router.post("/auth/login", asyncRoute(login));
router.post("/auth/forgot-password", asyncRoute(resetPassword));
router.post("/auth/recovery-code", requireAuth, asyncRoute(generateRecoveryCode));
router.post("/auth/change-password", requireAuth, asyncRoute(changePassword));
router.get("/notifications/config", getPushConfig);
router.get("/notifications/status", requireAuth, requireManager, asyncRoute(getManagerPushStatus));
router.post("/notifications/subscribe", requireAuth, requireManager, asyncRoute(saveManagerPushSubscription));
router.delete("/notifications/subscribe", requireAuth, requireManager, asyncRoute(deleteManagerPushSubscription));
router.get("/public/:token", asyncRoute(getPublicAssignee));
router.get("/public/:token/assignments", asyncRoute(listPublicAssignments));
router.post("/public/:token/assignments/:assignmentId/report", asyncRoute(submitReport));
router.get("/public/:token/notifications/status", asyncRoute(getAssigneePushStatus));
router.post("/public/:token/notifications/subscribe", asyncRoute(saveAssigneePushSubscription));
router.delete("/public/:token/notifications/subscribe", asyncRoute(deleteAssigneePushSubscription));

router.get("/assignees", requireAuth, requireManager, asyncRoute(listAssignees));
router.post("/assignees", requireAuth, requireManager, asyncRoute(createAssignee));
router.patch("/assignees/:id", requireAuth, requireManager, asyncRoute(updateAssignee));
router.delete("/assignees/:id", requireAuth, requireManager, asyncRoute(deleteAssignee));
router.get("/categories", requireAuth, requireManager, asyncRoute(listCategories));
router.post("/categories", requireAuth, requireManager, asyncRoute(createCategory));
router.patch("/categories/:id", requireAuth, requireManager, asyncRoute(updateCategory));
router.delete("/categories/:id", requireAuth, requireManager, asyncRoute(deleteCategory));
router.get("/assignments/summary", requireAuth, requireManager, asyncRoute(getAssignmentSummary));
router.get("/assignments", requireAuth, requireManager, asyncRoute(listAssignments));
router.post("/assignments", requireAuth, requireManager, asyncRoute(createManagerAssignment));
router.post("/assignments/:assignmentId/encrypt", requireAuth, requireManager, asyncRoute(encryptExistingAssignment));
router.use((_req, res) => res.status(404).json({ message: "API endpoint not found." }));

export default router;
