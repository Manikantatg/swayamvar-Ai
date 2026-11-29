import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { Trash2, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { deleteTryOn, getTryOnImage, listMyTryOns } from "@/lib/tryon.functions";
import type { TryOnRecord } from "@/lib/tryon";
import { CompareSlider } from "./TryOnStudio";

function useImage(id: string, which: "photo" | "result", enabled = true) {
  return useQuery({ queryKey: ["tryon-img", id, which], queryFn: () => getTryOnImage({ data: { id, which } }), enabled, staleTime: Infinity });
}

function Tile({ t, onOpen }: { t: TryOnRecord; onOpen: () => void }) {
  const { data } = useImage(t.id, "result");
  return (
    <button onClick={onOpen} className="group text-left">
      <div className="aspect-[3/4] overflow-hidden bg-muted">
        {data ? <img src={data} alt={`You in ${t.productName}`} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" /> : <div className="shimmer h-full w-full" />}
      </div>
      <p className="mt-2 text-sm">{t.productName}</p>
      <p className="text-xs text-muted-foreground">{new Date(t.created_at).toLocaleDateString("en-IN")}</p>
    </button>
  );
}

export function MyTryOns() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["my-tryons"], queryFn: () => listMyTryOns() });
  const [open, setOpen] = useState<TryOnRecord | null>(null);
  const photo = useImage(open?.id ?? "", "photo", !!open);
  const result = useImage(open?.id ?? "", "result", !!open);

  const remove = async (t: TryOnRecord) => {
    try {
      await deleteTryOn({ data: { id: t.id } });
      setOpen(null);
      toast.success("Try-on deleted");
      qc.invalidateQueries({ queryKey: ["my-tryons"] });
    } catch {
      toast.error("Couldn't delete that try-on");
    }
  };

  if (isLoading) return <div className="shimmer h-64 bg-muted" />;
  if (!data?.length)
    return <p className="text-muted-foreground">No try-ons yet. Open any piece marked “AI Try-On ready” and tap <span className="text-foreground">Try it on</span>.</p>;
  return (
    <>
      <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4">{data.map((t) => <Tile key={t.id} t={t} onOpen={() => setOpen(t)} />)}</div>
      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/60 p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(null)}>
            <motion.div onClick={(e) => e.stopPropagation()} initial={{ scale: 0.96 }} animate={{ scale: 1 }} className="flex h-[85vh] w-full max-w-lg flex-col bg-background">
              <div className="flex items-center justify-between border-b p-4"><p className="font-display text-xl">{open.productName}</p><button aria-label="Close" onClick={() => setOpen(null)}><X className="h-5 w-5" /></button></div>
              {photo.data && result.data ? <CompareSlider before={photo.data} after={result.data} /> : <div className="shimmer flex-1" />}
              <div className="flex gap-2 p-3">
                <button onClick={() => remove(open)} className="flex items-center gap-1.5 border px-3 py-2 text-xs font-semibold hover:border-primary hover:text-primary"><Trash2 className="h-3.5 w-3.5" /> Delete</button>
                <Link to="/product/$slug" params={{ slug: open.productSlug }} className="ml-auto bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground">Choose size & add to bag</Link>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
