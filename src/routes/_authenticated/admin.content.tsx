import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { saveSiteContent } from "@/lib/admin.functions";
import { AdminTitle, Gate, adminHead, btnCls, inputCls } from "@/components/admin/AdminKit";
import { contentQuery, DEFAULT_CONTENT, type SiteContent } from "@/lib/content.functions";

export const Route = createFileRoute("/_authenticated/admin/content")({
  head: adminHead("Homepage"),
  component: () => <Gate section="content"><Content /></Gate>,
});

function Content() {
  const qc = useQueryClient();
  const { data } = useQuery(contentQuery);
  const [c, setC] = useState<SiteContent>(DEFAULT_CONTENT);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (data) setC(data);
  }, [data]);
  const save = async () => {
    setBusy(true);
    try {
      await saveSiteContent({ data: { announcement: c.announcement, hero: c.hero } });
    } catch (e) {
      return void toast.error(e instanceof Error ? e.message : "Couldn't publish");
    } finally {
      setBusy(false);
    }
    toast.success("Homepage updated");
    qc.invalidateQueries({ queryKey: contentQuery.queryKey });
  };
  const h = (k: keyof SiteContent["hero"]) => ({ value: c.hero[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setC({ ...c, hero: { ...c.hero, [k]: e.target.value } }), className: inputCls });
  return (
    <>
      <AdminTitle title="Homepage" sub="Changes go live immediately." action={<button className={btnCls} disabled={busy} onClick={save}>{busy ? "Saving…" : "Publish changes"}</button>} />
      <div className="space-y-6 border bg-card p-6">
        <label className="block"><span className="mb-1 block text-xs text-muted-foreground">Announcement bar</span>
          <input className={inputCls} value={c.announcement.text} onChange={(e) => setC({ ...c, announcement: { text: e.target.value } })} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label><span className="mb-1 block text-xs text-muted-foreground">Hero eyebrow</span><input {...h("eyebrow")} /></label>
          <label><span className="mb-1 block text-xs text-muted-foreground">Button text</span><input {...h("cta")} /></label>
          <label><span className="mb-1 block text-xs text-muted-foreground">Headline</span><input {...h("headline")} /></label>
          <label><span className="mb-1 block text-xs text-muted-foreground">Highlighted word (gold)</span><input {...h("highlight")} /></label>
          <label><span className="mb-1 block text-xs text-muted-foreground">Button opens occasion</span>
            <select className={inputCls} value={c.hero.occasion} onChange={(e) => setC({ ...c, hero: { ...c.hero, occasion: e.target.value } })}>
              {["Wedding", "Reception", "Sangeet", "Festive"].map((o) => <option key={o}>{o}</option>)}
            </select>
          </label>
        </div>
      </div>
      <div className="mt-6 bg-ink p-8 text-ink-foreground">
        <p className="eyebrow text-gold">{c.hero.eyebrow}</p>
        <p className="mt-2 font-display text-4xl">{c.hero.headline} <em className="text-gold">{c.hero.highlight}</em>.</p>
        <span className="mt-4 inline-block bg-ink-foreground px-5 py-2 text-xs font-semibold text-ink">{c.hero.cta}</span>
        <p className="mt-3 text-xs opacity-60">Preview</p>
      </div>
    </>
  );
}
