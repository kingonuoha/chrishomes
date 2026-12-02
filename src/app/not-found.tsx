import type { Metadata } from "next";
import Link from "next/link";
import { Home } from "lucide-react";
import { buttonStyles } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Page not found",
  robots: {
    index: false,
    follow: true,
  },
};

export default function NotFound() {
  return (
    <div className="container-page flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
      <span className="grid size-16 place-items-center rounded-2xl bg-primary-soft text-primary ring-1 ring-primary/20">
        <Home className="size-8" aria-hidden="true" />
      </span>

      <p className="mt-6 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
        Error 404
      </p>
      <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
        Page not found
      </h1>
      <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">
        The page you were looking for may have moved or no longer exists.
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link href="/" className={buttonStyles({ size: "md" })}>
          Back to home
        </Link>
        <Link href="/for-sale" className={buttonStyles({ variant: "outline", size: "md" })}>
          Browse properties for sale
        </Link>
      </div>
    </div>
  );
}
