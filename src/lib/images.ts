import hero from "@/assets/hero.jpg";
import sherwaniMaroonAsset from "@/assets/garment-maroon.jpg.asset.json";
import sherwaniNavyAsset from "@/assets/garment-navy.jpg.asset.json";
import kurtaIvoryAsset from "@/assets/garment-ivory.jpg.asset.json";
import kurtaSageAsset from "@/assets/garment-sage.jpg.asset.json";
import bandhgalaAsset from "@/assets/garment-black.jpg.asset.json";
import indowestern from "@/assets/p-indowestern-emerald.jpg";
import accessories from "@/assets/p-accessories.jpg";
import craft from "@/assets/craft.jpg";
import tryonBefore from "@/assets/tryon-before.jpg";
import tryonAfter from "@/assets/tryon-after.jpg";
import womenSaree from "@/assets/p-women-maroon-saree.jpg";
import womenLehenga from "@/assets/p-women-ivory-lehenga.jpg";
import mayurEditorial from "@/assets/mayur-ivory-editorial.png.asset.json";
import mayurGarment from "@/assets/mayur-ivory-garment.jpg.asset.json";

const sherwaniMaroon = sherwaniMaroonAsset.url;
const sherwaniNavy = sherwaniNavyAsset.url;
const kurtaIvory = kurtaIvoryAsset.url;
const kurtaSage = kurtaSageAsset.url;
const bandhgala = bandhgalaAsset.url;

const map = {
  hero,
  "sherwani-maroon": sherwaniMaroon,
  "sherwani-navy": sherwaniNavy,
  "kurta-ivory": kurtaIvory,
  "kurta-sage": kurtaSage,
  "bandhgala-black": bandhgala,
  "indowestern-emerald": indowestern,
  accessories,
  craft,
  "tryon-before": tryonBefore,
  "tryon-after": tryonAfter,
  "women-maroon-saree": womenSaree,
  "women-ivory-lehenga": womenLehenga,
  "mayur-ivory-jacket": mayurEditorial.url,
} as const;

const garmentReferences: Record<string, string> = {
  "mayur-ivory-jacket": mayurGarment.url,
};

export function productImage(key: string) {
  return (map as Record<string, string>)[key] ?? sherwaniMaroon;
}

export function tryOnImage(key: string) {
  // Paired references depict the same outfit without the editorial surroundings.
  return garmentReferences[key] ?? productImage(key);
}

export const images = map;
