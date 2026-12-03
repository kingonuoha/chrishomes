import Link from "next/link";
import { BellRing, Building2, Heart, History, ShieldCheck } from "lucide-react";
import { AuthForm } from "./AuthForm";

const BENEFITS = [
  {
    icon: Heart,
    title: "Saved listings",
    copy: "Keep a shortlist that stays with your account instead of one browser.",
  },
  {
    icon: BellRing,
    title: "Active alerts",
    copy: "Get told when a new property matches the search you care about.",
  },
  {
    icon: History,
    title: "Recent searches",
    copy: "Return to the exact filters you used last time.",
  },
  {
    icon: Building2,
    title: "Posted listings",
    copy: "Manage the properties your company publishes in one place.",
  },
] as const;

export interface AuthPageShellProps {
  variant: "login" | "register";
}

/** Two-column auth page chrome; the form itself is a client island. */
export function AuthPageShell({ variant }: AuthPageShellProps) {
  const isLogin = variant === "login";

  return (
    <div className="bg-background">
      <section className="border-b border-border bg-card">
        <div className="container-page py-9 lg:py-12">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
            {isLogin ? "Sign in" : "Register"}
          </p>
          <h1 className="mt-2 font-display text-[2rem] font-bold leading-[1.08] tracking-[-0.025em] text-foreground sm:text-[2.5rem]">
            {isLogin ? "Sign in to your account" : "Create your own account"}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-[1.7] text-muted-foreground">
            {isLogin
              ? "Access saved listings, alerts, and recent searches when accounts launch. This build shows the account experience only."
              : "One account for saved homes, alerts, and the companies you deal with. This build shows the account experience only."}
          </p>
        </div>
      </section>

      <div className="container-page py-8 lg:py-12">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
          <section className="rounded-xl border border-border bg-card p-5 shadow-sm sm:p-6 lg:p-7">
            <h2 className="font-display text-lg font-bold text-foreground">
              {isLogin ? "Email and password" : "Your details"}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {isLogin
                ? "Use the email address you would use on ChrisHomes."
                : "Passwords need at least eight characters."}
            </p>
            <AuthForm variant={variant} />

            <p className="mt-4 border-t border-border pt-4 text-center text-sm text-muted-foreground">
              {isLogin ? "New to ChrisHomes?" : "Already have an account?"}{" "}
              <Link
                href={isLogin ? "/register" : "/login"}
                className="font-semibold text-primary underline-offset-4 hover:underline"
              >
                {isLogin ? "Create an account" : "Sign in"}
              </Link>
            </p>
          </section>

          <aside className="rounded-xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.1em] text-primary-soft-foreground">
              <ShieldCheck className="size-3" aria-hidden="true" />
              Secure connection
            </p>
            <h2 className="mt-3 font-display text-lg font-bold text-foreground">
              {isLogin ? "Once you’re signed in" : "What an account will do"}
            </h2>
            <ul className="mt-4 space-y-4">
              {BENEFITS.map((benefit) => {
                const Icon = benefit.icon;
                return (
                  <li key={benefit.title} className="flex items-start gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary-soft-foreground">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-foreground">{benefit.title}</h3>
                      <p className="mt-0.5 text-[13px] leading-5 text-muted-foreground">
                        {benefit.copy}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
            <p className="mt-5 border-t border-border pt-4 text-xs leading-5 text-muted-foreground">
              No account is created in this build and no password is stored. Saved properties
              currently live in this browser only.
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}
