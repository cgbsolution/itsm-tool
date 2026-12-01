import Link from "next/link"
import { Lock } from "lucide-react"
import { EmptyState } from "@/components/common"
import { Button } from "@/components/ui/button"

export const metadata = { title: "No access" }

export default function DeniedPage() {
  return (
    <EmptyState
      framed
      icon={Lock}
      title="You do not have access to that page"
      action={
        <Button asChild size="sm">
          <Link href="/">Back to the dashboard</Link>
        </Button>
      }
    >
      If you need it for your work, ask an administrator to change your role.
    </EmptyState>
  )
}
