"use client"

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { MagnifyingGlassIcon, PlusIcon } from "@phosphor-icons/react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { FormMessage } from "@/components/forms/form-field"
import { saveReference, setReferenceActive } from "@/lib/actions/reference"
import { REFERENCE_DEFINITIONS, type ReferenceFormState, type ReferenceSlug } from "@/lib/reference/definitions"
import type { PickLists, ReferenceListRow } from "@/lib/reference/queries"
import { cn } from "@/lib/utils"
import { ReferenceForm } from "./reference-form"

type Status = "active" | "inactive" | "all"

/** One reference list: search, status filter, rows; a row or "Add" opens the form in a pop-up. */
export function ReferenceList({ slug, rows, pickLists }: { slug: ReferenceSlug; rows: ReferenceListRow[]; pickLists: PickLists }) {
  const def = REFERENCE_DEFINITIONS[slug]
  const [q, setQ] = useState("")
  const [status, setStatus] = useState<Status>("active")
  const [openId, setOpenId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [addKey, setAddKey] = useState(0)

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return rows.filter(
      (r) =>
        (status === "all" || r.active === (status === "active")) &&
        (!needle || Object.values(r.cells).some((c) => c.toLowerCase().includes(needle)))
    )
  }, [rows, q, status])

  const selected = rows.find((r) => r.id === openId) ?? null
  const primary = def.columns.find((c) => c.primary) ?? def.columns[0]
  const inactiveCount = rows.filter((r) => !r.active).length
  const emptyDefaults = Object.fromEntries(def.fields.map((f) => [f.name, f.kind === "checkbox" && f.name === "isRecyclable" ? "on" : ""]))

  return (
    <div className="space-y-4">
      <p className="max-w-2xl text-callout text-muted-foreground">{def.description}</p>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 basis-56">
          <MagnifyingGlassIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <label htmlFor="ref-search" className="sr-only">Search</label>
          <input
            id="ref-search"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={def.searchPlaceholder}
            className="h-11 w-full rounded-md border border-input bg-card pr-3 pl-9 text-body outline-none hover:border-border-strong focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 sm:h-10 sm:text-callout"
          />
        </div>
        <div role="radiogroup" aria-label="Status" className="inline-flex h-11 items-center rounded-lg bg-muted p-0.5 sm:h-10">
          {(["active", "inactive", "all"] as const).map((s) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={status === s}
              onClick={() => setStatus(s)}
              className={cn(
                "h-full rounded-md px-3 text-subhead text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/30",
                status === s && "bg-card text-foreground shadow-sm ring-1 ring-border"
              )}
            >
              {s === "active" ? "Active" : s === "inactive" ? `Deactivated${inactiveCount ? ` (${inactiveCount})` : ""}` : "All"}
            </button>
          ))}
        </div>
        <Button
          type="button"
          onClick={() => {
            setAddKey((k) => k + 1)
            setAdding(true)
          }}
          className="h-11 rounded-md px-3 text-subhead sm:h-10"
        >
          <PlusIcon className="size-4" aria-hidden /> Add {def.singular}
        </Button>
      </div>

      <div className="overflow-hidden rounded-xl border bg-card">
        {/* Column headings (desktop) */}
        <div
          className="hidden border-b bg-muted/60 px-4 py-2 text-footnote font-medium text-muted-foreground md:grid md:gap-4"
          style={{ gridTemplateColumns: gridColumns(def.columns.length) }}
        >
          {def.columns.map((c) => (
            <span key={c.key} className={cn(c.numeric && "text-right")}>{c.label}</span>
          ))}
          <span className="sr-only">Status</span>
        </div>

        {shown.length === 0 ? (
          <p className="px-4 py-10 text-center text-callout text-muted-foreground">
            {rows.length === 0 ? `No ${def.title.toLowerCase()} yet.` : "Nothing matches."}
          </p>
        ) : (
          <ul className="divide-y">
            {shown.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(r.id)}
                  className="grid w-full gap-0.5 px-4 py-3 text-left outline-none hover:bg-accent/40 focus-visible:bg-accent/60 md:items-center md:gap-4"
                >
                  {/* Phone: main line + the rest joined; desktop: one cell per column */}
                  <span className="flex items-center gap-2 md:hidden">
                    <span className={cn("truncate text-callout font-medium", primary.mono && "font-mono")}>{r.cells[primary.key]}</span>
                    {!r.active && <InactiveBadge />}
                  </span>
                  <span className="truncate text-footnote text-muted-foreground md:hidden">
                    {def.columns.filter((c) => c.key !== primary.key).map((c) => r.cells[c.key]).join(" · ")}
                  </span>
                  <span className="hidden md:contents">
                    <span className="grid items-center gap-4" style={{ gridTemplateColumns: gridColumns(def.columns.length), gridColumn: "1 / -1" }}>
                      {def.columns.map((c) => (
                        <span
                          key={c.key}
                          className={cn(
                            "truncate text-callout",
                            c.primary ? "font-medium" : "text-muted-foreground",
                            c.mono && "font-mono",
                            c.numeric && "text-right tabular-nums"
                          )}
                        >
                          {r.cells[c.key]}
                        </span>
                      ))}
                      <span className="flex justify-end">{!r.active && <InactiveBadge />}</span>
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="text-footnote text-muted-foreground">
        {shown.length} of {rows.length} shown. Items are never deleted: deactivate them to stop them being picked for new records.
      </p>

      {/* Edit */}
      <Dialog open={selected !== null} onOpenChange={(open) => !open && setOpenId(null)}>
        <DialogContent className="max-h-[92svh] gap-5 overflow-y-auto sm:max-w-2xl sm:p-7">
          {selected && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-2 pr-10">
                  <DialogTitle className="text-title-3">{selected.cells[primary.key]}</DialogTitle>
                  {!selected.active && <InactiveBadge />}
                </div>
                <DialogDescription className="text-footnote">Edit this {def.singular}. Changes are recorded in the audit log.</DialogDescription>
              </DialogHeader>
              <ReferenceFormLoader
                key={selected.id}
                slug={slug}
                id={selected.id}
                defaults={selected.values}
                pickLists={pickLists}
                onClose={() => setOpenId(null)}
              />
              <ActiveToggle key={`t-${selected.id}-${selected.active}`} slug={slug} id={selected.id} active={selected.active} singular={def.singular} />
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Add */}
      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="max-h-[92svh] gap-5 overflow-y-auto sm:max-w-2xl sm:p-7">
          <DialogHeader>
            <DialogTitle className="text-title-3">Add {def.singular}</DialogTitle>
            <DialogDescription className="text-footnote">{def.description}</DialogDescription>
          </DialogHeader>
          <ReferenceFormLoader
            key={addKey}
            slug={slug}
            id={null}
            defaults={emptyDefaults}
            pickLists={pickLists}
            onClose={() => setAdding(false)}
            onAddAnother={() => setAddKey((k) => k + 1)}
          />
        </DialogContent>
      </Dialog>
    </div>
  )
}

function ReferenceFormLoader({
  slug,
  id,
  defaults,
  pickLists,
  onClose,
  onAddAnother,
}: {
  slug: ReferenceSlug
  id: string | null
  defaults: Record<string, string>
  pickLists: PickLists
  onClose: () => void
  onAddAnother?: () => void
}) {
  return (
    <ReferenceForm
      def={REFERENCE_DEFINITIONS[slug]}
      action={saveReference.bind(null, slug, id)}
      defaults={defaults}
      pickLists={pickLists}
      mode={id ? "edit" : "create"}
      onCancel={onClose}
      onAddAnother={onAddAnother}
    />
  )
}

function ActiveToggle({ slug, id, active, singular }: { slug: ReferenceSlug; id: string; active: boolean; singular: string }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [result, setResult] = useState<ReferenceFormState | null>(null)

  function toggle() {
    const question = active
      ? `Deactivate this ${singular}? It stays on existing records but can't be picked for new ones.`
      : `Reactivate this ${singular}?`
    if (!window.confirm(question)) return
    startTransition(async () => {
      const r = await setReferenceActive(slug, id, !active)
      setResult(r)
      router.refresh()
    })
  }

  return (
    <section className="space-y-3 border-t pt-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-subhead font-semibold">Status</h3>
        <Link
          href={`/admin/audit?record=${id}&model=${REFERENCE_DEFINITIONS[slug].model}`}
          className="text-footnote text-link underline-offset-4 hover:underline"
        >
          View history in the audit log
        </Link>
      </div>
      {result?.message && <FormMessage tone={result.ok ? "success" : "error"}>{result.message}</FormMessage>}
      <Button
        type="button"
        variant="outline"
        disabled={pending}
        onClick={toggle}
        className={cn("h-11 rounded-md px-4 text-subhead sm:h-10", active && "text-destructive hover:text-destructive")}
      >
        {active ? `Deactivate ${singular}` : `Reactivate ${singular}`}
      </Button>
    </section>
  )
}

function InactiveBadge() {
  return (
    <span className="inline-flex h-5 shrink-0 items-center rounded-full bg-muted px-2 text-caption text-muted-foreground">Deactivated</span>
  )
}

/** Primary column wider than the rest, plus a narrow status column. */
function gridColumns(n: number): string {
  return `minmax(0,1.6fr) repeat(${n - 1}, minmax(0,1fr)) 6rem`
}
