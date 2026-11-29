import { describe, expect, it } from 'vitest';
import { garmentPlacement, type PosePoint } from './live-pose';
describe('live camera alignment', () => {
  const points = (): PosePoint[] => {
    const p = Array.from({length: 25}, () => ({x: 0, y: 0, visibility: 1}));
    p[11] = {x: .65, y: .3, visibility: 1}; p[12] = {x: .35, y: .3, visibility: 1};
    p[23] = {x: .6, y: .6, visibility: 1}; p[24] = {x: .4, y: .6, visibility: 1}; return p;
  };
  it('centers the garment on visible shoulders', () => {
    expect(garmentPlacement(points(), 1000, 1000)?.x).toBe(500);
  });
  it('hides the garment when the torso is not visible', () => {
    const p = points(); p[23] = {x: .6, y: .6, visibility: .2};
    expect(garmentPlacement(p, 1000, 1000)).toBeNull();
  });
});