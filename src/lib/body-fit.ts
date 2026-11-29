/**
 * Google Try-On redraws the body to follow the garment picture's cut, so a slim
 * flat-lay makes a fuller wearer look slimmer. We widen the garment picture to
 * match the wearer's build before sending it.
 *
 * bodyRatio = width of the body silhouette at the belly / distance between shoulder joints.
 */
export const SLIM_BODY_RATIO = 0.95;
export const MAX_GARMENT_STRETCH = 1.6;

export function garmentStretch(bodyRatio: number | null | undefined): number {
  if (!bodyRatio || !Number.isFinite(bodyRatio) || bodyRatio <= 0) return 1;
  const s = bodyRatio / SLIM_BODY_RATIO;
  return Math.round(Math.min(MAX_GARMENT_STRETCH, Math.max(1, s)) * 100) / 100;
}

/** Width of the contiguous "person" run in one mask row that contains centerX. */
export function spanAt(mask: ArrayLike<number>, width: number, row: number, centerX: number, threshold = 0.5): number {
  const base = row * width;
  let cx = Math.round(centerX);
  if (cx < 0 || cx >= width || (mask[base + cx] ?? 0) < threshold) return 0;
  let l = cx, r = cx;
  while (l > 0 && (mask[base + l - 1] ?? 0) >= threshold) l--;
  while (r < width - 1 && (mask[base + r + 1] ?? 0) >= threshold) r++;
  return r - l + 1;
}
