"use client"

import { useState } from "react"
import { PlusIcon, TrashIcon } from "@phosphor-icons/react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/**
 * Inline material lines (sorting, sales): add and remove rows; each row posts
 * parallel arrays (lineMaterial[], lineKg[], …) that the server reads with readLines().
 */

export type LineRow<T> = T & { key: number }

/** Rows from a record's saved lines (or one blank row). */
export function useLineRows<T extends Record<string, string>>(initialJson: string | undefined, blank: T) {
  const [rows, setRows] = useState<LineRow<T>[]>(() => {
    let parsed: T[] = []
    try {
      parsed = initialJson ? (JSON.parse(initialJson) as T[]) : []
    } catch {
      parsed = []
    }
    const list = parsed.length ? parsed : [blank]
    return list.map((r, i) => ({ ...blank, ...r, key: i }))
  })
  const [next, setNext] = useState(rows.length)
  return {
    rows,
    add: () => {
      setRows((r) => [...r, { ...blank, key: next }])
      setNext((n) => n + 1)
    },
    remove: (key: number) => setRows((r) => (r.length === 1 ? [{ ...blank, key: r[0]!.key }] : r.filter((x) => x.key !== key))),
    update: (key: number, field: keyof T, value: string) => setRows((r) => r.map((x) => (x.key === key ? { ...x, [field]: value } : x))),
  }
}

/** The bordered list of rows with an "Add material" button underneath. */
export function LineList({
  label,
  error,
  children,
  onAdd,
  footer,
}: {
  label: string
  error?: string
  children: React.ReactNode
  /** Omit to hide "Add material" (editing a single line). */
  onAdd?: () => void
  footer?: React.ReactNode
}) {
  return (
    <fieldset className="space-y-2" aria-describedby={error ? "lines-error" : undefined}>
      <legend className="mb-1.5 text-subhead font-medium">{label}</legend>
      <div className={cn("divide-y rounded-xl border bg-card", error && "border-destructive")}>{children}</div>
      {error && (
        <p id="lines-error" className="text-footnote text-destructive">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {onAdd ? (
          <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={onAdd}>
            <PlusIcon className="size-4" aria-hidden="true" />
            Add material
          </Button>
        ) : (
          <span />
        )}
        {footer}
      </div>
    </fieldset>
  )
}

export function RemoveLineButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="grid size-11 shrink-0 place-items-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-destructive focus-visible:ring-3 focus-visible:ring-ring/30 sm:size-10"
    >
      <TrashIcon className="size-5" aria-hidden="true" />
    </button>
  )
}

/** Small error under a cell. */
export function CellError({ message }: { message?: string }) {
  return message ? <p className="mt-1 text-footnote text-destructive">{message}</p> : null
}
