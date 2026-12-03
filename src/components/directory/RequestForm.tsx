"use client";

import { Loader2, Send } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PaymentErrorBanner } from "@/components/payment/PaymentErrorBanner";
import { usePaymentError } from "@/components/payment/payment-error-provider";
import type { RequestCategory, RequestFormOptions } from "./request-options";

/** Static unbacked-action copy — submissions are never persisted (`D-008`). */
const REQUEST_ERROR_MESSAGE = "An error occurred. Please try again later.";
const REQUEST_ERROR_TITLE = "Request unavailable";

const CONTACT_PREFERENCES = [
  { value: "email", label: "Email" },
  { value: "phone", label: "Phone call" },
  { value: "whatsapp", label: "WhatsApp" },
] as const;

type ContactPreference = (typeof CONTACT_PREFERENCES)[number]["value"];

type FieldKey = "propertyType" | "state" | "budgetMin" | "budgetMax" | "consent";
type FieldErrors = Partial<Record<FieldKey, string>>;

const FIELD_ID: Record<FieldKey, string> = {
  propertyType: "request-property-type",
  state: "request-state",
  budgetMin: "request-budget-min",
  budgetMax: "request-budget-max",
  consent: "request-consent",
};

const LABEL = "block text-[13px] font-semibold text-foreground";
const FIELD =
  "h-11 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/30";
const ERROR_TEXT = "mt-1.5 text-xs font-medium text-destructive";

const NGN = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 0,
});

function digitsOnly(value: string): string {
  return value.replace(/[^\d]/g, "").slice(0, 15);
}

function budgetHint(value: string): string | null {
  if (!value) return null;
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) return null;
  return NGN.format(numeric);
}

export interface RequestFormProps {
  options: RequestFormOptions;
  className?: string;
}

/**
 * Native ChrisHomes property request form (`D-008`). Validates inline, posts to
 * the deterministic `/api/actions/request` handler, then shows the static
 * "An error occurred" banner and dialog. No navigation, no success state.
 */
export function RequestForm({ options, className }: RequestFormProps) {
  const [category, setCategory] = useState<RequestCategory>("buy");
  const [propertyType, setPropertyType] = useState("");
  const [stateSlug, setStateSlug] = useState("");
  const [localitySlug, setLocalitySlug] = useState("");
  const [budgetMin, setBudgetMin] = useState("");
  const [budgetMax, setBudgetMax] = useState("");
  const [bedrooms, setBedrooms] = useState("");
  const [notes, setNotes] = useState("");
  const [contactPreference, setContactPreference] = useState<ContactPreference>("email");
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [showError, setShowError] = useState(false);

  const { openPaymentError } = usePaymentError();

  const propertyTypes = options.propertyTypes[category] ?? [];
  const localities = useMemo(
    () => (stateSlug ? options.localities.filter((item) => item.state === stateSlug) : []),
    [options.localities, stateSlug],
  );
  const minHint = budgetHint(budgetMin);
  const maxHint = budgetHint(budgetMax);

  const clearError = (key: FieldKey) =>
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });

  const validate = (): boolean => {
    const next: FieldErrors = {};

    if (!propertyType) next.propertyType = "Choose a property type.";
    if (!stateSlug) next.state = "Choose a state.";

    if (!budgetMin) {
      next.budgetMin = "Enter your minimum budget.";
    } else if (!/^\d+$/.test(budgetMin) || Number(budgetMin) <= 0) {
      next.budgetMin = "Enter your budget in whole naira.";
    }

    if (budgetMax) {
      if (!/^\d+$/.test(budgetMax) || Number(budgetMax) <= 0) {
        next.budgetMax = "Enter your maximum budget in whole naira.";
      } else if (budgetMin && Number(budgetMax) < Number(budgetMin)) {
        next.budgetMax = "Your maximum budget must be at least the minimum.";
      }
    }

    if (!consent) next.consent = "Please accept the request terms to continue.";

    setErrors(next);

    const firstError = (Object.keys(next) as FieldKey[])[0];
    if (firstError) {
      document.getElementById(FIELD_ID[firstError])?.focus();
    }

    return firstError === undefined;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting || !validate()) return;

    const payload = {
      category,
      propertyType,
      state: stateSlug,
      locality: localitySlug || null,
      budgetMin: Number(budgetMin),
      budgetMax: budgetMax ? Number(budgetMax) : null,
      bedrooms: bedrooms || null,
      notes: notes.trim(),
      contactPreference,
    };

    setSubmitting(true);
    try {
      await fetch("/api/actions/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        cache: "no-store",
      });
    } catch {
      /* The static notice below is the only outcome — nothing is saved. */
    } finally {
      setSubmitting(false);
    }

    setShowError(true);
    openPaymentError({ title: "Action Unavailable", description: REQUEST_ERROR_MESSAGE });
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-busy={submitting}
      aria-label="Property request form"
      className={cn("rounded-xl border border-border bg-card p-4 shadow-sm sm:p-6 lg:p-8", className)}
    >
      {showError ? (
        <div className="mb-5">
          <PaymentErrorBanner
            title={REQUEST_ERROR_TITLE}
            description={REQUEST_ERROR_MESSAGE}
            onDismiss={() => setShowError(false)}
            dismissLabel="Dismiss notice"
          />
        </div>
      ) : null}

      <fieldset>
        <legend className={LABEL}>Category</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {options.categories.map((option) => (
            <label key={option.value} className="relative cursor-pointer">
              <input
                type="radio"
                name="category"
                value={option.value}
                checked={category === option.value}
                onChange={() => {
                  setCategory(option.value);
                  setPropertyType("");
                  clearError("propertyType");
                }}
                className="peer sr-only"
              />
              <span className="flex h-full flex-col gap-0.5 rounded-lg border border-border bg-card px-3 py-2.5 transition-colors peer-checked:border-primary peer-checked:bg-primary-soft peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background">
                <span className="text-sm font-semibold text-foreground">{option.label}</span>
                <span
                  className={cn(
                    "text-xs",
                    category === option.value
                      ? "text-primary-soft-foreground"
                      : "text-muted-foreground",
                  )}
                >
                  {option.hint}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={FIELD_ID.propertyType} className={LABEL}>
            Property type
          </label>
          <select
            id={FIELD_ID.propertyType}
            value={propertyType}
            onChange={(event) => {
              setPropertyType(event.target.value);
              clearError("propertyType");
            }}
            aria-invalid={Boolean(errors.propertyType)}
            aria-describedby={errors.propertyType ? "request-property-type-error" : undefined}
            className={cn(FIELD, "mt-1.5 cursor-pointer")}
          >
            <option value="">Select property type</option>
            {propertyTypes.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {errors.propertyType ? (
            <p id="request-property-type-error" className={ERROR_TEXT}>
              {errors.propertyType}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="request-bedrooms" className={LABEL}>
            Bedrooms <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <select
            id="request-bedrooms"
            value={bedrooms}
            onChange={(event) => setBedrooms(event.target.value)}
            className={cn(FIELD, "mt-1.5 cursor-pointer")}
          >
            <option value="">Any</option>
            {[1, 2, 3, 4, 5].map((value) => (
              <option key={value} value={String(value)}>
                {value} bedroom{value === 1 ? "" : "s"}
              </option>
            ))}
            <option value="6+">6 or more</option>
          </select>
        </div>

        <div>
          <label htmlFor={FIELD_ID.state} className={LABEL}>
            State
          </label>
          <select
            id={FIELD_ID.state}
            value={stateSlug}
            onChange={(event) => {
              setStateSlug(event.target.value);
              setLocalitySlug("");
              clearError("state");
            }}
            aria-invalid={Boolean(errors.state)}
            aria-describedby={errors.state ? "request-state-error" : undefined}
            className={cn(FIELD, "mt-1.5 cursor-pointer")}
          >
            <option value="">Select state</option>
            {options.states.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {errors.state ? (
            <p id="request-state-error" className={ERROR_TEXT}>
              {errors.state}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="request-locality" className={LABEL}>
            Locality <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <select
            id="request-locality"
            value={localitySlug}
            onChange={(event) => setLocalitySlug(event.target.value)}
            disabled={!stateSlug}
            className={cn(FIELD, "mt-1.5 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60")}
          >
            <option value="">{stateSlug ? "Any locality" : "Select a state first"}</option>
            {localities.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={FIELD_ID.budgetMin} className={LABEL}>
            Minimum budget
          </label>
          <div className="relative mt-1.5">
            <span
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground"
              aria-hidden="true"
            >
              ₦
            </span>
            <input
              id={FIELD_ID.budgetMin}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={budgetMin}
              onChange={(event) => {
                setBudgetMin(digitsOnly(event.target.value));
                clearError("budgetMin");
              }}
              aria-invalid={Boolean(errors.budgetMin)}
              aria-describedby={errors.budgetMin ? "request-budget-min-error" : undefined}
              placeholder="25,000,000"
              className={cn(FIELD, "pl-7")}
            />
          </div>
          {errors.budgetMin ? (
            <p id="request-budget-min-error" className={ERROR_TEXT}>
              {errors.budgetMin}
            </p>
          ) : minHint ? (
            <p className="mt-1.5 text-xs text-muted-foreground">{minHint}</p>
          ) : null}
        </div>

        <div>
          <label htmlFor={FIELD_ID.budgetMax} className={LABEL}>
            Maximum budget <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <div className="relative mt-1.5">
            <span
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground"
              aria-hidden="true"
            >
              ₦
            </span>
            <input
              id={FIELD_ID.budgetMax}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={budgetMax}
              onChange={(event) => {
                setBudgetMax(digitsOnly(event.target.value));
                clearError("budgetMax");
              }}
              aria-invalid={Boolean(errors.budgetMax)}
              aria-describedby={errors.budgetMax ? "request-budget-max-error" : undefined}
              placeholder="40,000,000"
              className={cn(FIELD, "pl-7")}
            />
          </div>
          {errors.budgetMax ? (
            <p id="request-budget-max-error" className={ERROR_TEXT}>
              {errors.budgetMax}
            </p>
          ) : maxHint ? (
            <p className="mt-1.5 text-xs text-muted-foreground">{maxHint}</p>
          ) : null}
        </div>
      </div>

      <div className="mt-5">
        <label htmlFor="request-notes" className={LABEL}>
          Notes <span className="font-normal text-muted-foreground">(optional)</span>
        </label>
        <textarea
          id="request-notes"
          rows={4}
          maxLength={800}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Tell companies about the home you want — preferred estate, must-have features, move-in date."
          className="mt-1.5 w-full rounded-lg border border-border bg-card px-3 py-2.5 text-sm leading-[1.6] text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
        />
        <p className="mt-1.5 text-xs text-muted-foreground">
          <span className="tnum">{notes.length}</span>/800 characters
        </p>
      </div>

      <fieldset className="mt-5">
        <legend className={LABEL}>Preferred contact</legend>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {CONTACT_PREFERENCES.map((option) => (
            <label key={option.value} className="cursor-pointer">
              <input
                type="radio"
                name="contactPreference"
                value={option.value}
                checked={contactPreference === option.value}
                onChange={() => setContactPreference(option.value)}
                className="peer sr-only"
              />
              <span className="inline-flex h-9 items-center rounded-full border border-border bg-card px-4 text-[13px] font-medium text-foreground transition-colors peer-checked:border-primary peer-checked:bg-primary-soft peer-checked:text-primary-soft-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background">
                {option.label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="mt-5 border-t border-border pt-4">
        <label htmlFor={FIELD_ID.consent} className="flex cursor-pointer items-start gap-3">
          <input
            id={FIELD_ID.consent}
            type="checkbox"
            checked={consent}
            onChange={(event) => {
              setConsent(event.target.checked);
              clearError("consent");
            }}
            aria-invalid={Boolean(errors.consent)}
            aria-describedby={errors.consent ? "request-consent-error" : undefined}
            className="mt-0.5 size-4 shrink-0 accent-primary"
          />
          <span className="text-[13px] leading-[1.55] text-muted-foreground">
            I agree that ChrisHomes may share this brief with matching estate agents and property
            developers.
          </span>
        </label>
        {errors.consent ? (
          <p id="request-consent-error" className={cn(ERROR_TEXT, "ml-7")}>
            {errors.consent}
          </p>
        ) : null}
      </div>

      <div className="mt-6 flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-[1.5] text-muted-foreground">
          Posting a request is free. ChrisHomes never asks buyers or renters for payment.
        </p>
        <Button type="submit" size="lg" disabled={submitting} className="w-full shrink-0 sm:w-auto">
          {submitting ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="size-4" aria-hidden="true" />
          )}
          {submitting ? "Submitting…" : "Post request"}
        </Button>
      </div>
    </form>
  );
}
