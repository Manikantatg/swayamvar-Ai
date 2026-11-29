import maroon from "@/assets/swayamvar-logo-clear.png.asset.json";
import gold from "@/assets/swayamvar-logo-gold.png.asset.json";

/** Transparent logo: maroon on light surfaces, gold on dark/velvet surfaces. */
export function BrandLogo({ className = "", tone = "maroon" }: { className?: string; tone?: "maroon" | "gold" }) {
  return <img src={(tone === "gold" ? gold : maroon).url} alt="The Swayamvar — Designer Men’s Ethnic Wear" width={476} height={211} className={`brand-logo ${className}`} />;
}
