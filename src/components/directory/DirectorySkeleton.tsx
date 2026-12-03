import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

function SkeletonCard() {
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 sm:flex-row sm:gap-5 sm:p-5">
      <Skeleton className="size-24 shrink-0 rounded-lg" />
      <div className="min-w-0 flex-1 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <Skeleton className="h-5 w-56 max-w-full" />
          <Skeleton className="h-6 w-24 shrink-0 rounded-full" />
        </div>
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-4 w-4/5" />
        <div className="flex gap-1.5">
          <Skeleton className="h-6 w-16 rounded-full" />
          <Skeleton className="h-6 w-20 rounded-full" />
          <Skeleton className="h-6 w-14 rounded-full" />
        </div>
      </div>
    </div>
  );
}

export function DirectorySkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("bg-background", className)}>
      <section className="border-b border-border bg-card">
        <div className="container-page flex flex-col gap-5 pb-7 pt-8 lg:pt-10">
          <div className="space-y-3">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-9 w-full max-w-md" />
            <Skeleton className="h-4 w-full max-w-2xl" />
          </div>
          <Skeleton className="h-[150px] w-full rounded-xl sm:h-14 sm:rounded-full" />
          <div className="flex flex-wrap gap-1.5">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-8 w-20 rounded-full" />
            ))}
          </div>
        </div>
      </section>

      <section className="bg-background">
        <div className="container-page py-8 pb-20 lg:pb-16">
          <div className="mb-8 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <Skeleton className="h-5 w-36" />
              <div className="flex gap-1.5">
                <Skeleton className="size-8 rounded-full" />
                <Skeleton className="size-8 rounded-full" />
              </div>
            </div>
            <div className="flex gap-3 overflow-hidden">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="w-[104px] shrink-0 space-y-2">
                  <Skeleton className="aspect-square w-full rounded-lg" />
                  <Skeleton className="h-3 w-full" />
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
            <div className="flex min-w-0 flex-col gap-4">
              <div className="flex items-center justify-between gap-3">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-4 w-24" />
              </div>
              {Array.from({ length: 4 }).map((_, index) => (
                <SkeletonCard key={index} />
              ))}
            </div>
            <Skeleton className="hidden h-[380px] w-full rounded-xl lg:block" />
          </div>
        </div>
      </section>
    </div>
  );
}
