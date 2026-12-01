/** Server-rendered pieces shared by the knowledge base pages. */
import { FormField, FormSelect, type Tone, ToneBadge } from "@/components/common"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { KB_STATUS_LABELS, KB_VISIBILITY_LABELS, KB_VISIBILITIES, type KbStatus } from "@/lib/kb/service"
import { MarkdownEditor } from "./client"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"

const STATUS_TONE: Record<KbStatus, Tone> = { draft: "blue", review: "amber", published: "green", retired: "gray" }

export function KbStatusBadge({ status }: { status: string }) {
  return <ToneBadge tone={STATUS_TONE[status as KbStatus] ?? "gray"}>{KB_STATUS_LABELS[status as KbStatus] ?? status}</ToneBadge>
}

export function VisibilityBadge({ visibility }: { visibility: string }) {
  return visibility === "internal" ? (
    <ToneBadge tone="purple" title="Only the IT team can read this article">
      Internal
    </ToneBadge>
  ) : (
    <ToneBadge title="Everyone who can sign in can read this article">Public</ToneBadge>
  )
}

type ArticleValues = { title: string; summary: string | null; body: string; category_id: string | null; tags: string[]; visibility: string }

/** Title, summary, body (with preview), category, tags and visibility. */
export function ArticleFields({ article, categories, allowAttachments }: { article?: ArticleValues; categories: { id: string; name: string }[]; allowAttachments?: boolean }) {
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
      <div className="min-w-0 space-y-4">
        <FormField label="Title" htmlFor="title" required>
          <Input id="title" name="title" required maxLength={300} defaultValue={article?.title ?? ""} placeholder="How to connect to the VPN" />
        </FormField>
        <FormField label="Summary" htmlFor="summary" hint="One or two sentences shown in search results.">
          <Textarea id="summary" name="summary" rows={2} maxLength={1000} defaultValue={article?.summary ?? ""} />
        </FormField>
        <FormField label="Article" htmlFor="body">
          <MarkdownEditor id="body" name="body" defaultValue={article?.body ?? ""} />
        </FormField>
      </div>
      <div className="space-y-4">
        <FormField label="Category" htmlFor="categoryId">
          <FormSelect id="categoryId" name="categoryId" defaultValue={article?.category_id ?? ""}>
            <option value="">— None —</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </FormSelect>
        </FormField>
        <FormField label="Tags" htmlFor="tags" hint="Comma-separated, e.g. vpn, remote access">
          <Input id="tags" name="tags" defaultValue={article?.tags.join(", ") ?? ""} />
        </FormField>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Who can read it</legend>
          <RadioGroup name="visibility" defaultValue={article?.visibility ?? "internal"}>
            {KB_VISIBILITIES.map((v) => (
              <Label key={v} className="items-start font-normal">
                <RadioGroupItem value={v} />
                <span className="leading-snug">{KB_VISIBILITY_LABELS[v]}</span>
              </Label>
            ))}
          </RadioGroup>
          <p className="mt-1.5 text-xs text-muted-foreground">Only published articles are shown to readers.</p>
        </fieldset>
        {allowAttachments && (
          <FormField label="Attachments" htmlFor="files" hint="Images and documents, up to 10 files. After saving, the edit page gives you a Markdown snippet for each file.">
            <Input id="files" type="file" name="files" multiple />
          </FormField>
        )}
      </div>
    </div>
  )
}
