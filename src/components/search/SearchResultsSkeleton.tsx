import { Skeleton } from "@/components/ui/skeleton";

export function SearchResultsSkeleton() {
  return (
    <div>
      <section className="border-t border-border bg-card">
        <div className="container-page flex flex-col gap-6 pb-7 pt-8 lg:pt-10">
          <div className="space-y-3">
            <Skeleton className="h-9 w-full max-w-xl" />
            <Skeleton className="h-4 w-full max-w-3xl" />
            <Skeleton className="h-4 w-2/3 max-w-2xl" />
          </div>
          <div className="space-y-3">
            <Skeleton className="h-3 w-24" />
            <div className="flex flex-wrap gap-1.5">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-8 w-24 rounded-full" />
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {Array.from({ length: 8 }).map((_, index) => (
                <Skeleton key={index} className="h-8 w-20 rounded-full" />
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="bg-background">
        <div className="container-page py-8 pb-24 lg:pb-16">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:gap-8">
            <div className="flex min-w-0 flex-col gap-5">
              <div className="flex items-center justify-between gap-4">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-9 w-32 rounded-full" />
              </div>
              <Skeleton className="h-[86px] w-full rounded-lg" />
              {Array.from({ length: 3 }).map((_, index) => (
                <div
                  key={index}
                  className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 md:flex-row md:p-6"
                >
                  <Skeleton className="aspect-[4/3] w-full rounded-lg md:w-[320px]" />
                  <div className="flex-1 space-y-3">
                    <Skeleton className="h-6 w-40" />
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-6 w-4/5" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-2/3" />
                    <div className="flex gap-3 pt-2">
                      <Skeleton className="h-4 w-16" />
                      <Skeleton className="h-4 w-16" />
                      <Skeleton className="h-4 w-16" />
                    </div>
                    <div className="flex items-center justify-between border-t border-border pt-3">
                      <Skeleton className="h-9 w-40 rounded-full" />
                      <Skeleton className="h-9 w-20 rounded-full" />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-5">
              <Skeleton className="h-[520px] w-full rounded-xl" />
              <Skeleton className="h-36 w-full rounded-xl" />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
