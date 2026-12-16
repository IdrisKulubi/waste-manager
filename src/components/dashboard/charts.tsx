"use client"

import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, XAxis, YAxis } from "recharts"
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"

/**
 * Dashboard charts (DESIGN.md §10.3): Recharts through the shadcn chart wrapper.
 * Data arrives ready to plot (plain numbers) from the server page; this file only draws.
 */

export type Unit = "t" | "kg" | "kes" | "members"

export interface Series {
  key: string
  label: string
  /** A CSS colour, e.g. "var(--indicator-received)". */
  color: string
}

const nf = (max: number) => new Intl.NumberFormat("en-KE", { maximumFractionDigits: max })

/** Exact value for tooltips. */
function exact(unit: Unit, v: number) {
  switch (unit) {
    case "t":
      return `${nf(2).format(v)} t`
    case "kg":
      return `${nf(2).format(v)} kg`
    case "kes":
      return `KES ${nf(0).format(v)}`
    default:
      return nf(0).format(v)
  }
}

/** Short axis label: 12 t, KES 45k. */
function short(unit: Unit, v: number) {
  const compact = new Intl.NumberFormat("en-KE", { notation: "compact", maximumFractionDigits: Math.abs(v) < 10 ? 2 : 1 }).format(v)
  if (unit === "kes") return `KES ${compact}`
  if (unit === "t") return `${compact} t`
  if (unit === "kg") return `${compact} kg`
  return compact
}

const HEIGHT = "h-60 w-full sm:h-[300px]"
const AXIS = { tickLine: false, axisLine: false, tick: { fontSize: 12 } } as const

function config(series: Series[]): ChartConfig {
  return Object.fromEntries(series.map((s) => [s.key, { label: s.label, color: s.color }]))
}

function tooltip(unit: Unit, series: Series[]) {
  const label = (key: string) => series.find((s) => s.key === key)?.label ?? key
  return (
    <ChartTooltip
      content={
        <ChartTooltipContent
          formatter={(value, name, item) => (
            <div className="flex w-full items-center gap-2">
              <span className="size-2.5 shrink-0 rounded-[2px]" style={{ background: (item.payload?.fill as string) ?? item.color }} aria-hidden="true" />
              <span className="text-muted-foreground">{label(String(name))}</span>
              <span className="ml-auto pl-3 font-mono font-medium tabular-nums text-foreground">{exact(unit, Number(value))}</span>
            </div>
          )}
        />
      }
    />
  )
}

/** Monthly lines (County chart 1). */
export function TrendChart({ data, series, unit, label }: { data: Array<Record<string, number | string>>; series: Series[]; unit: Unit; label: string }) {
  return (
    <ChartContainer config={config(series)} className={HEIGHT} role="img" aria-label={label}>
      <LineChart data={data} margin={{ left: 4, right: 8, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" {...AXIS} interval="preserveStartEnd" minTickGap={16} />
        <YAxis {...AXIS} width={56} tickFormatter={(v: number) => short(unit, v)} />
        {tooltip(unit, series)}
        <ChartLegend content={<ChartLegendContent />} />
        {series.map((s) => (
          <Line key={s.key} dataKey={s.key} type="monotone" stroke={`var(--color-${s.key})`} strokeWidth={2} dot={false} isAnimationActive={false} />
        ))}
      </LineChart>
    </ChartContainer>
  )
}

/** Monthly bars, one series (cooperative chart 1). */
export function MonthBars({ data, series, unit, label }: { data: Array<Record<string, number | string>>; series: Series; unit: Unit; label: string }) {
  return (
    <ChartContainer config={config([series])} className={HEIGHT} role="img" aria-label={label}>
      <BarChart data={data} margin={{ left: 4, right: 8, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" {...AXIS} interval="preserveStartEnd" minTickGap={16} />
        <YAxis {...AXIS} width={64} tickFormatter={(v: number) => short(unit, v)} />
        {tooltip(unit, [series])}
        <Bar dataKey={series.key} fill={`var(--color-${series.key})`} radius={[3, 3, 0, 0]} isAnimationActive={false} />
      </BarChart>
    </ChartContainer>
  )
}

/**
 * Horizontal bars, one per category, each with its own colour (materials by group
 * colour, §3.3). Horizontal so long names fit on a phone.
 */
export function CategoryBars({ data, unit, label, seriesLabel }: { data: { label: string; value: number; color: string }[]; unit: Unit; label: string; seriesLabel: string }) {
  const series = [{ key: "value", label: seriesLabel, color: "var(--foreground)" }]
  return (
    <ChartContainer config={config(series)} className="w-full" style={{ height: Math.max(160, data.length * 36 + 40) }} role="img" aria-label={label}>
      <BarChart data={data} layout="vertical" margin={{ left: 4, right: 12 }}>
        <CartesianGrid horizontal={false} />
        <XAxis type="number" {...AXIS} tickFormatter={(v: number) => short(unit, v)} />
        <YAxis type="category" dataKey="label" {...AXIS} width={92} />
        {tooltip(unit, series)}
        <Bar dataKey="value" radius={[0, 3, 3, 0]} isAnimationActive={false}>
          {data.map((d) => (
            <Cell key={d.label} fill={d.color} />
          ))}
        </Bar>
      </BarChart>
    </ChartContainer>
  )
}

/** Grouped horizontal bars (tonnes by site; members by age band and sex). */
export function GroupedBars({ data, series, unit, label }: { data: Array<Record<string, number | string>>; series: Series[]; unit: Unit; label: string }) {
  return (
    <ChartContainer config={config(series)} className="w-full" style={{ height: Math.max(200, data.length * series.length * 18 + 80) }} role="img" aria-label={label}>
      <BarChart data={data} layout="vertical" margin={{ left: 4, right: 12 }}>
        <CartesianGrid horizontal={false} />
        <XAxis type="number" {...AXIS} tickFormatter={(v: number) => short(unit, v)} allowDecimals={unit !== "members"} />
        <YAxis type="category" dataKey="label" {...AXIS} width={92} />
        {tooltip(unit, series)}
        <ChartLegend content={<ChartLegendContent />} />
        {series.map((s) => (
          <Bar key={s.key} dataKey={s.key} fill={`var(--color-${s.key})`} radius={[0, 3, 3, 0]} isAnimationActive={false} />
        ))}
      </BarChart>
    </ChartContainer>
  )
}
