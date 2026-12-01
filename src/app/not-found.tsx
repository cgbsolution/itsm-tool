import Link from "next/link"
import { SearchX } from "lucide-react"
import { EmptyState } from "@/components/common"
import { Button } from "@/components/ui/button"

export const metadata = { title: "Not found" }

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-xl">
        <EmptyState
          framed
          icon={SearchX}
          title="Page not found"
          action={
            <Button asChild size="sm">
              <Link href="/">Go to the dashboard</Link>
            </Button>
          }
        >
          Check the address, or start again from the dashboard.
        </EmptyState>
      </div>
    </div>
  )
}
