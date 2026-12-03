import { FileText } from "lucide-react";

export interface LegalSection {
  heading: string;
  paragraphs: readonly string[];
}

export interface LegalPageProps {
  eyebrow: string;
  title: string;
  intro: string;
  updated: string;
  sections: readonly LegalSection[];
}

/** Shared simple legal/placeholder policy layout. */
export function LegalPage({ eyebrow, title, intro, updated, sections }: LegalPageProps) {
  return (
    <div className="bg-background">
      <section className="border-b border-border bg-card">
        <div className="container-page py-10 lg:py-14">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">{eyebrow}</p>
          <h1 className="mt-2 font-display text-[2rem] font-bold leading-[1.08] tracking-[-0.025em] text-foreground sm:text-[2.5rem] lg:text-[3rem]">
            {title}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-[1.7] text-muted-foreground lg:text-base">
            {intro}
          </p>
          <p className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <FileText className="size-3.5" aria-hidden="true" />
            Last updated: {updated}
          </p>
        </div>
      </section>

      <div className="container-page py-9 lg:py-12">
        <div className="max-w-3xl space-y-8">
          {sections.map((section, index) => (
            <section key={section.heading}>
              <h2 className="font-display text-xl font-bold text-foreground">
                {index + 1}. {section.heading}
              </h2>
              <div className="mt-2 space-y-3 text-sm leading-[1.75] text-muted-foreground">
                {section.paragraphs.map((paragraph, paragraphIndex) => (
                  <p key={paragraphIndex}>{paragraph}</p>
                ))}
              </div>
            </section>
          ))}

          <p className="rounded-xl border border-border bg-card p-4 text-xs leading-6 text-muted-foreground">
            This page is a plain-language placeholder for the ChrisHomes build. It is not legal
            advice and should be reviewed before the site is used commercially.
          </p>
        </div>
      </div>
    </div>
  );
}
