"use client"
import { startTransition, type ComponentProps } from "react"
import Link from "next/link"
import { Bell, Building, ChevronDown, LogOut, UserCircle2 } from "lucide-react"
import { initials } from "@/lib/utils"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

export type AccountUser = { name: string; email: string; role: string; tenant: string }

/** Shared by the header and the sidebar footer. */
export function AccountMenuContent({
  user,
  signOut,
  ...props
}: { user: AccountUser; signOut: () => Promise<void> } & Pick<ComponentProps<typeof DropdownMenuContent>, "align" | "side">) {
  return (
    <DropdownMenuContent className="w-64 rounded-xl p-2" {...props}>
      <DropdownMenuLabel className="flex items-center gap-3 font-normal">
        <Avatar className="size-10">
          <AvatarFallback className="bg-brand-500 text-xs font-semibold text-white">{initials(user.name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{user.name}</p>
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
          <span className="mt-1 inline-block rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-brand-600 uppercase dark:bg-brand-500/15 dark:text-brand-300">
            {user.role}
          </span>
          <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
            <Building className="size-3 shrink-0" aria-hidden />
            <span className="truncate">{user.tenant}</span>
          </p>
        </div>
      </DropdownMenuLabel>
      <DropdownMenuSeparator />
      <DropdownMenuItem asChild>
        <Link href="/profile">
          <UserCircle2 /> Profile &amp; security
        </Link>
      </DropdownMenuItem>
      <DropdownMenuItem asChild>
        <Link href="/notifications">
          <Bell /> Notifications
        </Link>
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem variant="destructive" onSelect={() => startTransition(signOut)}>
        <LogOut /> Sign out
      </DropdownMenuItem>
    </DropdownMenuContent>
  )
}

/** Name, role and menu on the right of the header. */
export function UserMenu({ user, signOut }: { user: AccountUser; signOut: () => Promise<void> }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-11 gap-3 rounded-full pr-3 pl-1" aria-label="Account menu">
          <Avatar className="size-9">
            <AvatarFallback className="bg-brand-500 text-xs font-semibold text-white">{initials(user.name)}</AvatarFallback>
          </Avatar>
          <span className="hidden min-w-0 text-left md:block">
            <span className="block max-w-[180px] truncate text-sm leading-tight font-semibold">{user.name}</span>
            <span className="block max-w-[180px] truncate text-[11px] leading-tight font-medium text-muted-foreground">
              {user.role} · {user.tenant}
            </span>
          </span>
          <ChevronDown className="hidden text-muted-foreground md:block" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <AccountMenuContent user={user} signOut={signOut} align="end" />
    </DropdownMenu>
  )
}
