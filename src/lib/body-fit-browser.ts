import { garmentStretch, spanAt } from "./body-fit";

function load(src: string) {
  return new Promise<HTMLImageElement>((ok, bad) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = bad; i.src = src; });
}

/** Belly silhouette width / shoulder-joint width, measured locally with MediaPipe. Null if unsure. */
export async function measureBodyRatio(photo: string): Promise<number | null> {
  try {
    const { FilesetResolver, PoseLandmarker } = await import("@mediapipe/tasks-vision");
    const files = await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.32/wasm");
    const model = await PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: "/models/pose_landmarker_lite.task" }, runningMode: "IMAGE", numPoses: 1, outputSegmentationMasks: true });
    const img = await load(photo);
    const res = model.detect(img);
    const pts = res.landmarks[0];
    const mask = res.segmentationMasks?.[0];
    let ratio: number | null = null;
    if (pts && mask) {
      const W = mask.width, H = mask.height, data = mask.getAsFloat32Array();
      const [ls, rs, lh, rh] = [pts[11], pts[12], pts[23], pts[24]];
      if (ls && rs && lh && rh) {
        const shoulder = Math.hypot((rs.x - ls.x) * W, (rs.y - ls.y) * H);
        const sy = (ls.y + rs.y) / 2, hy = (lh.y + rh.y) / 2;
        const cx = ((lh.x + rh.x) / 2) * W;
        // Widest belly row between 55% and 95% of the shoulder→hip distance.
        let belly = 0;
        for (let t = 0.55; t <= 0.95; t += 0.05) belly = Math.max(belly, spanAt(data, W, Math.round((sy + (hy - sy) * t) * H), cx));
        if (shoulder > 20 && belly > 0) ratio = belly / shoulder;
      }
    }
    mask?.close();
    model.close();
    return ratio;
  } catch {
    return null;
  }
}

/** Return the garment picture widened to the wearer's build (JPEG data URL). */
export async function fitGarmentToBody(garmentSrc: string, photo: string): Promise<{ garment: string; stretch: number }> {
  const stretch = garmentStretch(await measureBodyRatio(photo));
  const g = await load(garmentSrc);
  const w = Math.round(g.width * stretch), pad = Math.round(g.width * 0.05);
  const c = document.createElement("canvas");
  c.width = w + pad * 2; c.height = g.height;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Outfit processing is unavailable");
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(g, pad, 0, w, g.height);
  return { garment: c.toDataURL("image/jpeg", 0.92), stretch };
}
