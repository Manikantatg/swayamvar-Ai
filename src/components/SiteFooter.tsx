import { Link } from "@tanstack/react-router";
import { BrandLogo } from "@/components/BrandLogo";

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden border-t border-gold/40 bg-primary text-primary-foreground">
      <div className="mx-auto max-w-7xl border-b border-gold/25 px-6 py-12 text-center md:py-16"><p className="eyebrow text-gold">The house of celebration</p><p className="mt-4 font-display text-4xl md:text-6xl">Tradition, worn your way.</p></div>
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-16 md:grid-cols-4 md:px-8">
        <div className="md:col-span-2">
          <BrandLogo tone="gold" className="w-64" />
          <p className="mt-4 max-w-sm text-sm text-ink-foreground/70">
            Heirloom menswear for the moments that become memories — sherwanis, bandhgalas and kurtas crafted by hand in India.
          </p>
        </div>
        <div>
          <p className="eyebrow mb-4 text-gold">Shop</p>
          <ul className="space-y-2 text-sm text-ink-foreground/80">
            <li><Link to="/shop" search={{ category: "Sherwani" }} className="link-lux">Sherwanis</Link></li>
            <li><Link to="/shop" search={{ category: "Kurta Set" }} className="link-lux">Kurta Sets</Link></li>
            <li><Link to="/shop" search={{ category: "Bandhgala" }} className="link-lux">Bandhgalas</Link></li>
            <li><Link to="/shop" search={{ category: "Accessories" }} className="link-lux">Accessories</Link></li>
          </ul>
        </div>
        <div>
          <p className="eyebrow mb-4 text-gold">Your Swayamvar</p>
          <ul className="space-y-2 text-sm text-ink-foreground/80">
            <li><Link to="/style-me" className="link-lux">Personal stylist</Link></li>
            <li><Link to="/match-the-bride" className="link-lux">Match the Bride</Link></li>
            <li><Link to="/shop" search={{ tryon: true }} className="link-lux">Virtual fitting room</Link></li>
            <li><Link to="/account" className="link-lux">My account</Link></li>
            <li><Link to="/wishlist" className="link-lux">Saved pieces</Link></li>
          </ul>
        </div>
      </div>
      <div className="gold-rule opacity-40" />
      <p className="py-6 text-center text-xs text-ink-foreground/50">© {new Date().getFullYear()} Swayamvar. All rights reserved.</p>
    </footer>
  );
}
