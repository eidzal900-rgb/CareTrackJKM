import { firebaseAdmin } from "./firebaseAdmin";

export async function sendPushToDevice(token: string, title: string, body: string) {
  return firebaseAdmin.messaging().send({
    token,
    notification: {
      title,
      body,
    },
    android: {
      priority: "high",
      notification: {
        sound: "default",
        channelId: "alarm_channel",
      },
    },
    apns: {
      payload: {
        aps: {
          sound: "default",
          contentAvailable: true,
        },
      },
    },
  });
}