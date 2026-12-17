"use client"

import dynamic from "next/dynamic"
import { Skeleton } from "@/components/ui/skeleton"

/**
 * The dashboard charts, split into their own chunk so Recharts (the heaviest
 * client library in the app) downloads in parallel and never blocks the rest of
 * the page from becoming interactive. Pages import charts from here.
 */

const loading = () => <Skeleton className="h-60 w-full rounded-xl sm:h-[300px]" />

export const TrendChart = dynamic(() => import("./charts").then((m) => m.TrendChart), { loading })
export const MonthBars = dynamic(() => import("./charts").then((m) => m.MonthBars), { loading })
export const CategoryBars = dynamic(() => import("./charts").then((m) => m.CategoryBars), { loading })
export const GroupedBars = dynamic(() => import("./charts").then((m) => m.GroupedBars), { loading })
export type { Series, Unit } from "./charts"
