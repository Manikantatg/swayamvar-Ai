import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AdminTitle, Gate, adminHead, btnCls, inputCls } from "@/components/admin/AdminKit";
import { addStaff, listStaff, removeStaff } from "@/lib/admin.functions";
import { ROLE_LABELS, type AppRole } from "@/lib/roles";

export const Route = createFileRoute("/_authenticated/admin/staff")({
  head: adminHead("Staff"),
  component: () => <Gate section="staff"><Staff /></Gate>,
});

function Staff() {
  const qc = useQueryClient();
  const list = useServerFn(listStaff);
  const add = useServerFn(addStaff);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<AppRole>("store_manager");
  const { data } = useQuery({ queryKey: ["admin-staff"], queryFn: () => list() });
  const submit = async () => {
    const r = await add({ data: { email, role } });
    if (!r.ok) return void toast.error(r.error);
    toast.success(`${email} is now ${ROLE_LABELS[role]}`);
    setEmail("");
    qc.invalidateQueries({ queryKey: ["admin-staff"] });
  };
  const remove = async (userId: string, role: AppRole) => {
    try {
      await removeStaff({ data: { userId, role } });
    } catch (e) {
      return void toast.error(e instanceof Error ? e.message : "Couldn't remove that role");
    }
    qc.invalidateQueries({ queryKey: ["admin-staff"] });
  };
  return (
    <>
      <AdminTitle title="Staff & roles" sub="Staff must sign up for an account first." />
      <div className="grid gap-3 border bg-card p-5 sm:grid-cols-[1fr_220px_auto] sm:items-end">
        <label><span className="mb-1 block text-xs text-muted-foreground">Email</span><input className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@swayamvar.in" /></label>
        <label><span className="mb-1 block text-xs text-muted-foreground">Role</span>
          <select className={inputCls} value={role} onChange={(e) => setRole(e.target.value as AppRole)}>{Object.entries(ROLE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        </label>
        <button className={btnCls} onClick={submit}>Add</button>
      </div>
      <div className="mt-6 divide-y border">
        {data?.map((s) => (
          <div key={s.id} className="flex items-center justify-between p-4 text-sm">
            <span>{s.email}</span>
            <span className="flex items-center gap-3"><span className="eyebrow bg-muted px-2 py-1 text-[0.6rem]">{ROLE_LABELS[s.role as AppRole]}</span>
              <button aria-label="Remove role" onClick={() => remove(s.user_id, s.role as AppRole)} className="text-muted-foreground hover:text-primary"><X className="h-4 w-4" /></button></span>
          </div>
        ))}
      </div>
    </>
  );
}
