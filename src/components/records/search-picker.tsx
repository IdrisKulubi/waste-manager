"use client"

import { useId, useMemo, useState } from "react"
import { controlClass } from "@/components/forms/form-field"
import { cn } from "@/lib/utils"

/**
 * A searchable picker for long lists (members): type part of a name or number,
 * pick from the matches. Posts the chosen value in a hidden input `name`.
 */
export function SearchPicker({
  name,
  label,
  options,
  defaultValue,
  error,
  hint,
  placeholder = "Type a name or number",
  onChange,
}: {
  name: string
  label: string
  options: { value: string; label: string }[]
  defaultValue?: string
  error?: string
  hint?: string
  placeholder?: string
  onChange?: (value: string) => void
}) {
  const id = useId()
  const initial = options.find((o) => o.value === defaultValue) ?? null
  const [selected, setSelected] = useState(initial)
  const [text, setText] = useState(initial?.label ?? "")
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)

  const matches = useMemo(() => {
    const q = text.trim().toLowerCase()
    if (!q || (selected && text === selected.label)) return options.slice(0, 8)
    const words = q.split(/\s+/)
    return options.filter((o) => words.every((w) => o.label.toLowerCase().includes(w))).slice(0, 8)
  }, [options, text, selected])

  const choose = (o: { value: string; label: string }) => {
    setSelected(o)
    setText(o.label)
    setOpen(false)
    onChange?.(o.value)
  }

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-subhead font-medium">
        {label}
      </label>
      <div className="relative">
        <input type="hidden" name={name} value={selected?.value ?? ""} />
        <input
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
          autoComplete="off"
          placeholder={placeholder}
          value={text}
          className={cn(controlClass)}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onChange={(e) => {
            setText(e.target.value)
            setOpen(true)
            setActive(0)
            if (selected) {
              setSelected(null)
              onChange?.("")
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault()
              setOpen(true)
              setActive((a) => Math.min(a + 1, matches.length - 1))
            } else if (e.key === "ArrowUp") {
              e.preventDefault()
              setActive((a) => Math.max(a - 1, 0))
            } else if (e.key === "Enter" && open && matches[active]) {
              e.preventDefault()
              choose(matches[active])
            } else if (e.key === "Escape") setOpen(false)
          }}
        />
        {open && (
          <ul id={`${id}-list`} role="listbox" className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-md border bg-popover p-1 shadow-md">
            {matches.length === 0 ? (
              <li className="px-3 py-2 text-callout text-muted-foreground">No match.</li>
            ) : (
              matches.map((o, i) => (
                <li
                  key={o.value}
                  role="option"
                  aria-selected={i === active}
                  onMouseDown={(e) => {
                    e.preventDefault()
                    choose(o)
                  }}
                  onMouseEnter={() => setActive(i)}
                  className={cn("cursor-pointer rounded px-3 py-2.5 text-callout sm:py-2", i === active && "bg-muted")}
                >
                  {o.label}
                </li>
              ))
            )}
          </ul>
        )}
      </div>
      {error ? (
        <p id={`${id}-error`} className="text-footnote text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-footnote text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  )
}
