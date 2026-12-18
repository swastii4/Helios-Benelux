import { Circuit } from "./Circuit";

/**
 * Calm animated background, ported from the 21st.dev backgrounds into the site's own CSS (no Tailwind).
 *
 * Base (unchanged): three soft light fields in the logo's colours (coral, amber, blue) drift very slowly
 * over a white ground, under a breathing warm wash.
 * Over it, lightly and slowly moving, the two pasted components:
 *   - "soft yellow glow": a #FFF991 radial glow, multiplied, wandering on a 30 s cycle;
 *   - "white sphere grid": a 32 px grid that pans one cell every 40 s, with a sphere of light at its
 *     centre (logo blue instead of the snippet's purple) that swells and drifts.
 *
 *   variant "hero"   homepage hero: fullest glow, with grid
 *   variant "soft"   inner page heroes and light bands: quieter glow
 *   variant "night"  on navy (process band, footer): the base fields only, dimmed for a dark ground
 *
 * Decorative only (aria-hidden); everything stops under prefers-reduced-motion. The parent must be
 * positioned with isolation: isolate (the layer sits at z-index -1).
 */
export function GlowBackground({ variant = "soft", grid = variant !== "night" }: { variant?: "hero" | "soft" | "night"; grid?: boolean }) {
  // On the light page the site-wide backdrop (SiteBackdrop) already carries the logo colours, so a hero
  // adds the circuit-trace field (Circuit) instead of more colour fields. Cards (grid off) and the
  // navy footer keep their own light.
  if (variant !== "night" && grid) {
    return (
      <div className={`glow-bg glow-bg--frame glow-bg--${variant}`} aria-hidden="true">
        <Circuit variant={variant === "hero" ? "hero" : "page"} />
      </div>
    );
  }
  return (
    <div className={`glow-bg glow-bg--${variant}`} aria-hidden="true">
      <span className="glow-bg__wash" />
      <span className="glow-bg__orb glow-bg__orb--coral" />
      <span className="glow-bg__orb glow-bg__orb--amber" />
      <span className="glow-bg__orb glow-bg__orb--blue" />
      {variant !== "night" && <span className="glow-bg__halo" />}
      {grid && <span className="glow-bg__sphere" />}
    </div>
  );
}

export default GlowBackground;
