import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { canAccess, type AdminSection, type AppRole } from "@/lib/roles";
import { getMyRoles } from "@/lib/user.functions";
import { useAuth } from "@/hooks/use-auth";

export function useMyRoles() {
  const { user } = useAuth();
  const q = useQuery({
    queryKey: ["my-roles", user?.uid ?? null],
    queryFn: async (): Promise<AppRole[]> => (user ? getMyRoles() : []),
    enabled: !!user,
    staleTime: 60_000,
  });
  return { roles: q.data ?? [], loading: !user || q.isLoading };
}

export function Gate({ section, children }: { section: AdminSection; children: ReactNode }) {
  const { roles, loading } = useMyRoles();
  if (loading) return <div className="shimmer h-64 bg-muted" />;
  if (!canAccess(roles, section))
    return <p className="border p-8 text-center text-sm text-muted-foreground">Your role doesn't include this section.</p>;
  return <>{children}</>;
}

export function AdminTitle({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-4xl">{title}</h1>
        {sub && <p className="mt-1 text-sm text-muted-foreground">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export const inputCls = "w-full border bg-background px-3 py-2 text-sm outline-none focus:border-gold";
export const btnCls = "bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50";

export const adminHead = (title: string) => () => ({
  meta: [
    { title: `${title} — Swayamvar Admin` },
    { name: "description", content: `Swayamvar staff dashboard: ${title.toLowerCase()}.` },
    { property: "og:title", content: `${title} — Swayamvar Admin` },
    { property: "og:description", content: "Swayamvar staff dashboard." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ],
});

export function Stat({ label, value, change, hint }: { label: string; value: ReactNode; change?: number | undefined; hint?: string | undefined }) {
  return (
    <div className="border bg-card p-4">
      <p className="eyebrow text-[0.6rem] text-muted-foreground">{label}</p>
      <p className="mt-2 font-display text-3xl leading-none">{value}</p>
      {change !== undefined && (
        <p className={`mt-2 text-xs ${change >= 0 ? "text-gold" : "text-destructive"}`}>{change >= 0 ? "▲" : "▼"} {Math.abs(change)}% vs previous</p>
      )}
      {hint && <p className="mt-2 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function Panel({ title, action, children, className = "" }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={`border bg-card p-5 ${className}`}>
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-xl">{title}</h2>
        {action}
      </div>
      {children}
    </div>
  );
}

export function CsvButton({ rows, name }: { rows: Record<string, unknown>[]; name: string }) {
  const download = async () => {
    const { toCsv } = await import("@/lib/erp");
    const blob = new Blob([toCsv(rows)], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <button onClick={download} disabled={!rows.length} className="border px-2 py-1 text-xs hover:border-foreground disabled:opacity-40">CSV</button>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="p-8 text-center text-sm text-muted-foreground">{children}</p>;
}

export const errMsg = (e: unknown, fallback = "Something went wrong") => (e instanceof Error ? e.message : fallback);
