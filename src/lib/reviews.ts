// Product reviews: summary and Google structured data. Pure, tested.
export type Review = { id: string; productId: string; uid: string; name: string; rating: number; title: string; body: string; fit: "true" | "slim" | "relaxed" | ""; created_at: string };

export const clampRating = (n: unknown) => Math.max(1, Math.min(5, Math.round(Number(n) || 0)));

export function summarize(reviews: Pick<Review, "rating">[]) {
  const count = reviews.length;
  const avg = count ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / count) * 10) / 10 : 0;
  return { count, avg };
}

/** schema.org Product JSON-LD so Google can show stars, price and stock. Ratings are only included when real reviews exist. */
export function productJsonLd(p: { name: string; description: string; sku: string; price: number; inStock: boolean; image?: string; url: string }, reviews: Review[]) {
  const { count, avg } = summarize(reviews);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: p.description,
    sku: p.sku,
    brand: { "@type": "Brand", name: "Swayamvar" },
    ...(p.image ? { image: p.image } : {}),
    ...(p.price > 0 ? { offers: { "@type": "Offer", url: p.url, priceCurrency: "INR", price: p.price, availability: p.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock" } } : {}),
    ...(count
      ? {
          aggregateRating: { "@type": "AggregateRating", ratingValue: avg, reviewCount: count, bestRating: 5, worstRating: 1 },
          review: reviews.slice(0, 10).map((r) => ({
            "@type": "Review",
            author: { "@type": "Person", name: r.name || "Swayamvar shopper" },
            datePublished: r.created_at.slice(0, 10),
            reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5 },
            name: r.title,
            reviewBody: r.body,
          })),
        }
      : {}),
  };
}
