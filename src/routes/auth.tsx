import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { motion, AnimatePresence } from "framer-motion";
import { useState } from "react";
import { toast } from "sonner";
import { Eye, EyeOff } from "lucide-react";
import { ensureFirebase, trackEvent } from "@/lib/firebase";
import { images } from "@/lib/images";
import { signInDestination } from "@/lib/signin-destination";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — Swayamvar" },
      { name: "description", content: "Sign in or create your Swayamvar account to save your wishlist and addresses." },
      { property: "og:title", content: "Sign in — Swayamvar" },
      { property: "og:description", content: "Access your Swayamvar account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  validateSearch: (s: Record<string, unknown>): { redirect?: string } =>
    typeof s["redirect"] === "string" && s["redirect"].startsWith("/") && !s["redirect"].startsWith("//") ? { redirect: s["redirect"] } : {},
  component: AuthPage,
});

const MESSAGES: Record<string, string> = {
  "auth/invalid-credential": "That email and password don't match",
  "auth/wrong-password": "That email and password don't match",
  "auth/user-not-found": "No account with that email",
  "auth/email-already-in-use": "An account with that email already exists — sign in instead",
  "auth/weak-password": "Choose a password of at least 8 characters",
  "auth/too-many-requests": "Too many attempts — please wait a minute and try again",
  "auth/popup-closed-by-user": "Google sign-in was closed",
  "auth/unauthorized-domain": "This web address isn't allowed in Firebase yet (Authentication → Settings → Authorized domains)",
  "auth/operation-not-allowed": "This sign-in method isn't turned on in Firebase yet",
};
const message = (e: unknown) => MESSAGES[(e as { code?: string }).code ?? ""] ?? "Something went wrong — please try again";

function AuthPage() {
  const [mode, setMode] = useState<"signin" | "signup" | "reset">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const { redirect } = Route.useSearch();
  const done = async (method: "google" | "email" = "email") => {
    if (method === "google") return navigate({ href: signInDestination(method) });
    if (redirect) return navigate({ href: redirect });
    // Admins land on the dashboard; shoppers on their account.
    const { getMyRoles } = await import("@/lib/user.functions");
    const roles = await getMyRoles().catch(() => []);
    return navigate({ href: signInDestination(method, undefined, roles.length > 0) });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const auth = await ensureFirebase();
      const fa = await import("firebase/auth");
      if (mode === "reset") {
        await fa.sendPasswordResetEmail(auth, email);
        toast.success("Check your email for a reset link");
        setMode("signin");
      } else if (mode === "signup") {
        const cred = await fa.createUserWithEmailAndPassword(auth, email, password);
        await fa.updateProfile(cred.user, { displayName: name });
        await fa.sendEmailVerification(cred.user).catch(() => {});
        void trackEvent("sign_up", { method: "email" });
        toast.success("Welcome to Swayamvar", { description: "We've sent a link to confirm your email." });
        done();
      } else {
        await fa.signInWithEmailAndPassword(auth, email, password);
        void trackEvent("login", { method: "email" });
        done();
      }
    } catch (err) {
      toast.error(message(err));
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    try {
      const auth = await ensureFirebase();
      const { GoogleAuthProvider, signInWithPopup, signInWithRedirect } = await import("firebase/auth");
      const provider = new GoogleAuthProvider();
      try {
        await signInWithPopup(auth, provider);
      } catch (e) {
        if ((e as { code?: string }).code === "auth/popup-blocked") return void (await signInWithRedirect(auth, provider));
        throw e;
      }
      void trackEvent("login", { method: "google" });
      await done("google");
    } catch (err) {
      toast.error(message(err));
    }
  };

  const title = mode === "signin" ? "Welcome back" : mode === "signup" ? "Join Swayamvar" : "Reset password";

  return (
    <div className="grid min-h-[80vh] md:grid-cols-2">
      <div className="relative hidden overflow-hidden md:block">
        <img src={images["sherwani-navy"]} alt="" className="kenburns absolute inset-0 h-full w-full object-cover" />
        <div className="veil absolute inset-0" />
        <p className="absolute bottom-10 left-10 max-w-xs font-display text-4xl text-ink-foreground">Your wardrobe for every vow.</p>
      </div>
      <div className="flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-sm">
          <AnimatePresence mode="wait">
            <motion.h1 key={mode} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="text-5xl">
              {title}
            </motion.h1>
          </AnimatePresence>
          {mode !== "reset" && (
            <>
              <button onClick={google} className="mt-8 w-full border py-3.5 text-sm font-semibold transition-colors hover:border-foreground">
                Continue with Google
              </button>
              <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>
            </>
          )}
          <form onSubmit={submit} className={`space-y-4 ${mode === "reset" ? "mt-8" : ""}`}>
            {mode === "signup" && <Field label="Full name" value={name} onChange={setName} />}
            <Field label="Email" type="email" value={email} onChange={setEmail} />
            {mode !== "reset" && <Field label="Password" type="password" value={password} onChange={setPassword} />}
            <button disabled={busy} className="w-full bg-primary py-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">
              {busy ? "Please wait…" : mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Send reset link"}
            </button>
          </form>
          <div className="mt-6 flex flex-wrap justify-between gap-3 text-sm">
            <button onClick={() => setMode(mode === "signin" ? "signup" : "signin")} className="link-lux">
              {mode === "signin" ? "New here? Create an account" : "Already have an account? Sign in"}
            </button>
            {mode === "signin" && <button onClick={() => setMode("reset")} className="link-lux text-muted-foreground">Forgot password?</button>}
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({ label, value, onChange, type = "text" }: { label: string; value: string; onChange: (v: string) => void; type?: string }) {
  const [show, setShow] = useState(false);
  const isPw = type === "password";
  return (
    <label className="block">
      <span className="eyebrow text-muted-foreground">{label}</span>
      <span className="relative block">
        <input required type={isPw && show ? "text" : type} value={value} onChange={(e) => onChange(e.target.value)} minLength={isPw ? 8 : undefined}
          className={`mt-2 w-full border-b bg-transparent py-2 outline-none transition-colors focus:border-gold ${isPw ? "pr-10" : ""}`} />
        {isPw && (
          <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"}
            className="absolute right-0 top-1/2 -translate-y-1/2 p-2 text-muted-foreground hover:text-foreground">
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        )}
      </span>
    </label>
  );
}
