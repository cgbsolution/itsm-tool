"use client"
/** The interactive half of FormSelect (see form.tsx). */
import { useEffect, useMemo, useRef, useState } from "react"
import { Check, ChevronsUpDown } from "lucide-react"
import { cn } from "@/lib/utils"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select"

export type SelectOption = { value: string; label: string; group?: string; disabled?: boolean }

/** Radix does not allow an empty item value, so "" is stored as this inside the menu. */
const EMPTY = "__empty__"
const SEARCH_FROM = 13

export function SelectControl({
  options,
  name,
  id,
  value: controlled,
  defaultValue,
  onValueChange,
  required,
  disabled,
  size = "default",
  className,
  "aria-label": ariaLabel,
  "aria-describedby": describedBy,
}: {
  options: SelectOption[]
  name?: string
  id?: string
  value?: string
  defaultValue?: string | number | null
  onValueChange?: (value: string) => void
  required?: boolean
  disabled?: boolean
  size?: "sm" | "default"
  className?: string
  "aria-label"?: string
  "aria-describedby"?: string
}) {
  // like a native select: the given value if it is listed, else the first option (or the placeholder)
  const placeholder = options.find((o) => o.disabled && o.value === "")
  const initial = useMemo(() => {
    const wanted = String(defaultValue ?? "")
    if (defaultValue !== null && defaultValue !== undefined && options.some((o) => o.value === wanted)) return wanted
    return placeholder ? "" : (options.find((o) => !o.disabled)?.value ?? "")
  }, [defaultValue, options, placeholder])

  const [inner, setInner] = useState(initial)
  const [open, setOpen] = useState(false)
  const native = useRef<HTMLSelectElement>(null)
  const value = controlled ?? inner

  // follow the server when its value changes (after a save, or when filters are cleared)
  const [lastInitial, setLastInitial] = useState(initial)
  if (initial !== lastInitial) {
    setLastInitial(initial)
    setInner(initial)
  }

  useEffect(() => {
    const form = native.current?.form
    if (!form) return
    const onReset = () => setInner(initial)
    form.addEventListener("reset", onReset)
    return () => form.removeEventListener("reset", onReset)
  }, [initial])

  // the hidden select fires a real change event, so forms can react as they do to native fields
  const previous = useRef(value)
  useEffect(() => {
    if (previous.current === value) return
    previous.current = value
    native.current?.dispatchEvent(new Event("change", { bubbles: true }))
  }, [value])

  const choose = (v: string) => {
    const next = v === EMPTY ? "" : v
    setInner(next)
    onValueChange?.(next)
  }

  const listed = options.filter((o) => o !== placeholder)
  const groups: { label?: string; items: SelectOption[] }[] = []
  for (const o of listed) {
    const last = groups[groups.length - 1]
    if (last && last.label === o.group) last.items.push(o)
    else groups.push({ label: o.group, items: [o] })
  }
  const selected = listed.find((o) => o.value === value)
  const placeholderText = placeholder?.label || "Select…"

  return (
    <div className={cn("relative w-full min-w-0", className)}>
      {name !== undefined && (
        <select
          ref={native}
          name={name}
          value={value}
          required={required}
          disabled={disabled}
          onChange={() => {}}
          aria-hidden
          tabIndex={-1}
          className="pointer-events-none absolute inset-0 size-full opacity-0"
        >
          <option value={value} />
        </select>
      )}

      {listed.length >= SEARCH_FROM ? (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger
            id={id}
            type="button"
            role="combobox"
            aria-expanded={open}
            aria-label={ariaLabel}
            aria-describedby={describedBy}
            disabled={disabled}
            className={cn(
              "relative flex w-full items-center justify-between gap-2 rounded-lg border border-input bg-card px-3 py-2 text-left text-sm shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30",
              size === "sm" ? "h-9" : "h-11"
            )}
          >
            <span className={cn("truncate", !selected && "text-muted-foreground")}>{selected?.label ?? placeholderText}</span>
            <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground opacity-60" aria-hidden />
          </PopoverTrigger>
          <PopoverContent align="start" className="w-(--radix-popover-trigger-width) min-w-56 p-0">
            <Command>
              <CommandInput placeholder="Search…" />
              <CommandList>
                <CommandEmpty>Nothing found</CommandEmpty>
                {groups.map((g, i) => (
                  <CommandGroup key={i} heading={g.label}>
                    {g.items.map((o) => (
                      <CommandItem
                        key={o.value}
                        // unique per option (labels can repeat); the label is what people search
                        value={o.value || EMPTY}
                        keywords={[o.label]}
                        disabled={o.disabled}
                        onSelect={() => {
                          choose(o.value || EMPTY)
                          setOpen(false)
                        }}
                      >
                        <Check className={cn("size-4", o.value === value ? "opacity-100" : "opacity-0")} aria-hidden />
                        <span className="truncate">{o.label}</span>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                ))}
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      ) : (
        // Radix can report "" by itself inside a form; a person choosing the empty option reports EMPTY
        <Select value={selected ? value || EMPTY : ""} onValueChange={(v) => v && choose(v)} disabled={disabled}>
          <SelectTrigger id={id} size={size} aria-label={ariaLabel} aria-describedby={describedBy} className="relative min-w-0">
            <SelectValue placeholder={placeholderText} />
          </SelectTrigger>
          <SelectContent position="popper">
            {groups.map((g, i) => (
              <SelectGroup key={i}>
                {g.label && <SelectLabel>{g.label}</SelectLabel>}
                {g.items.map((o) => (
                  <SelectItem key={o.value} value={o.value || EMPTY} disabled={o.disabled}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  )
}
