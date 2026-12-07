import { Schema, model } from "mongoose";

const pushSubscriptionSchema = new Schema(
  {
    endpoint: { type: String, required: true, unique: true },
    keys: {
      p256dh: { type: String, required: true },
      auth: { type: String, required: true },
    },
    ownerType: { type: String, enum: ["manager", "assignee"], required: true },
    user: { type: Schema.Types.ObjectId, ref: "User" },
    assignee: { type: Schema.Types.ObjectId, ref: "Assignee" },
  },
  { timestamps: true },
);

pushSubscriptionSchema.index({ ownerType: 1, user: 1 });
pushSubscriptionSchema.index({ ownerType: 1, assignee: 1 });

export const PushSubscription = model("PushSubscription", pushSubscriptionSchema);
