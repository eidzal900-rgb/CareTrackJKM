import { Platform } from "react-native";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import { api } from "./api";
import type { AuthSession } from "./auth";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

let cachedToken: string | null = null;

export async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== "android") return;
  try {
    await Notifications.setNotificationChannelAsync("default", {
      name: "Default",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#54b620",
    });
  } catch {
    // ignore
  }
}

export async function registerForPush(session: AuthSession): Promise<string | null> {
  if (Platform.OS === "web") return null;
  if (!Device.isDevice) return null;
  try {
    await ensureAndroidChannel();
    const settings = await Notifications.getPermissionsAsync();
    let granted = settings.granted || settings.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
    if (!granted) {
      const req = await Notifications.requestPermissionsAsync();
      granted = req.granted || req.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
    }
    if (!granted) return null;

    const projectId =
      (Constants?.expoConfig as any)?.extra?.eas?.projectId ||
      (Constants as any)?.easConfig?.projectId;

    let token: string;
    try {
      const res = projectId
        ? await Notifications.getExpoPushTokenAsync({ projectId })
        : await Notifications.getExpoPushTokenAsync();
      token = res.data;
    } catch {
      return null;
    }
    if (!token) return null;
    cachedToken = token;

    try {
      const isAdminAccount = session.role === "admin" && session.workerId == null;
      await api("/push/register", {
        method: "POST",
        adminUsername: isAdminAccount ? session.username : null,
        body: {
          token,
          role: isAdminAccount ? "admin" : "worker",
          workerId: session.workerId ?? null,
          platform: Platform.OS,
        },
      });
    } catch {
      // server may be temporarily unavailable; token will retry next sign-in
    }
    return token;
  } catch {
    return null;
  }
}

export async function unregisterPush(): Promise<void> {
  if (!cachedToken) return;
  try {
    await api("/push/unregister", { method: "POST", body: { token: cachedToken } });
  } catch {
    // ignore
  } finally {
    cachedToken = null;
  }
}
