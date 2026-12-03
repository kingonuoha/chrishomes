import { ClipboardList, Handshake, Users, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface HowItWorksStep {
  title: string;
  description: string;
  icon: LucideIcon;
}

const DEFAULT_STEPS: readonly HowItWorksStep[] = [
  {
    icon: ClipboardList,
    title: "Describe what you need",
    description:
      "Pick buy, rent or short let, then add the property type, state, locality and the budget you have in mind.",
  },
  {
    icon: Users,
    title: "Companies match your brief",
    description:
      "Estate agents and property developers compare your request with the homes and estates they are marketing.",
  },
  {
    icon: Handshake,
    title: "Shortlist and connect",
    description:
      "Review the responses, compare the options and deal directly with the company you choose.",
  },
];

export interface HowItWorksStepsProps {
  steps?: readonly HowItWorksStep[];
  className?: string;
}

export function HowItWorksSteps({ steps = DEFAULT_STEPS, className }: HowItWorksStepsProps) {
  return (
    <ol className={cn("grid gap-4 sm:grid-cols-3", className)}>
      {steps.map((step, index) => {
        const Icon = step.icon;
        return (
          <li
            key={step.title}
            className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5 shadow-sm"
          >
            <span className="grid size-10 place-items-center rounded-full bg-primary-soft text-primary-soft-foreground">
              <Icon className="size-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                Step {index + 1}
              </p>
              <h3 className="mt-1 text-[15px] font-semibold text-foreground">{step.title}</h3>
              <p className="mt-1.5 text-[13px] leading-[1.55] text-muted-foreground">
                {step.description}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
