import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { Star } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { listReviews, saveReview } from "@/lib/reviews.functions";
import { summarize } from "@/lib/reviews";

export const reviewsQuery = (productId: string) => ({ queryKey: ["reviews", productId], queryFn: () => listReviews({ data: { productId } }) });
const FIT_LABEL: Record<string, string> = { true: "True to size", slim: "Runs slim", relaxed: "Runs relaxed" };

function Stars({ value, size = "h-4 w-4", onPick }: { value: number; size?: string; onPick?: (n: number) => void }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => {
        const icon = <Star className={`${size} ${n <= Math.round(value) ? "fill-gold text-gold" : "text-muted-foreground/40"}`} />;
        return onPick ? <button key={n} type="button" aria-label={`${n} stars`} onClick={() => onPick(n)}>{icon}</button> : <span key={n}>{icon}</span>;
      })}
    </span>
  );
}

export function ProductReviews({ productId, slug }: { productId: string; slug: string }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const save = useServerFn(saveReview);
  const { data = [] } = useQuery(reviewsQuery(productId));
  const { count, avg } = summarize(data);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ rating: 5, title: "", body: "", fit: "true" });
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      await save({ data: { productId, ...f } });
      toast.success("Thank you — your review is live");
      setOpen(false);
      await qc.invalidateQueries({ queryKey: ["reviews", productId] });
    } catch (e) {
      toast.error((e as Error).message.replace(/^Unauthorized: /, ""));
    } finally { setBusy(false); }
  };
  return (
    <section id="reviews" className="mx-auto max-w-7xl scroll-mt-28 px-6 py-14 md:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-6">
        <div>
          <p className="eyebrow text-gold">Patron reviews</p>
          <h2 className="mt-2 text-4xl">What gentlemen say</h2>
          {count > 0 ? <p className="mt-2 flex items-center gap-2 text-sm"><Stars value={avg} /> <strong>{avg}</strong> · {count} review{count > 1 ? "s" : ""}</p>
            : <p className="mt-2 text-sm text-muted-foreground">No reviews yet — be the first.</p>}
        </div>
        {user ? (
          <button onClick={() => setOpen((o) => !o)} className="border border-gold px-5 py-2.5 text-sm font-semibold transition-colors hover:bg-gold hover:text-gold-foreground">Write a review</button>
        ) : (
          <Link to="/auth" search={{ redirect: `/product/${slug}` }} className="border border-gold px-5 py-2.5 text-sm font-semibold">Sign in to review</Link>
        )}
      </div>
      {open && (
        <div className="mt-6 grid gap-4 border bg-card p-6 md:grid-cols-2">
          <div><p className="eyebrow mb-2 text-muted-foreground">Your rating</p><Stars value={f.rating} size="h-6 w-6" onPick={(rating) => setF({ ...f, rating })} /></div>
          <div>
            <p className="eyebrow mb-2 text-muted-foreground">How did it fit?</p>
            <div className="flex flex-wrap gap-2">
              {Object.entries(FIT_LABEL).map(([k, v]) => (
                <button key={k} type="button" onClick={() => setF({ ...f, fit: k })} className={`border px-3 py-1.5 text-xs ${f.fit === k ? "border-primary bg-primary text-primary-foreground" : ""}`}>{v}</button>
              ))}
            </div>
          </div>
          <input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} maxLength={80} placeholder="Headline (e.g. Perfect for my baraat)" className="border-b bg-transparent py-2 outline-none focus:border-gold md:col-span-2" />
          <textarea value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} maxLength={1500} rows={3} placeholder="Fabric, finish, how it looked on the day…" className="resize-none border-b bg-transparent py-2 outline-none focus:border-gold md:col-span-2" />
          <button onClick={submit} disabled={busy} className="bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60 md:col-span-2">{busy ? "Posting…" : "Post review"}</button>
        </div>
      )}
      <ul className="mt-6 grid gap-6 md:grid-cols-2">
        {data.slice(0, 12).map((r) => (
          <li key={r.id} className="border-l-2 border-gold/60 pl-4">
            <div className="flex items-center gap-2"><Stars value={r.rating} /> {r.fit && <span className="text-[0.65rem] uppercase tracking-wider text-muted-foreground">{FIT_LABEL[r.fit]}</span>}</div>
            {r.title && <p className="mt-2 font-display text-xl">{r.title}</p>}
            <p className="mt-1 text-sm text-muted-foreground">{r.body}</p>
            <p className="mt-2 text-xs">— {r.name} · {new Date(r.created_at).toLocaleDateString("en-IN", { month: "short", year: "numeric" })}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
