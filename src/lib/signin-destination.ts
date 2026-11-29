/** Google always enters the shopper account; staff email sign-in retains its role-based destination. */
export function signInDestination(method: "google" | "email", redirect?: string, hasStaffRole = false): string {
  if (method === "google") return "/account";
  if (redirect?.startsWith("/") && !redirect.startsWith("//")) return redirect;
  return hasStaffRole ? "/admin" : "/account";
}