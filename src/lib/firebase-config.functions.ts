import { createServerFn } from "@tanstack/react-start";

// Firebase web settings are public by design (they identify the project, they don't grant access).
export const getFirebaseWebConfig = createServerFn({ method: "GET" }).handler(async () => {
  const apiKey = process.env["GOOGLE_API_KEY"]?.trim();
  if (!apiKey) throw new Error("GOOGLE_API_KEY is not configured");
  const measurementId = process.env["GOOGLE_ANALYTICS_MEASUREMENT_ID"]?.trim();
  return {
    ...(measurementId ? { measurementId } : {}),
    apiKey,
    authDomain: "swayamvar-280f8.firebaseapp.com",
    projectId: "swayamvar-280f8",
    storageBucket: "swayamvar-280f8.firebasestorage.app",
    messagingSenderId: "152251402253",
    appId: "1:152251402253:web:c650fd67cd8680171cad44",
  } as { apiKey: string; authDomain: string; projectId: string; storageBucket: string; messagingSenderId: string; appId: string; measurementId?: string };
});
