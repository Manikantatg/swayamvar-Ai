import { createRemoteJWKSet, jwtVerify } from "jose";
import { getDoc, projectId } from "./firestore.server";
import type { AppRole } from "./roles";

const JWKS = createRemoteJWKSet(
  new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"),
);

export type FirebaseUser = { uid: string; email: string; emailVerified: boolean; name: string };

/** Verifies a Firebase ID token issued for this project. */
export async function verifyIdToken(token: string): Promise<FirebaseUser> {
  const pid = projectId();
  const { payload } = await jwtVerify(token, JWKS, {
    issuer: `https://securetoken.google.com/${pid}`,
    audience: pid,
  });
  if (!payload.sub) throw new Error("Unauthorized");
  return {
    uid: payload.sub,
    email: String(payload["email"] ?? "").toLowerCase(),
    emailVerified: payload["email_verified"] === true,
    name: String(payload["name"] ?? ""),
  };
}

// Store owners always hold Super Admin (needs a verified email), so the first admin can sign in
// and grant roles to everyone else.
const OWNER_EMAILS = ["doutly4@gmail.com", "admin18@swayamvar.com"];

export async function rolesFor(user: FirebaseUser): Promise<AppRole[]> {
  const doc = await getDoc<{ roles?: AppRole[] }>("user_roles", user.uid);
  const roles = new Set<AppRole>(doc?.roles ?? []);
  if (user.emailVerified && OWNER_EMAILS.includes(user.email)) roles.add("super_admin");
  return [...roles];
}
