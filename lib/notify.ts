import type { Types } from "mongoose";
import { Notification } from "@/models/Notification";
import type { NotificationInput } from "@/lib/types";

export interface Notifier {
  deliver(input: NotificationInput): Promise<{ created: boolean }>;
}

function duplicateKey(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}

export const logNotifier: Notifier = {
  async deliver(input) {
    try {
      await Notification.create({
        envelope: input.envelope,
        recipientEmail: input.recipientEmail.toLowerCase(),
        type: input.type,
        channel: "log",
        idempotencyKey: input.idempotencyKey,
        subject: input.subject ?? "",
        linkPath: input.linkPath ?? "",
        status: "logged",
        sentAt: new Date(),
      });
      return { created: true };
    } catch (error) {
      if (duplicateKey(error)) return { created: false };
      throw error;
    }
  },
};

export const notifier: Notifier = logNotifier;

export async function listNotifications(envelopeId: Types.ObjectId | string) {
  return Notification.find({ envelope: envelopeId })
    .select("recipientEmail type channel subject linkPath status sentAt")
    .sort({ sentAt: -1 })
    .limit(100)
    .lean();
}
