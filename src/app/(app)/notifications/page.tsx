import Link from "next/link"
import { revalidatePath } from "next/cache"
import { requireActor } from "@/lib/auth/session"
import { q, exec } from "@/lib/db"
import { ActionForm, SubmitButton } from "@/components/client"
import { cn, DataCard, EmptyState, initials, PageHeader, TableFooterBar, When } from "@/components/common"
import { ok, type FormState } from "@/lib/actions"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Bell } from "lucide-react"

export const metadata = { title: "Notifications" }

async function markAllRead(): Promise<FormState> {
  "use server"
  const actor = await requireActor()
  await exec("update notifications set is_read = true where user_id = $1 and not is_read", [actor.id])
  revalidatePath("/notifications")
  return ok("All marked as read")
}

export default async function NotificationsPage() {
  const actor = await requireActor()
  const rows = await q<{ id: string; title: string; body: string | null; link: string | null; is_read: boolean; created_at: Date; actor_name: string | null }>(
    `select n.id, n.title, n.body, n.link, n.is_read, n.created_at, u.full_name as actor_name
       from notifications n left join users u on u.id = n.actor_id
      where n.user_id = $1 order by n.created_at desc limit 100`,
    [actor.id]
  )
  // opening the page marks what is shown as read (after rendering it as unread once)
  await exec("update notifications set is_read = true where user_id = $1 and not is_read and id = any($2::uuid[])", [actor.id, rows.map((r) => r.id)])
  return (
    <>
      <PageHeader
        title="Notifications"
        description="Updates about your tickets, approvals and requests"
        actions={
          <ActionForm action={markAllRead}>
            <SubmitButton variant="outline">Mark all read</SubmitButton>
          </ActionForm>
        }
      />
      <DataCard title="Latest" description="The last 100 notifications" footer={<TableFooterBar total={rows.length} entityName="notifications" />}>
        {rows.length === 0 ? (
          <EmptyState icon={Bell} title="No notifications yet">
            Updates about your tickets and approvals appear here.
          </EmptyState>
        ) : (
          <ul className="divide-y">
            {rows.map((n) => (
              <li key={n.id} className={cn("flex items-start gap-3 px-5 py-4 text-sm", !n.is_read && "bg-brand-50/60 dark:bg-brand-500/10")}>
                <Avatar className="size-9">
                  <AvatarFallback className="text-xs font-bold">{n.actor_name ? initials(n.actor_name) : <Bell className="size-4" aria-hidden />}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="leading-snug">
                    {n.actor_name && <span className="font-semibold">{n.actor_name}: </span>}
                    {n.link ? (
                      <Link href={n.link} prefetch={false} className="text-foreground">
                        {n.title}
                      </Link>
                    ) : (
                      n.title
                    )}
                  </p>
                  {n.body && <p className="mt-0.5 truncate text-muted-foreground">{n.body}</p>}
                  <p className="mt-1 text-xs text-muted-foreground">
                    <When value={n.created_at} timeZone={actor.tenant.timezone} />
                  </p>
                </div>
                {!n.is_read && <span className="mt-2 size-2 shrink-0 rounded-full bg-brand-500" aria-label="Unread" />}
              </li>
            ))}
          </ul>
        )}
      </DataCard>
    </>
  )
}
