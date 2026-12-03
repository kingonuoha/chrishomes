import { Skeleton } from "@/components/ui/skeleton";

export function GuidesSkeleton() {
  return (
    <div className="bg-background">
      <section className="border-b border-border bg-card">
        <div className="container-page grid gap-8 py-10 lg:grid-cols-[minmax(0,1fr)_320px] lg:py-14">
          <div className="space-y-4">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-12 w-full max-w-2xl" />
            <Skeleton className="h-4 w-full max-w-xl" />
          </div>
          <Skeleton className="h-56 rounded-xl" />
        </div>
      </section>
      <div className="container-page py-8">
        <Skeleton className="h-14 w-full rounded-xl" />
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="overflow-hidden rounded-xl border border-border bg-card">
              <Skeleton className="aspect-[16/9] w-full rounded-none" />
              <div className="space-y-2 p-4">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-3 w-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
