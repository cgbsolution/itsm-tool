import { formatDateTime, timeAgo } from "@/lib/format"

/** "5 min ago", with the exact time on hover. */
export function When({ value, timeZone }: { value: Date | string | null | undefined; timeZone: string }) {
  if (!value) return <span className="text-muted-foreground">—</span>
  return (
    <time dateTime={new Date(value).toISOString()} title={formatDateTime(value, timeZone)} className="whitespace-nowrap">
      {timeAgo(value)}
    </time>
  )
}
