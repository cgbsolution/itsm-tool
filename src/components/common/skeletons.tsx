import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

function Announce() {
  return (
    <span role="status" className="sr-only">
      Loading
    </span>
  )
}

/** Title, toolbar and rows: the shape of most pages. */
export function ListPageSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <>
      <Announce />
      <div className="flex items-end justify-between gap-4" aria-hidden>
        <div className="space-y-2">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        <Skeleton className="hidden h-11 w-36 sm:block" />
      </div>
      <Card className="gap-0 overflow-hidden py-0" aria-hidden>
        <div className="flex items-center justify-between gap-4 border-b px-5 py-4">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-9 w-64 max-w-[50%]" />
        </div>
        <div className="h-11 border-b bg-muted/50" />
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-6 border-b px-4 py-4 last:border-0">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="hidden h-4 w-28 md:block" />
            <Skeleton className="h-5 w-20 rounded-full" />
          </div>
        ))}
      </Card>
    </>
  )
}

/** Banner, main column and side panel: tickets, assets and devices. */
export function RecordPageSkeleton() {
  return (
    <>
      <Announce />
      <Skeleton className="h-40 w-full rounded-2xl" />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12" aria-hidden>
        <div className="flex flex-col gap-6 xl:col-span-8">
          <Skeleton className="h-56 w-full rounded-2xl" />
          <Skeleton className="h-96 w-full rounded-2xl" />
        </div>
        <div className="flex flex-col gap-6 xl:col-span-4">
          <Skeleton className="h-72 w-full rounded-2xl" />
          <Skeleton className="h-48 w-full rounded-2xl" />
        </div>
      </div>
    </>
  )
}
