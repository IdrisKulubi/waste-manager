"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { FormField, controlClass } from "@/components/forms/form-field"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { notify } from "@/components/ui/toast"
import type { RecordFormState } from "@/lib/records/rules"
import { cn } from "@/lib/utils"

/** Soft delete with a required reason (DQ-04), and restore for administrators. Any record type. */
export function RecordActions({
  id,
  noun,
  listHref,
  canDelete,
  canRestore,
  onDelete,
  onRestore,
}: {
  id: string
  /** "trip", "intake", "disposal" */
  noun: string
  listHref: string
  canDelete: boolean
  canRestore: boolean
  onDelete: (id: string, reason: string) => Promise<RecordFormState>
  onRestore: (id: string) => Promise<RecordFormState>
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState("")
  const [error, setError] = useState<string | undefined>()
  const [pending, start] = useTransition()

  function remove() {
    start(async () => {
      const r = await onDelete(id, reason)
      if (r.ok) {
        notify.success(r.message ?? "Deleted.")
        setOpen(false)
        router.push(listHref)
      } else if (r.fieldErrors?.reason) setError(r.fieldErrors.reason)
      else notify.error(r.message ?? `Couldn't delete the ${noun}.`)
    })
  }

  function restore() {
    start(async () => {
      const r = await onRestore(id)
      if (r.ok) notify.success(r.message ?? "Restored.")
      else notify.error(r.message ?? `Couldn't restore the ${noun}.`)
      router.refresh()
    })
  }

  return (
    <>
      {canRestore && (
        <Button variant="outline" className="h-11 sm:h-10" onClick={restore} disabled={pending}>
          Restore {noun}
        </Button>
      )}
      {canDelete && (
        <Button variant="outline" className="h-11 text-destructive sm:h-10" onClick={() => setOpen(true)}>
          Delete {noun}
        </Button>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="gap-5 sm:max-w-md sm:p-6">
          <DialogHeader>
            <DialogTitle className="text-title-3">Delete this {noun}?</DialogTitle>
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
              {pending ? "Deleting…" : `Delete ${noun}`}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
