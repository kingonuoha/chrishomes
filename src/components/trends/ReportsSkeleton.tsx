import { Skeleton } from "@/components/ui/skeleton";

export function ReportsSkeleton() {
  return (
    <div className="bg-background">
      <section className="border-b border-border bg-card">
        <div className="container-page space-y-4 py-10 lg:py-14">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-10 w-full max-w-3xl" />
          <Skeleton className="h-4 w-full max-w-xl" />
        </div>
      </section>
      <div className="container-page py-9">
        <Skeleton className="h-6 w-44" />
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-56 rounded-xl" />
          ))}
        </div>
        <Skeleton className="mt-10 h-56 rounded-2xl" />
      </div>
    </div>
  );
}
