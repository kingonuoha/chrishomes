import {
  Building2,
  GraduationCap,
  Info,
  Moon,
  ShoppingBag,
  Sparkles,
  Sun,
  type LucideIcon,
} from "lucide-react";
import type { AreaGuideDetail } from "@/types/property";
import { cn } from "@/lib/utils";

const SECTION_ICONS: readonly { pattern: RegExp; icon: LucideIcon }[] = [
  { pattern: /fact|history|heritage/i, icon: Sparkles },
  { pattern: /leisure|shopping|dining|entertainment/i, icon: ShoppingBag },
  { pattern: /estate|property|residential/i, icon: Building2 },
  { pattern: /night|evening/i, icon: Moon },
  { pattern: /school|education|university/i, icon: GraduationCap },
  { pattern: /day|daytime|daily/i, icon: Sun },
];

function sectionIcon(title: string): LucideIcon {
  return SECTION_ICONS.find((item) => item.pattern.test(title))?.icon ?? Info;
}

export interface GuideSectionsProps {
  sections: AreaGuideDetail["sections"];
  className?: string;
}

/** Editorial area notes in a responsive two-column card grid, in parsed order. */
export function GuideSections({ sections, className }: GuideSectionsProps) {
  const visible = sections.filter(
    (section) => section.title.trim().length > 0 && section.body.trim().length > 0,
  );
  if (visible.length === 0) return null;

  return (
    <div className={cn("grid gap-4 sm:grid-cols-2", className)}>
      {visible.map((section, index) => {
        const Icon = sectionIcon(section.title);

        return (
          <section
            key={`${section.title}-${index}`}
            className="rounded-xl border border-border bg-card p-5 shadow-sm"
          >
            <h2 className="flex items-start gap-2.5 font-display text-base font-bold text-foreground">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary-soft-foreground">
                <Icon className="size-4" aria-hidden="true" />
              </span>
              {section.title}
            </h2>
            <p className="mt-3 text-sm leading-[1.75] text-muted-foreground whitespace-pre-line">
              {section.body}
            </p>
          </section>
        );
      })}
    </div>
  );
}
