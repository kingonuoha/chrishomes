import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface FaqItem {
  question: string;
  answer: string;
}

export interface FaqAccordionProps {
  items: readonly FaqItem[];
  /** Index of the item rendered open on first paint. */
  defaultOpenIndex?: number;
  className?: string;
}

function itemId(question: string, index: number): string {
  const slug = question
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${slug || "question"}-${index}`;
}

/**
 * Native `<details>` accordions: keyboard accessible with no client bundle.
 * Answers are plain text from the live FAQ table or the static ChrisHomes set.
 */
export function FaqAccordion({ items, defaultOpenIndex = -1, className }: FaqAccordionProps) {
  return (
    <div className={cn("divide-y divide-border overflow-hidden rounded-xl border border-border bg-card", className)}>
      {items.map((item, index) => {
        const id = itemId(item.question, index);

        return (
          <details
            key={id}
            open={index === defaultOpenIndex}
            className="group scroll-mt-28 px-4 sm:px-5"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-left text-sm font-semibold text-foreground [&::-webkit-details-marker]:hidden">
              <span>{item.question}</span>
              <ChevronDown
                className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <p className="pb-5 text-sm leading-[1.7] text-muted-foreground whitespace-pre-line">
              {item.answer}
            </p>
          </details>
        );
      })}
    </div>
  );
}
