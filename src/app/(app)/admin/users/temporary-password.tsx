"use client"

import { useState } from "react"
import { CheckIcon, CopyIcon } from "@phosphor-icons/react"

/** Shows a temporary password once, with a copy button. It is never stored in plain text. */
export function TemporaryPassword({ message, password }: { message: string; password: string }) {
  const [copied, setCopied] = useState(false)

  return (
    <div role="status" className="space-y-3 rounded-xl border border-success/30 bg-success-bg p-4">
      <p className="text-callout">{message}</p>
      <div className="flex items-center gap-2">
        <code className="flex-1 rounded-lg bg-background px-3 py-2.5 font-mono text-title-3 tracking-wider select-all">
          {password}
        </code>
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(password)
            setCopied(true)
          }}
          className="inline-flex h-11 sm:h-10 items-center gap-1.5 rounded-md border bg-background px-3 text-callout font-medium"
        >
          {copied ? <CheckIcon className="size-5" aria-hidden /> : <CopyIcon className="size-5" aria-hidden />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <p className="text-footnote text-muted-foreground">
        Give it to the person directly. It will not be shown again; if it is lost, reset the password.
      </p>
    </div>
  )
}
