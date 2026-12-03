"use client";

import Link from "next/link";
import { KeyRound, LogIn, Mail, UserPlus } from "lucide-react";
import { type FormEvent } from "react";
import { usePaymentError } from "@/components/payment/payment-error-provider";
import { Button } from "@/components/ui/button";

const ERROR_MESSAGE = "An error occurred. Please try again later.";

const LABEL = "block text-[13px] font-semibold text-foreground";
const INPUT =
  "mt-1.5 h-11 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/30";

export interface AuthFormProps {
  variant: "login" | "register";
}

/**
 * Auth shell. Inputs stay uncontrolled; nothing is read, stored, or sent.
 * Every submit and recovery action opens the static error dialog.
 */
export function AuthForm({ variant }: AuthFormProps) {
  const { openPaymentError } = usePaymentError();
  const isLogin = variant === "login";

  const showError = () =>
    openPaymentError({
      title: isLogin ? "Sign-in unavailable" : "Registration unavailable",
      description: ERROR_MESSAGE,
    });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    showError();
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="mt-5"
      aria-label={isLogin ? "Sign in" : "Create account"}
    >
      {!isLogin ? (
        <div>
          <label htmlFor="auth-name" className={LABEL}>
            Full name
          </label>
          <input
            id="auth-name"
            name="name"
            type="text"
            required
            autoComplete="name"
            className={INPUT}
            placeholder="Ada Okafor"
          />
        </div>
      ) : null}

      <div className={isLogin ? "" : "mt-4"}>
        <label htmlFor={`auth-email-${variant}`} className={LABEL}>
          Email address
        </label>
        <div className="relative">
          <Mail
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            id={`auth-email-${variant}`}
            name="email"
            type="email"
            required
            autoComplete="email"
            className={`${INPUT} pl-9`}
            placeholder="you@example.com"
          />
        </div>
      </div>

      <div className="mt-4">
        <label htmlFor={`auth-password-${variant}`} className={LABEL}>
          Password
        </label>
        <div className="relative">
          <KeyRound
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            id={`auth-password-${variant}`}
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete={isLogin ? "current-password" : "new-password"}
            className={`${INPUT} pl-9`}
            placeholder={isLogin ? "Your password" : "At least 8 characters"}
          />
        </div>
      </div>

      {isLogin ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <label htmlFor="auth-keep-signed-in" className="flex cursor-pointer items-center gap-2 text-[13px] text-muted-foreground">
            <input
              id="auth-keep-signed-in"
              name="keepSignedIn"
              type="checkbox"
              className="size-4 accent-primary"
            />
            Keep me signed in
          </label>
          <button
            type="button"
            onClick={showError}
            className="text-[13px] font-semibold text-primary underline-offset-4 hover:underline"
          >
            Forgot password?
          </button>
        </div>
      ) : (
        <label htmlFor="auth-terms" className="mt-4 flex cursor-pointer items-start gap-2.5 text-[13px] leading-5 text-muted-foreground">
          <input
            id="auth-terms"
            name="terms"
            type="checkbox"
            required
            className="mt-0.5 size-4 shrink-0 accent-primary"
          />
          <span>
            I agree to the{" "}
            <Link href="/terms-of-use" className="font-semibold text-primary underline-offset-4 hover:underline">
              terms of use
            </Link>{" "}
            and{" "}
            <Link href="/privacy-policy" className="font-semibold text-primary underline-offset-4 hover:underline">
              privacy policy
            </Link>
            .
          </span>
        </label>
      )}

      <Button type="submit" size="lg" className="mt-5 w-full">
        {isLogin ? (
          <LogIn className="size-4" aria-hidden="true" />
        ) : (
          <UserPlus className="size-4" aria-hidden="true" />
        )}
        {isLogin ? "Sign in" : "Create account"}
      </Button>

      <p className="mt-3 text-center text-xs leading-5 text-muted-foreground">
        Accounts are not active in this build. Submitting shows a static notice; no credentials are
        sent, stored, or checked.
      </p>
    </form>
  );
}
