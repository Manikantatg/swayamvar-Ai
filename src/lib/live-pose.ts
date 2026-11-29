export type PosePoint = { x: number; y: number; visibility?: number };
export function garmentPlacement(points: PosePoint[], width: number, height: number) {
  const left = points[11], right = points[12], hipL = points[23], hipR = points[24];
  if (!left || !right || !hipL || !hipR || [left, right, hipL, hipR].some(p => (p.visibility ?? 0) < 0.6)) return null;
  const shoulder = Math.hypot((right.x - left.x) * width, (right.y - left.y) * height);
  const torso = Math.abs(((hipL.y + hipR.y) - (left.y + right.y)) * height / 2);
  if (shoulder < 30 || torso < 40) return null;
  return { x: (left.x + right.x) * width / 2, y: (left.y + right.y) * height / 2 - torso * 0.4,
    width: shoulder * 2.1, height: torso * 2.65,
    angle: Math.atan2((left.y - right.y) * height, (left.x - right.x) * width) };
}