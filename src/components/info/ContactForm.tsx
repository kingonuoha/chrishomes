"use client";

import { Send } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { PaymentErrorBanner } from "@/components/payment/PaymentErrorBanner";
import { usePaymentError } from "@/components/payment/payment-error-provider";
import { cn } from "@/lib/utils";

const ERROR_TITLE = "Message not sent";
const ERROR_MESSAGE = "An error occurred. Please try again later.";

const SUBJECTS = [
  "General enquiry",
  "Buying a property",
  "Renting a property",
  "Listing a property",
  "Report a listing",
  "Something else",
] as const;

type FieldKey = "name" | "email" | "subject" | "message";
type FieldErrors = Partial<Record<FieldKey, string>>;

const FIELD: Record<FieldKey, string> = {
  name: "contact-name",
  email: "contact-email",
  subject: "contact-subject",
  message: "contact-message",
};

const LABEL = "block text-[13px] font-semibold text-foreground";
const INPUT =
  "mt-1.5 h-11 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/30";

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

export interface ContactFormProps {
  className?: string;
}

/**
 * Contact form shell. Nothing is posted or stored: a valid submit shows the
 * locked static error banner and dialog (`D-007` action pattern).
 */
export function ContactForm({ className }: ContactFormProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [showError, setShowError] = useState(false);
  const { openPaymentError } = usePaymentError();

  const clearError = (key: FieldKey) =>
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });

  const validate = (): boolean => {
    const next: FieldErrors = {};
    if (!name.trim()) next.name = "Enter your name.";
    if (!email.trim()) {
      next.email = "Enter your email address.";
    } else if (!isValidEmail(email)) {
      next.email = "Enter a valid email address.";
    }
    if (!subject) next.subject = "Choose a subject.";
    if (!message.trim()) next.message = "Write a message.";
    setErrors(next);

    const firstError = (Object.keys(next) as FieldKey[])[0];
    if (firstError) document.getElementById(FIELD[firstError])?.focus();

    return firstError === undefined;
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!validate()) return;
    setShowError(true);
    openPaymentError({ title: ERROR_TITLE, description: ERROR_MESSAGE });
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-label="Contact ChrisHomes"
      className={cn("rounded-xl border border-border bg-card p-5 shadow-sm sm:p-6 lg:p-7", className)}
    >
      {showError ? (
        <div className="mb-5">
          <PaymentErrorBanner
            title={ERROR_TITLE}
            description={ERROR_MESSAGE}
            onDismiss={() => setShowError(false)}
            dismissLabel="Dismiss message notice"
          />
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={FIELD.name} className={LABEL}>
            Your name
          </label>
          <input
            id={FIELD.name}
            name="name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              clearError("name");
            }}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? "contact-name-error" : undefined}
            className={INPUT}
            placeholder="Ada Okafor"
          />
          {errors.name ? (
            <p id="contact-name-error" className="mt-1.5 text-xs font-medium text-destructive">
              {errors.name}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor={FIELD.email} className={LABEL}>
            Email address
          </label>
          <input
            id={FIELD.email}
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              clearError("email");
            }}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "contact-email-error" : undefined}
            className={INPUT}
            placeholder="you@example.com"
          />
          {errors.email ? (
            <p id="contact-email-error" className="mt-1.5 text-xs font-medium text-destructive">
              {errors.email}
            </p>
          ) : null}
        </div>
      </div>

      <div className="mt-4">
        <label htmlFor={FIELD.subject} className={LABEL}>
          Subject
        </label>
        <select
          id={FIELD.subject}
          name="subject"
          value={subject}
          onChange={(event) => {
            setSubject(event.target.value);
            clearError("subject");
          }}
          aria-invalid={Boolean(errors.subject)}
          aria-describedby={errors.subject ? "contact-subject-error" : undefined}
          className={cn(INPUT, "cursor-pointer")}
        >
          <option value="">Select a subject</option>
          {SUBJECTS.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        {errors.subject ? (
          <p id="contact-subject-error" className="mt-1.5 text-xs font-medium text-destructive">
            {errors.subject}
          </p>
        ) : null}
      </div>

      <div className="mt-4">
        <label htmlFor={FIELD.message} className={LABEL}>
          Message
        </label>
        <textarea
          id={FIELD.message}
          name="message"
          rows={6}
          maxLength={1200}
          value={message}
          onChange={(event) => {
            setMessage(event.target.value);
            clearError("message");
          }}
          aria-invalid={Boolean(errors.message)}
          aria-describedby={errors.message ? "contact-message-error" : undefined}
          className="mt-1.5 w-full rounded-lg border border-border bg-card px-3 py-2.5 text-sm leading-[1.6] text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
          placeholder="Tell us what you need help with."
        />
        {errors.message ? (
          <p id="contact-message-error" className="mt-1.5 text-xs font-medium text-destructive">
            {errors.message}
          </p>
        ) : (
          <p className="mt-1.5 text-xs text-muted-foreground">
            <span className="tabular-nums">{message.length}</span>/1200 characters
          </p>
        )}
      </div>

      <div className="mt-5 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-5 text-muted-foreground">
          This form is a preview. Messages are not delivered in this build.
        </p>
        <Button type="submit" size="lg" className="w-full shrink-0 sm:w-auto">
          <Send className="size-4" aria-hidden="true" />
          Send message
        </Button>
      </div>
    </form>
  );
}
