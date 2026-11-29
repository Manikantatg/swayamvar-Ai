import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { ensureFirebase } from "@/lib/firebase";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const auth = await ensureFirebase();
    const u = auth.currentUser;
    if (!u) throw redirect({ to: "/auth" });
    return { user: { uid: u.uid, email: u.email ?? "", displayName: u.displayName ?? "" } };
  },
  component: () => <Outlet />,
});
