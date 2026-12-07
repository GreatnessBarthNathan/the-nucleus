import webpush, { type PushSubscription as WebPushSubscription } from "web-push";
import { config } from "../config";
import { PushSubscription as PushSubscriptionModel } from "../models/PushSubscription";

export interface PushMessage {
  title: string;
  body: string;
  url: string;
}

export function pushConfigured(): boolean {
  return Boolean(config.vapidPublicKey && config.vapidPrivateKey);
}

export async function sendPushToSubscriptions(
  query: Record<string, unknown>,
  message: PushMessage,
): Promise<void> {
  if (!pushConfigured()) return;

  try {
    webpush.setVapidDetails(
      `mailto:admin@${new URL(config.publicAppUrl).hostname}`,
      config.vapidPublicKey,
      config.vapidPrivateKey,
    );
    const subscriptions = await PushSubscriptionModel.find(query).lean();
    await Promise.all(subscriptions.map(async (subscription) => {
      if (!subscription.keys?.p256dh || !subscription.keys.auth) {
        await PushSubscriptionModel.deleteOne({ _id: subscription._id });
        return;
      }
      const pushSubscription: WebPushSubscription = {
        endpoint: subscription.endpoint,
        keys: subscription.keys,
      };
      try {
        await webpush.sendNotification(pushSubscription, JSON.stringify(message));
      } catch (error) {
        const statusCode = typeof error === "object" && error !== null && "statusCode" in error
          ? error.statusCode
          : undefined;
        if (statusCode === 404 || statusCode === 410) {
          await PushSubscriptionModel.deleteOne({ _id: subscription._id });
          return;
        }
        console.error("Unable to send push notification:", error);
      }
    }));
  } catch (error) {
    console.error("Unable to send push notifications:", error);
  }
}
