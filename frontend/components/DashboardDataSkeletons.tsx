export default function DashboardDataSkeletons({
  count = 3,
  className = "grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div role="status" aria-label="Loading dashboard data" className={`animate-pulse ${className}`}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="panel space-y-4 p-5">
          <div className="flex items-center justify-between">
            <div className="h-10 w-10 rounded-xl bg-black/[0.07] dark:bg-white/[0.07]" />
            <div className="h-5 w-20 rounded-full bg-black/[0.07] dark:bg-white/[0.07]" />
          </div>
          <div className="h-4 w-3/4 rounded bg-black/[0.07] dark:bg-white/[0.07]" />
          <div className="h-3 w-1/2 rounded bg-black/[0.06] dark:bg-white/[0.06]" />
          <div className="h-12 rounded-xl bg-black/[0.05] dark:bg-white/[0.05]" />
        </div>
      ))}
    </div>
  );
}
