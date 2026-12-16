"use client"

import { Button } from "@/components/ui/button"
import { notify } from "@/components/ui/toast"

export function ToastDemo() {
  const items: Array<[string, () => void]> = [
    ["Success", () => notify.success("Ward added.")],
    ["Success + action", () => notify.success("Truck trip saved.", { action: { label: "View trip", onClick: () => notify("Opening trip…") } })],
    ["Info", () => notify.info("Reference data updated. Reload open forms to see the change.")],
    ["Warning", () => notify.warning("This trip is heavier than the truck's capacity.", { description: "Check the weight before the day is approved." })],
    ["Error", () => notify.error("Couldn't save. Check your connection and try again.")],
    ["Error + action", () => notify.error("Couldn't export the report.", { action: { label: "Try again", onClick: () => notify.success("Report exported.") } })],
    ["Default", () => notify("Copied to clipboard.")],
    [
      "Loading → done",
      () => {
        const id = notify.loading("Exporting report…")
        setTimeout(() => notify.update(id, "success", "Report exported."), 1500)
      },
    ],
  ]
  return (
    <div className="flex flex-wrap gap-2">
      {items.map(([label, run]) => (
        <Button key={label} variant="outline" onClick={run}>
          {label}
        </Button>
      ))}
    </div>
  )
}
