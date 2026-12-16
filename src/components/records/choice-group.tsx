import { cn } from "@/lib/utils"

/** Large radio buttons as a segmented choice, with no default (DQ-02). */
export function ChoiceGroup({
  name,
  label,
  choices,
  value,
  error,
  onChange,
}: {
  name: string
  label: string
  choices: readonly { value: string; label: string }[]
  value?: string
  error?: string
  onChange?: (value: string) => void
}) {
  return (
    <fieldset className="space-y-1.5" aria-invalid={error ? true : undefined} aria-describedby={error ? `${name}-error` : undefined}>
      <legend className="mb-1.5 text-subhead font-medium">{label}</legend>
      <div className={cn("grid gap-2", choices.length === 2 ? "grid-cols-2" : choices.length === 4 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-1 sm:grid-cols-3")}>
        {choices.map((c) => (
          <label
            key={c.value}
            className={cn(
              "flex h-11 cursor-pointer items-center justify-center rounded-md border bg-card px-3 text-center text-callout font-medium transition-colors hover:border-border-strong sm:h-10",
              "has-checked:border-foreground has-checked:bg-foreground has-checked:text-background",
              "has-focus-visible:ring-3 has-focus-visible:ring-ring/30",
              error && "border-destructive"
            )}
          >
            <input
              type="radio"
              name={name}
              value={c.value}
              defaultChecked={value === c.value}
              onChange={onChange ? () => onChange(c.value) : undefined}
              className="sr-only"
            />
            {c.label}
          </label>
        ))}
      </div>
      {error && (
        <p id={`${name}-error`} className="text-footnote text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  )
}
