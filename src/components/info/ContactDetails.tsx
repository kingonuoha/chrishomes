import { Building2, Clock3, Mail, MessageCircle, Phone, type LucideIcon } from "lucide-react";
import {
  CONTACT_PLACEHOLDER,
  contactHref,
  hasAnyContactValue,
  hasContactValue,
  siteConfig,
} from "@/config/site";
import { cn } from "@/lib/utils";

interface ContactRow {
  label: string;
  value: string;
  icon: LucideIcon;
  href: string | null;
  external?: boolean;
}

export interface ContactDetailsProps {
  className?: string;
  title?: string;
}

/** Blank-safe company details from `siteConfig` only — never invented (`D-005`). */
export function ContactDetails({ className, title = "Company details" }: ContactDetailsProps) {
  const { contact } = siteConfig;
  const anyPopulated = hasAnyContactValue();

  const allRows: ContactRow[] = [
    { label: "Email", value: contact.email, icon: Mail, href: contactHref("email", contact.email) },
    { label: "Phone", value: contact.phone, icon: Phone, href: contactHref("phone", contact.phone) },
    {
      label: "WhatsApp",
      value: contact.whatsapp,
      icon: MessageCircle,
      href: contactHref("whatsapp", contact.whatsapp),
      external: true,
    },
    { label: "Office", value: contact.address, icon: Building2, href: null },
    { label: "Office hours", value: contact.officeHours, icon: Clock3, href: null },
  ];

  const rows = anyPopulated ? allRows.filter((row) => hasContactValue(row.value)) : allRows;

  return (
    <div className={cn("rounded-xl border border-border bg-card p-5 shadow-sm", className)}>
      <h2 className="font-display text-base font-bold text-foreground">{title}</h2>
      <dl className="mt-3 space-y-3">
        {rows.map((row) => {
          const isSet = hasContactValue(row.value);
          const Icon = row.icon;

          return (
            <div key={row.label} className="flex items-start gap-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                  {row.label}
                </dt>
                <dd
                  className={cn(
                    "mt-0.5 text-sm leading-6 break-words",
                    isSet ? "font-medium text-foreground" : "italic text-muted-foreground",
                  )}
                >
                  {isSet && row.href ? (
                    <a
                      href={row.href}
                      className="text-primary underline-offset-4 hover:underline"
                      {...(row.external
                        ? { target: "_blank", rel: "noopener noreferrer" }
                        : {})}
                    >
                      {row.value}
                    </a>
                  ) : isSet ? (
                    row.value
                  ) : (
                    CONTACT_PLACEHOLDER
                  )}
                </dd>
              </div>
            </div>
          );
        })}
      </dl>
      {!anyPopulated ? (
        <p className="mt-4 border-t border-border pt-3 text-xs leading-5 text-muted-foreground">
          Company contact details are still being finalised. Fields marked “{CONTACT_PLACEHOLDER}”
          are placeholders and are not clickable links.
        </p>
      ) : null}
    </div>
  );
}
