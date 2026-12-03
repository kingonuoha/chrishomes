import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div>
      <section className="bg-forest">
        <div className="container-page flex flex-col items-center gap-6 py-12 lg:gap-7 lg:py-[76px]">
          <Skeleton className="h-7 w-56 rounded-full bg-forest-foreground/15" />
          <Skeleton className="h-12 w-full max-w-2xl bg-forest-foreground/15" />
          <Skeleton className="h-5 w-full max-w-xl bg-forest-foreground/10" />
          <Skeleton className="h-[230px] w-full max-w-[1080px] rounded-2xl bg-forest-foreground/15" />
          <div className="mt-2 flex w-full max-w-[1080px] flex-wrap items-center justify-center gap-y-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="flex flex-col items-center gap-2 px-6">
                <Skeleton className="h-6 w-20 bg-forest-foreground/15" />
                <Skeleton className="h-3 w-28 bg-forest-foreground/10" />
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-b border-border bg-card">
        <div className="container-page flex flex-col gap-2 py-5">
          <Skeleton className="h-3 w-28" />
          <div className="flex flex-wrap gap-1.5">
            {Array.from({ length: 10 }).map((_, index) => (
              <Skeleton key={index} className="h-8 w-28 rounded-full" />
            ))}
          </div>
        </div>
      </section>

      <section className="bg-background">
        <div className="container-page py-12 lg:py-20">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-2 h-8 w-80" />
          <Skeleton className="mt-2 h-4 w-72" />
          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="rounded-lg border border-border bg-card p-5">
                <Skeleton className="size-12 rounded-md" />
                <Skeleton className="mt-4 h-4 w-24" />
                <Skeleton className="mt-2 h-3 w-28" />
                <Skeleton className="mt-3 h-3 w-20" />
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-card">
        <div className="container-page py-12 lg:py-20">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="mt-2 h-8 w-64" />
          <Skeleton className="mt-2 h-4 w-96" />
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="overflow-hidden rounded-xl border border-border bg-card">
                <Skeleton className="aspect-[4/3] w-full rounded-none" />
                <div className="space-y-2 p-4">
                  <Skeleton className="h-6 w-40" />
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-4 w-4/5" />
                  <Skeleton className="h-3 w-2/3" />
                  <Skeleton className="h-4 w-44" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-background">
        <div className="container-page py-12 lg:py-20">
          <Skeleton className="h-3 w-32" />
          <Skeleton className="mt-2 h-8 w-72" />
          <div className="mt-6 grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-40 rounded-lg" />
            ))}
          </div>
          <Skeleton className="mt-5 h-24 w-full rounded-lg" />
        </div>
      </section>
    </div>
  );
}
