/** Browser side of support push notifications (Firebase Cloud Messaging). Call enablePush from a tap. */
export type PushResult = { status: "registered"; token: string } | { status: "not-configured" | "unsupported" | "open-in-new-tab" | "denied" };

const env = import.meta.env;
const appId = env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_APP_ID"] as string | undefined;
const vapidKey = env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_VAPID_KEY"] as string | undefined;
const config = {
  apiKey: (env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_WEB_API_KEY"] as string | undefined) ?? "",
  projectId: (env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_PROJECT_ID"] as string | undefined) ?? "",
  appId: appId ?? "",
  messagingSenderId: appId?.split(":")[1] ?? "",
};

export const pushConfigured = () => Boolean(config.apiKey && config.projectId && config.appId && vapidKey && config.messagingSenderId);

export async function enablePush(): Promise<PushResult> {
  if (!pushConfigured() || !vapidKey) return { status: "not-configured" };
  const { getMessaging, getToken, isSupported } = await import("firebase/messaging");
  if (!("Notification" in window) || !("serviceWorker" in navigator) || !(await isSupported())) return { status: "unsupported" };
  if (window.top !== window.self) return { status: "open-in-new-tab" };
  const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
  if (permission !== "granted") return { status: "denied" };
  const { initializeApp, getApps } = await import("firebase/app");
  // Own scope so it never replaces the app's offline worker at "/".
  const reg = await navigator.serviceWorker.register(`/firebase-messaging-sw.js?${new URLSearchParams(config).toString()}`, { scope: "/firebase-cloud-messaging-push-scope" });
  const app = getApps()[0] ?? initializeApp(config);
  const token = await getToken(getMessaging(app), { vapidKey, serviceWorkerRegistration: reg });
  return token ? { status: "registered", token } : { status: "denied" };
}

export const PUSH_MESSAGES: Record<Exclude<PushResult["status"], "registered">, string> = {
  "not-configured": "إشعارات الهاتف غير مفعّلة بعد من إدارة أكتس.",
  unsupported: "هذا المتصفح لا يدعم الإشعارات. على الآيفون ثبّت التطبيق على الشاشة الرئيسية أولاً.",
  "open-in-new-tab": "افتح التطبيق في نافذة مستقلة لتفعيل الإشعارات.",
  denied: "الإشعارات مرفوضة؛ فعّلها من إعدادات المتصفح لهذا الموقع.",
};
