"use client";

import { Camera, Loader2, Send } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import type { RequestFormOptions } from "@/components/directory/request-options";
import { PaymentErrorBanner } from "@/components/payment/PaymentErrorBanner";
import { usePaymentError } from "@/components/payment/payment-error-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const ERROR_TITLE = "Listing not published";
const ERROR_MESSAGE = "An error occurred. Please try again later.";

const LABEL = "block text-[13px] font-semibold text-foreground";
const FIELD =
  "mt-1.5 h-11 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/30";
const ERROR_TEXT = "mt-1.5 text-xs font-medium text-destructive";

type FieldKey = "propertyType" | "state" | "price" | "description";
type FieldErrors = Partial<Record<FieldKey, string>>;

const FIELD_ID: Record<FieldKey, string> = {
  propertyType: "post-property-type",
  state: "post-property-state",
  price: "post-property-price",
  description: "post-property-description",
};

const NGN = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 0,
});

function digitsOnly(value: string): string {
  return value.replace(/[^\d]/g, "").slice(0, 15);
}

export interface PostPropertyFormProps {
  options: RequestFormOptions;
  className?: string;
}

/**
 * Sectioned listing shell. No upload, no persistence, no navigation: a valid
 * submit shows the static error banner and dialog.
 */
export function PostPropertyForm({ options, className }: PostPropertyFormProps) {
  const [category, setCategory] = useState<string>("buy");
  const [propertyType, setPropertyType] = useState("");
  const [stateSlug, setStateSlug] = useState("");
  const [localitySlug, setLocalitySlug] = useState("");
  const [price, setPrice] = useState("");
  const [bedrooms, setBedrooms] = useState("");
  const [bathrooms, setBathrooms] = useState("");
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [showError, setShowError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const { openPaymentError } = usePaymentError();

  const propertyTypes = options.propertyTypes[category as keyof typeof options.propertyTypes] ?? [];
  const localities = useMemo(
    () => (stateSlug ? options.localities.filter((item) => item.state === stateSlug) : []),
    [options.localities, stateSlug],
  );
  const priceHint = price ? NGN.format(Number(price)) : null;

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
    if (!price || Number(price) <= 0) next.price = "Enter an asking price in whole naira.";
    if (description.trim().length < 20) {
      next.description = "Write at least 20 characters describing the property.";
    }
    setErrors(next);

    const firstError = (Object.keys(next) as FieldKey[])[0];
    if (firstError) document.getElementById(FIELD_ID[firstError])?.focus();

    return firstError === undefined;
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting || !validate()) return;

    setSubmitting(true);
    setShowError(true);
    openPaymentError({ title: ERROR_TITLE, description: ERROR_MESSAGE });
    setSubmitting(false);
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-busy={submitting}
      aria-label="Post a property"
      className={cn("rounded-xl border border-border bg-card p-5 shadow-sm sm:p-6 lg:p-7", className)}
    >
      {showError ? (
        <div className="mb-5">
          <PaymentErrorBanner
            title={ERROR_TITLE}
            description={ERROR_MESSAGE}
            onDismiss={() => setShowError(false)}
            dismissLabel="Dismiss listing notice"
          />
        </div>
      ) : null}

      <section>
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
          Step 1 — Listing type
        </p>
        <h2 className="mt-1 font-display text-lg font-bold text-foreground">What are you listing?</h2>
        <fieldset className="mt-3">
          <legend className="sr-only">Listing category</legend>
          <div className="grid gap-2 sm:grid-cols-3">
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
      </section>

      <section className="mt-7 border-t border-border pt-6">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
          Step 2 — Property details
        </p>
        <h2 className="mt-1 font-display text-lg font-bold text-foreground">The essentials</h2>

        <div className="mt-3 grid gap-4 sm:grid-cols-2">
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
              aria-describedby={errors.propertyType ? "post-property-type-error" : undefined}
              className={cn(FIELD, "cursor-pointer")}
            >
              <option value="">Select property type</option>
              {propertyTypes.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            {errors.propertyType ? (
              <p id="post-property-type-error" className={ERROR_TEXT}>
                {errors.propertyType}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor={FIELD_ID.price} className={LABEL}>
              Asking price
            </label>
            <div className="relative">
              <span
                className="pointer-events-none absolute left-3 top-1/2 mt-0.5 -translate-y-1/2 text-sm text-muted-foreground"
                aria-hidden="true"
              >
                ₦
              </span>
              <input
                id={FIELD_ID.price}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={price}
                onChange={(event) => {
                  setPrice(digitsOnly(event.target.value));
                  clearError("price");
                }}
                aria-invalid={Boolean(errors.price)}
                aria-describedby={errors.price ? "post-property-price-error" : undefined}
                placeholder="85,000,000"
                className={cn(FIELD, "pl-7")}
              />
            </div>
            {errors.price ? (
              <p id="post-property-price-error" className={ERROR_TEXT}>
                {errors.price}
              </p>
            ) : priceHint ? (
              <p className="mt-1.5 text-xs text-muted-foreground">{priceHint}</p>
            ) : null}
          </div>

          <div>
            <label htmlFor="post-property-bedrooms" className={LABEL}>
              Bedrooms <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <select
              id="post-property-bedrooms"
              value={bedrooms}
              onChange={(event) => setBedrooms(event.target.value)}
              className={cn(FIELD, "cursor-pointer")}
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
            <label htmlFor="post-property-bathrooms" className={LABEL}>
              Bathrooms <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <select
              id="post-property-bathrooms"
              value={bathrooms}
              onChange={(event) => setBathrooms(event.target.value)}
              className={cn(FIELD, "cursor-pointer")}
            >
              <option value="">Any</option>
              {[1, 2, 3, 4, 5].map((value) => (
                <option key={value} value={String(value)}>
                  {value} bathroom{value === 1 ? "" : "s"}
                </option>
              ))}
              <option value="6+">6 or more</option>
            </select>
          </div>
        </div>
      </section>

      <section className="mt-7 border-t border-border pt-6">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
          Step 3 — Location
        </p>
        <h2 className="mt-1 font-display text-lg font-bold text-foreground">Where is it?</h2>

        <div className="mt-3 grid gap-4 sm:grid-cols-2">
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
              aria-describedby={errors.state ? "post-property-state-error" : undefined}
              className={cn(FIELD, "cursor-pointer")}
            >
              <option value="">Select state</option>
              {options.states.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            {errors.state ? (
              <p id="post-property-state-error" className={ERROR_TEXT}>
                {errors.state}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="post-property-locality" className={LABEL}>
              Locality <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <select
              id="post-property-locality"
              value={localitySlug}
              onChange={(event) => setLocalitySlug(event.target.value)}
              disabled={!stateSlug}
              className={cn(FIELD, "cursor-pointer disabled:cursor-not-allowed disabled:opacity-60")}
            >
              <option value="">{stateSlug ? "Any locality" : "Select a state first"}</option>
              {localities.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <section className="mt-7 border-t border-border pt-6">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
          Step 4 — Description and photos
        </p>
        <h2 className="mt-1 font-display text-lg font-bold text-foreground">Help people picture it</h2>

        <div className="mt-3">
          <label htmlFor={FIELD_ID.description} className={LABEL}>
            Description
          </label>
          <textarea
            id={FIELD_ID.description}
            rows={6}
            maxLength={1500}
            value={description}
            onChange={(event) => {
              setDescription(event.target.value);
              clearError("description");
            }}
            aria-invalid={Boolean(errors.description)}
            aria-describedby={errors.description ? "post-property-description-error" : undefined}
            placeholder="Describe the property, the estate, nearby landmarks, and anything a buyer or renter should know."
            className="mt-1.5 w-full rounded-lg border border-border bg-card px-3 py-2.5 text-sm leading-[1.6] text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
          />
          {errors.description ? (
            <p id="post-property-description-error" className={ERROR_TEXT}>
              {errors.description}
            </p>
          ) : (
            <p className="mt-1.5 text-xs text-muted-foreground">
              <span className="tabular-nums">{description.length}</span>/1500 characters
            </p>
          )}
        </div>

        <div className="mt-4 rounded-xl border border-dashed border-border bg-muted/40 p-5 text-center">
          <span className="mx-auto grid size-11 place-items-center rounded-full bg-card text-muted-foreground">
            <Camera className="size-5" aria-hidden="true" />
          </span>
          <p className="mt-2 text-sm font-semibold text-foreground">Photo uploads are unavailable</p>
          <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-muted-foreground">
            This build does not accept file uploads. A complete listing would include a cover photo,
            room photos, and any floor plans the company holds.
          </p>
        </div>
      </section>

      <div className="mt-6 flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-5 text-muted-foreground">
          Publishing is unavailable in this build. Nothing is saved, uploaded, or sent.
        </p>
        <Button type="submit" size="lg" disabled={submitting} className="w-full shrink-0 sm:w-auto">
          {submitting ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="size-4" aria-hidden="true" />
          )}
          Publish property
        </Button>
      </div>
    </form>
  );
}
