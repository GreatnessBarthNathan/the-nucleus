import { Schema, model } from "mongoose";

const participantSchema = new Schema(
  {
    assignee: { type: Schema.Types.ObjectId, ref: "Assignee", required: true },
    assignedAt: { type: Date, required: true, default: Date.now },
    completedAt: { type: Date },
    report: { type: String, trim: true, maxlength: 5000 },
    contentEncrypted: { type: String, maxlength: 40000 },
    reportEncrypted: { type: String, maxlength: 40000 },
  },
  { _id: false },
);

const assignmentSchema = new Schema(
  {
    title: { type: String, trim: true, maxlength: 160 },
    description: { type: String, trim: true, maxlength: 5000 },
    category: { type: Schema.Types.ObjectId, ref: "Category", required: true },
    participants: { type: [participantSchema], validate: [(items: unknown[]) => items.length > 0, "At least one assignee is required."] },
    createdBy: { type: String, required: true, enum: ["admin", "assigner", "assignee"] },
  },
  { timestamps: true },
);

assignmentSchema.index({ createdAt: -1, _id: -1 });
assignmentSchema.index({ category: 1, createdAt: -1, _id: -1 });
assignmentSchema.index({ "participants.assignee": 1, createdAt: -1, _id: -1 });

export const Assignment = model("Assignment", assignmentSchema);
