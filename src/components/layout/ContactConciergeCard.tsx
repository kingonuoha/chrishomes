import Image from "next/image";
import { Clock3, Mail, MessageCircle, Phone, X } from "lucide-react";
import { contactEmails, contactHref, hasContactValue, siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";

export interface ContactConciergeCardProps {
  className?: string;
  heading?: string;
  onClose?: () => void;
}

const LINK_ROW_CLASS =
  "inline-flex items-center gap-2.5 text-sm font-medium text-forest-foreground/95 transition-colors hover:text-forest-foreground hover:underline underline-offset-4 break-all";

/**
 * Direct ChrisHomes support card modeled on the portrait concierge layout,
 * styled in the Emerald/Forest brand tokens (`D-004`, `D-005`).
 */
export function ContactConciergeCard({
  className,
  heading = "Hello, can we help you with anything?",
  onClose,
}: ContactConciergeCardProps) {
  const { contact } = siteConfig;
  const phoneHref = contactHref("phone", contact.phone);
  const emails = contactEmails();
  const whatsappHref = contactHref("whatsapp", contact.whatsapp);
  const hasHours = hasContactValue(contact.officeHours);

  return (
    <section
      aria-label="ChrisHomes direct contact"
      className={cn(
        "relative rounded-2xl border border-forest-foreground/15 bg-forest p-5 text-forest-foreground shadow-lg sm:p-6",
        className,
      )}
    >
      {onClose ? (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close contact card"
          className="absolute right-3 top-3 grid size-8 place-items-center rounded-full text-forest-muted transition-colors hover:bg-forest-foreground/10 hover:text-forest-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-foreground/60"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      ) : null}

      <div className="flex items-center justify-between gap-4">
        <div className={cn("min-w-0 flex-1 space-y-3", onClose ? "pr-6" : null)}>
          <h2 className="font-display text-base font-bold leading-snug text-forest-foreground sm:text-lg">
            {heading}
          </h2>

          <ul className="space-y-2.5">
            {phoneHref ? (
              <li>
                <a href={phoneHref} className={LINK_ROW_CLASS}>
                  <Phone className="size-4 shrink-0 text-forest-muted" aria-hidden="true" />
                  <span className="tnum">{contact.phone}</span>
                </a>
              </li>
            ) : null}

            {emails.map((email) => {
              const href = contactHref("email", email);
              return href ? (
                <li key={email}>
                  <a href={href} className={LINK_ROW_CLASS}>
                    <Mail className="size-4 shrink-0 text-forest-muted" aria-hidden="true" />
                    <span>{email}</span>
                  </a>
                </li>
              ) : null;
            })}

            {whatsappHref ? (
              <li>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={LINK_ROW_CLASS}
                >
                  <MessageCircle
                    className="size-4 shrink-0 text-forest-muted"
                    aria-hidden="true"
                  />
                  <span>WhatsApp</span>
                </a>
              </li>
            ) : null}
          </ul>

          {hasHours ? (
            <p className="flex items-center gap-2 pt-0.5 text-xs text-forest-muted">
              <Clock3 className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{contact.officeHours}</span>
            </p>
          ) : null}
        </div>

        <Image
          src="/images/contact-avatar.jpg"
          alt="ChrisHomes support"
          width={96}
          height={96}
          className="size-20 shrink-0 rounded-full object-cover object-[50%_38%] ring-2 ring-forest-foreground/20 sm:size-24"
        />
      </div>
    </section>
  );
}
