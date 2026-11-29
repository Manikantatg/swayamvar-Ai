/** Animates a copy of an image flying into the header bag icon. */
export function flyToBag(src: string, from: Element | null) {
  if (typeof window === "undefined" || !from) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const target = document.querySelector("[data-bag-icon]");
  if (!target) return;
  const a = from.getBoundingClientRect();
  const b = target.getBoundingClientRect();
  const img = document.createElement("img");
  img.src = src;
  img.alt = "";
  const size = Math.min(a.width, 160);
  Object.assign(img.style, {
    position: "fixed", left: `${a.left + a.width / 2 - size / 2}px`, top: `${a.top + a.height / 2 - size * 0.66}px`,
    width: `${size}px`, height: `${size * 1.33}px`, objectFit: "cover", zIndex: "9999", pointerEvents: "none",
    borderRadius: "4px", boxShadow: "0 20px 40px -12px rgb(0 0 0 / 0.35)",
  });
  document.body.appendChild(img);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2 - size * 0.16);
  img
    .animate(
      [
        { transform: "translate(0,0) scale(1)", opacity: 1 },
        { transform: `translate(${dx * 0.6}px, ${dy * 0.3 - 60}px) scale(0.5)`, opacity: 0.9, offset: 0.6 },
        { transform: `translate(${dx}px, ${dy}px) scale(0.08)`, opacity: 0.2 },
      ],
      { duration: 800, easing: "cubic-bezier(0.22,1,0.36,1)" },
    )
    .finished.finally(() => {
      img.remove();
      target.animate([{ transform: "scale(1)" }, { transform: "scale(1.35)" }, { transform: "scale(1)" }], { duration: 400 });
    });
}
