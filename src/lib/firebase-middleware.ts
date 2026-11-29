import { createMiddleware } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { currentIdToken } from "./firebase";
import { canAccess, type AdminSection } from "./roles";

/** Browser side: attach the signed-in shopper's Firebase ID token to every server call. */
export const attachFirebaseAuth = createMiddleware({ type: "function" }).client(async ({ next }) => {
  const token = await currentIdToken();
  return next({ headers: token ? { Authorization: `Bearer ${token}` } : {} });
});

/** Server side: verify the Firebase ID token and expose the user. */
export const requireFirebaseAuth = createMiddleware({ type: "function" }).server(async ({ next }) => {
  const header = getRequest()?.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) throw new Error("Unauthorized: please sign in");
  const { verifyIdToken } = await import("./firebase-auth.server");
  let user;
  try {
    user = await verifyIdToken(token);
  } catch {
    throw new Error("Unauthorized: your session has expired, please sign in again");
  }
  return next({ context: { user } });
});

/** Throws unless the signed-in user's role covers the admin section. */
export async function assertSection(user: import("./firebase-auth.server").FirebaseUser, section: AdminSection) {
  const { rolesFor } = await import("./firebase-auth.server");
  const roles = await rolesFor(user);
  if (!canAccess(roles, section)) throw new Error("Your role doesn't include this section");
  return roles;
}
