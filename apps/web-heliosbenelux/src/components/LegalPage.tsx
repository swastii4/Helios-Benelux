import type { Dictionary } from "@/content/dictionary";
import { PageHero } from "./PageHero";

/**
 * Legal page skeleton. Real text comes from the group legal baseline + Helios Benelux addendum (PRD FR-L1).
 * Pages using this are noindex until legal approves the text.
 */
export function LegalPage({ title, sections, notice }: { title: string; sections: string[]; notice: Dictionary["legal"]["draftNotice"] }) {
  return (
    <>
      <PageHero title={title} size="sm" />
      <section className="section">
        <div className="container prose">
          <p className="notice">{notice}</p>
          {sections.map((s, i) => (
            <section key={s}>
              <h2>
                {i + 1}. {s}
              </h2>
              <p className="placeholder-text" aria-hidden="true" />
            </section>
          ))}
        </div>
      </section>
    </>
  );
}
