// Browser-side Firebase (sign-in + analytics). All data access goes through server functions.
import type { FirebaseApp } from "firebase/app";
import type { Auth } from "firebase/auth";
import { getFirebaseWebConfig } from "./firebase-config.functions";

let auth: Auth | null = null;
let initPromise: Promise<Auth> | null = null;

export function ensureFirebase(): Promise<Auth> {
  if (typeof window === "undefined") return Promise.reject(new Error("Firebase runs in the browser only"));
  initPromise ??= (async () => {
    const config = await getFirebaseWebConfig();
    const { initializeApp, getApps } = await import("firebase/app");
    const { getAuth } = await import("firebase/auth");
    const app: FirebaseApp = getApps()[0] ?? initializeApp(config);
    const a = getAuth(app);
    await a.authStateReady();
    auth = a;
    if (config.measurementId) {
      import("firebase/analytics")
        .then(async ({ getAnalytics, isSupported }) => {
          if (await isSupported()) getAnalytics(app);
        })
        .catch(() => {});
    }
    return a;
  })();
  initPromise.catch(() => (initPromise = null));
  return initPromise;
}

/** Never triggers initialisation (avoids recursion while the config itself is fetched). */
export async function currentIdToken(): Promise<string | null> {
  if (typeof window === "undefined" || !auth) return null;
  return (await auth.currentUser?.getIdToken()) ?? null;
}

export async function trackEvent(name: string, params?: Record<string, unknown>) {
  if (typeof window === "undefined" || !auth) return;
  try {
    const { getAnalytics, logEvent, isSupported } = await import("firebase/analytics");
    if (await isSupported()) logEvent(getAnalytics(auth.app), name, params);
  } catch {
    /* analytics is best-effort */
  }
}
