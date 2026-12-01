import { Suspense, type ReactNode } from "react"
import { Boxes, Ticket, Timer, type LucideIcon } from "lucide-react"
import { FlashFromUrl } from "@/components/client"
import { config } from "@/lib/config"

const FEATURES: { icon: LucideIcon; title: string; description: string }[] = [
  { icon: Ticket, title: "Raise and track tickets", description: "Log an issue in seconds and follow every update." },
  { icon: Timer, title: "SLA tracking", description: "Stay ahead of response and resolution deadlines." },
  { icon: Boxes, title: "Assets and patching", description: "Every device known, accounted for and up to date." },
]

export default function AuthLayout({ children }: { children: ReactNode }) {
  const name = config.productName()
  return (
    <div className="flex min-h-dvh bg-background">
      <main className="flex w-full flex-col justify-center px-6 py-10 lg:w-1/2">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand-500 text-lg font-bold text-white shadow-sm">{name.charAt(0)}</span>
            <span className="text-lg font-bold tracking-tight">{name}</span>
          </div>
          <div className="flex flex-col gap-5">
            <Suspense>
              <FlashFromUrl />
            </Suspense>
            {children}
          </div>
        </div>
      </main>

      <div className="relative isolate hidden w-1/2 items-center justify-center overflow-hidden bg-gradient-to-br from-brand-600 via-brand-700 to-brand-900 lg:flex dark:from-brand-800 dark:via-brand-900 dark:to-brand-950">
        <div className="pointer-events-none absolute -top-24 -right-24 size-80 rounded-full bg-sky-400/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 -left-20 size-80 rounded-full bg-brand-400/30 blur-3xl" />
        <div className="relative z-10 flex w-full max-w-sm flex-col px-8">
          <p className="text-center text-2xl font-bold tracking-tight text-white">{name}</p>
          <p className="mt-2 text-center text-base text-white/80">Service desk, assets and endpoints in one place</p>
          <ul className="mt-10 flex flex-col gap-3">
            {FEATURES.map(({ icon: Icon, title, description }) => (
              <li key={title} className="flex items-start gap-3 rounded-xl bg-white/5 p-3 ring-1 ring-white/10 backdrop-blur-sm">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white ring-1 ring-white/20">
                  <Icon className="size-4" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white">{title}</p>
                  <p className="mt-0.5 text-xs text-white/70">{description}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}
