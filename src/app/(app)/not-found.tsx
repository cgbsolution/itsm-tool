import Link from "next/link"
import { SearchX } from "lucide-react"
import { EmptyState } from "@/components/common"
import { Button } from "@/components/ui/button"

/** A record that does not exist, or that this person may not see. */
export default function RecordNotFound() {
  return (
    <EmptyState
      framed
      icon={SearchX}
      title="Not found"
      action={
        <Button asChild size="sm">
          <Link href="/">Go to the dashboard</Link>
        </Button>
      }
    >
      It may have been deleted, or you may not have access to it.
    </EmptyState>
  )
}
