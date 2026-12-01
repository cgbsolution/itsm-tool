// The header's notification menu: the latest notifications (GET) and "mark all as read" (POST).
import type { NextRequest } from "next/server"
import { exec, q } from "@/lib/db"
import { apiActor, apiError, json } from "@/lib/api"

export type NotificationItem = {
  id: string
  title: string
  body: string | null
  link: string | null
  is_read: boolean
  created_at: string
  actor_name: string | null
}

export async function GET(req: NextRequest) {
  try {
    const actor = await apiActor(req)
    const items = await q<NotificationItem>(
      `select n.id, n.title, n.body, n.link, n.is_read, n.created_at, u.full_name as actor_name
         from notifications n left join users u on u.id = n.actor_id
        where n.user_id = $1 order by n.created_at desc limit 12`,
      [actor.id]
    )
    return json({ items })
  } catch (e) {
    return apiError(e)
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await apiActor(req)
    await exec("update notifications set is_read = true where user_id = $1 and not is_read", [actor.id])
    return json({ ok: true })
  } catch (e) {
    return apiError(e)
  }
}
