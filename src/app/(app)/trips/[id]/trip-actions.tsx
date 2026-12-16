"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { FormField } from "@/components/forms/form-field"
import { controlClass } from "@/components/forms/form-field"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { notify } from "@/components/ui/toast"
import { deleteTrip, restoreTrip } from "@/lib/actions/trips"
import { cn } from "@/lib/utils"

/** Soft delete with a required reason (DQ-04), and restore for administrators. */
export function TripActions({ id, canDelete, canRestore }: { id: string; canDelete: boolean; canRestore: boolean }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState("")
  const [error, setError] = useState<string | undefined>()
  const [pending, start] = useTransition()

  function remove() {
    start(async () => {
      const r = await deleteTrip(id, reason)
      if (r.ok) {
        notify.success(r.message ?? "Trip deleted.")
        setOpen(false)
        router.push("/trips")
      } else if (r.fieldErrors?.reason) setError(r.fieldErrors.reason)
      else notify.error(r.message ?? "Couldn't delete the trip.")
    })
  }

  function restore() {
    start(async () => {
      const r = await restoreTrip(id)
      if (r.ok) notify.success(r.message ?? "Trip restored.")
      else notify.error(r.message ?? "Couldn't restore the trip.")
      router.refresh()
    })
  }

  return (
    <>
      {canRestore && (
        <Button variant="outline" className="h-11 sm:h-10" onClick={restore} disabled={pending}>
          Restore trip
        </Button>
      )}
      {canDelete && (
        <Button variant="outline" className="h-11 text-destructive sm:h-10" onClick={() => setOpen(true)}>
          Delete trip
        </Button>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="gap-5 sm:max-w-md sm:p-6">
          <DialogHeader>
            <DialogTitle className="text-title-3">Delete this trip?</DialogTitle>
            <DialogDescription className="text-footnote">
              It leaves the list and the totals. It stays in the audit log, and an administrator can restore it.
            </DialogDescription>
          </DialogHeader>
          <FormField id="delete-reason" label="Reason" error={error}>
            {(p) => (
              <textarea
                {...p}
                rows={3}
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value)
                  setError(undefined)
                }}
                placeholder="For example: entered twice by mistake"
                className={cn(controlClass, "h-auto py-2.5")}
              />
            )}
          </FormField>
          <div className="flex flex-col-reverse gap-3 border-t pt-4 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={remove} disabled={pending}>
              {pending ? "Deleting…" : "Delete trip"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
