export function SkeletonLine({ className = "" }) {
  return (
    <div
      className={`animate-pulse rounded-lg bg-gray-200 dark:bg-slate-700 ${className}`}
      aria-hidden
    />
  );
}

export function StatCardSkeleton() {
  return (
    <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-md p-6">
      <SkeletonLine className="h-4 w-24" />
      <SkeletonLine className="h-9 w-32 mt-3" />
    </div>
  );
}

export function DashboardPlayerSkeleton() {
  return (
    <div>
      <SkeletonLine className="h-8 w-56 mb-2" />
      <SkeletonLine className="h-4 w-32 mb-8" />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {[1, 2, 3, 4].map((i) => (
          <StatCardSkeleton key={i} />
        ))}
      </div>
      <SkeletonLine className="h-48 w-full mt-8 rounded-2xl" />
    </div>
  );
}

export function TableRowsSkeleton({ rows = 5 }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <SkeletonLine key={i} className="h-14 w-full rounded-xl" />
      ))}
    </div>
  );
}
