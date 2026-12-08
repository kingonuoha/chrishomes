import { Building2, Clock3, Mail, MessageCircle, Phone, type LucideIcon } from "lucide-react";
import {
  CONTACT_PLACEHOLDER,
  contactEmails,
  contactHref,
  hasAnyContactValue,
  hasContactValue,
  siteConfig,
} from "@/config/site";
import { cn } from "@/lib/utils";

interface ContactEntry {
  text: string;
  href: string | null;
  external?: boolean;
}

interface ContactRow {
  label: string;
  entries: readonly ContactEntry[];
  icon: LucideIcon;
}

export interface ContactDetailsProps {
  className?: string;
  title?: string;
}

/** Blank-safe company details from `siteConfig` only — never invented (`D-005`). */
export function ContactDetails({ className, title = "Company details" }: ContactDetailsProps) {
  const { contact } = siteConfig;
  const anyPopulated = hasAnyContactValue();
  const emails = contactEmails();

  const allRows: ContactRow[] = [
    {
      label: "Email",
      icon: Mail,
      entries:
        emails.length > 0
          ? emails.map((email) => ({ text: email, href: contactHref("email", email) }))
          : [{ text: "", href: null }],
    },
    {
      label: "Phone",
      icon: Phone,
      entries: [{ text: contact.phone, href: contactHref("phone", contact.phone) }],
    },
    {
      label: "WhatsApp",
      icon: MessageCircle,
      entries: [
        {
          text: contact.whatsapp,
          href: contactHref("whatsapp", contact.whatsapp),
          external: true,
        },
      ],
    },
    { label: "Office", icon: Building2, entries: [{ text: contact.address, href: null }] },
    { label: "Office hours", icon: Clock3, entries: [{ text: contact.officeHours, href: null }] },
  ];

  const rows = anyPopulated
    ? allRows.filter((row) => row.entries.some((entry) => hasContactValue(entry.text)))
    : allRows;

  return (
    <div className={cn("rounded-xl border border-border bg-card p-5 shadow-sm", className)}>
      <h2 className="font-display text-base font-bold text-foreground">{title}</h2>
      <dl className="mt-3 space-y-3">
        {rows.map((row) => {
          const isSet = row.entries.some((entry) => hasContactValue(entry.text));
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
                    "mt-0.5 space-y-0.5 text-sm leading-6 break-words",
                    isSet ? "font-medium text-foreground" : "italic text-muted-foreground",
                  )}
                >
                  {isSet ? (
                    row.entries.map((entry) =>
                      hasContactValue(entry.text) ? (
                        <div key={entry.text}>
                          {entry.href ? (
                            <a
                              href={entry.href}
                              className="text-primary underline-offset-4 hover:underline"
                              {...(entry.external
                                ? { target: "_blank", rel: "noopener noreferrer" }
                                : {})}
                            >
                              {entry.text}
                            </a>
                          ) : (
                            entry.text
                          )}
                        </div>
                      ) : null,
                    )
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
