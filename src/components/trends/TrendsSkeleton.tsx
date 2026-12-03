import { Skeleton } from "@/components/ui/skeleton";

export function TrendsSkeleton() {
  return (
    <div className="bg-background">
      <section className="bg-forest">
        <div className="container-page space-y-4 py-10 lg:py-16">
          <div className="h-6 w-48 rounded-full bg-forest-foreground/15" />
          <div className="h-10 w-full max-w-3xl rounded-lg bg-forest-foreground/15" />
          <div className="h-10 w-2/3 max-w-2xl rounded-lg bg-forest-foreground/10" />
          <div className="h-4 w-64 rounded bg-forest-foreground/10" />
        </div>
      </section>

      <div className="border-y border-border bg-card">
        <div className="container-page flex gap-2 py-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-10 w-28 shrink-0 rounded-full" />
          ))}
        </div>
      </div>

      <div className="container-page space-y-6 py-8">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-32 rounded-xl" />
          ))}
        </div>
        <div className="space-y-3">
          <Skeleton className="h-6 w-52" />
          <Skeleton className="h-4 w-full max-w-3xl" />
          <Skeleton className="h-4 w-4/5 max-w-2xl" />
        </div>
        <Skeleton className="h-80 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    </div>
  );
}
