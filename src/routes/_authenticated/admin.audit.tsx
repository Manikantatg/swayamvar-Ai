import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { listAudit } from "@/lib/admin.functions";
import { AdminTitle, Gate, adminHead } from "@/components/admin/AdminKit";

export const Route = createFileRoute("/_authenticated/admin/audit")({
  head: adminHead("Audit log"),
  component: () => <Gate section="audit"><Audit /></Gate>,
});

function Audit() {
  const [open, setOpen] = useState<string | null>(null);
  const { data } = useQuery({
    queryKey: ["admin-audit"],
    queryFn: () => listAudit(),
  });
  return (
    <>
      <AdminTitle title="Audit log" sub="Latest 200 changes" />
      <div className="divide-y border text-sm">
        {data?.map((a) => (
          <div key={a.id}>
            <button onClick={() => setOpen(open === a.id ? null : a.id)} className="grid w-full grid-cols-[160px_1fr_90px_1fr] gap-3 p-3 text-left hover:bg-muted/30">
              <span className="text-xs">{new Date(a.created_at).toLocaleString("en-IN")}</span>
              <span>{a.entity}</span>
              <span className="eyebrow text-[0.6rem]">{a.action}</span>
              <span className="truncate font-mono text-xs text-muted-foreground">{a.actor_email ? `by ${a.actor_email}` : "system"} · {a.entity_id}</span>
            </button>
            {open === a.id && <pre className="max-h-72 overflow-auto bg-muted/30 p-3 text-xs">{a.detail}</pre>}
          </div>
        ))}
        {data?.length === 0 && <p className="p-8 text-center text-muted-foreground">No changes recorded yet.</p>}
      </div>
    </>
  );
}
