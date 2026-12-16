"use client"

import * as React from "react"
import { Toast as ToastPrimitive } from "@base-ui/react/toast"
import { cn } from "@/lib/utils"

import { XIcon, SpinnerGapIcon } from "@phosphor-icons/react"

/*
 * Toasts in Vercel's style (DESIGN.md §11.1): a solid colour card, one short message in
 * white, and either a close button or "Dismiss" + one action. Use the `notify` helpers
 * at the bottom of this file; don't call the Base UI manager directly.
 */

const toast = ToastPrimitive.createToastManager()

export type ToastTone = "default" | "info" | "success" | "warning" | "error" | "loading"

const TONE_CLASS: Record<ToastTone, string> = {
  default: "bg-foreground text-background",
  info: "bg-toast-info text-white",
  success: "bg-toast-success text-white",
  warning: "bg-toast-warning text-[#171717]",
  error: "bg-toast-danger text-white",
  loading: "bg-foreground text-background",
}

function toneOf(type: string | undefined): ToastTone {
  return type && type in TONE_CLASS ? (type as ToastTone) : "default"
}

function ToastProvider({ ...props }: ToastPrimitive.Provider.Props) {
  return <ToastPrimitive.Provider {...props} />
}

function ToastPortal({ ...props }: ToastPrimitive.Portal.Props) {
  return <ToastPrimitive.Portal data-slot="toast-portal" {...props} />
}

function ToastViewport({ className, ...props }: ToastPrimitive.Viewport.Props) {
  return (
    <ToastPrimitive.Viewport
      data-slot="toast-viewport"
      className={cn(
        "pointer-events-none fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-[60] mx-auto w-auto max-w-md outline-none sm:right-6 sm:left-auto sm:mx-0 sm:w-full lg:bottom-6",
        className
      )}
      {...props}
    />
  )
}

function Toast({ className, ...props }: ToastPrimitive.Root.Props) {
  return (
    <ToastPrimitive.Root
      data-slot="toast"
      className={cn(
        "group/toast pointer-events-auto absolute right-0 bottom-0 z-[calc(1000-var(--toast-index))] w-full origin-bottom rounded-xl shadow-lg will-change-transform outline-none select-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
        "[--gap:0.75rem] [--height:var(--toast-frontmost-height,var(--toast-height))] [--offset-y:calc(var(--toast-offset-y)*-1+calc(var(--toast-index)*var(--gap)*-1)+var(--toast-swipe-movement-y))] [--peek:0.75rem] [--scale:calc(max(0,1-(var(--toast-index)*0.1)))] [--shrink:calc(1-var(--scale))]",
        "h-(--height) [transform:translateX(var(--toast-swipe-movement-x))_translateY(calc(var(--toast-swipe-movement-y)-(var(--toast-index)*var(--peek))-(var(--shrink)*var(--height))))_scale(var(--scale))] [transition:transform_500ms_cubic-bezier(0.22,1,0.36,1),opacity_500ms,height_150ms]",
        "after:absolute after:top-full after:left-0 after:h-[calc(var(--gap)+1px)] after:w-full after:content-['']",
        "data-expanded:h-(--toast-height) data-expanded:[transform:translateX(var(--toast-swipe-movement-x))_translateY(var(--offset-y))]",
        "data-limited:opacity-0 data-starting-style:[transform:translateY(150%)]",
        "[&[data-ending-style]:not([data-limited]):not([data-swipe-direction])]:[transform:translateY(150%)]",
        "data-ending-style:data-[swipe-direction=down]:[transform:translateY(calc(var(--toast-swipe-movement-y)+150%))]",
        "data-ending-style:data-[swipe-direction=left]:[transform:translateX(calc(var(--toast-swipe-movement-x)-150%))_translateY(var(--offset-y))]",
        "data-ending-style:data-[swipe-direction=right]:[transform:translateX(calc(var(--toast-swipe-movement-x)+150%))_translateY(var(--offset-y))]",
        "data-ending-style:data-[swipe-direction=up]:[transform:translateY(calc(var(--toast-swipe-movement-y)-150%))]",
        "data-expanded:data-ending-style:data-[swipe-direction=down]:[transform:translateY(calc(var(--toast-swipe-movement-y)+150%))]",
        "data-expanded:data-ending-style:data-[swipe-direction=left]:[transform:translateX(calc(var(--toast-swipe-movement-x)-150%))_translateY(var(--offset-y))]",
        "data-expanded:data-ending-style:data-[swipe-direction=right]:[transform:translateX(calc(var(--toast-swipe-movement-x)+150%))_translateY(var(--offset-y))]",
        "data-expanded:data-ending-style:data-[swipe-direction=up]:[transform:translateY(calc(var(--toast-swipe-movement-y)-150%))]",
        className
      )}
      {...props}
    />
  )
}

function ToastContent({ className, ...props }: ToastPrimitive.Content.Props) {
  return (
    <ToastPrimitive.Content
      data-slot="toast-content"
      className={cn(
        "flex h-full flex-col gap-3 overflow-hidden px-5 py-4 transition-opacity duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] data-behind:opacity-0 data-expanded:opacity-100",
        className
      )}
      {...props}
    />
  )
}

function ToastTitle({ className, ...props }: ToastPrimitive.Title.Props) {
  return (
    <ToastPrimitive.Title
      data-slot="toast-title"
      className={cn("text-callout font-medium text-pretty", className)}
      {...props}
    />
  )
}

function ToastDescription({
  className,
  ...props
}: ToastPrimitive.Description.Props) {
  return (
    <ToastPrimitive.Description
      data-slot="toast-description"
      className={cn("text-footnote opacity-85", className)}
      {...props}
    />
  )
}

function ToastAction({ className, ...props }: ToastPrimitive.Action.Props) {
  return (
    <ToastPrimitive.Action
      data-slot="toast-action"
      className={cn(
        "inline-flex h-9 shrink-0 items-center rounded-md bg-white/90 px-3 text-subhead text-[#171717] outline-none hover:bg-white focus-visible:ring-3 focus-visible:ring-white/50",
        className
      )}
      {...props}
    />
  )
}

/** Close: an X when the toast has no action, "Dismiss" next to an action. */
function ToastClose({ className, children, ...props }: ToastPrimitive.Close.Props) {
  return (
    <ToastPrimitive.Close
      data-slot="toast-close"
      aria-label={children ? undefined : "Close"}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-md outline-none focus-visible:ring-3 focus-visible:ring-current/40",
        children ? "h-9 px-2 text-subhead hover:underline" : "size-8 -mr-1.5 opacity-90 hover:bg-current/15 hover:opacity-100",
        className
      )}
      {...props}
    >
      {children ?? <XIcon className="size-5" aria-hidden="true" />}
    </ToastPrimitive.Close>
  )
}

function ToastList() {
  const { toasts } = ToastPrimitive.useToastManager()

  return toasts.map((t) => {
    const tone = toneOf(t.type)
    const hasAction = Boolean(t.actionProps)
    return (
      <Toast key={t.id} toast={t} className={TONE_CLASS[tone]}>
        <ToastContent>
          <div className="flex items-start gap-3">
            {tone === "loading" && <SpinnerGapIcon className="mt-0.5 size-5 shrink-0 animate-spin" aria-hidden="true" />}
            <div className="flex min-w-0 flex-1 flex-col gap-1 py-1">
              <ToastTitle />
              {t.description ? <ToastDescription /> : null}
            </div>
            {!hasAction && tone !== "loading" && <ToastClose />}
          </div>
          {hasAction && (
            <div className="flex items-center justify-end gap-3">
              <ToastClose>Dismiss</ToastClose>
              <ToastAction />
            </div>
          )}
        </ToastContent>
      </Toast>
    )
  })
}

function Toaster({
  children,
  toastManager = toast,
  ...props
}: ToastPrimitive.Provider.Props) {
  return (
    <ToastProvider toastManager={toastManager} {...props}>
      {children}
      <ToastPortal>
        <ToastViewport>
          <ToastList />
        </ToastViewport>
      </ToastPortal>
    </ToastProvider>
  )
}

interface NotifyOptions {
  description?: string
  /** One button, e.g. { label: "Undo", onClick }. Adds "Dismiss" next to it. */
  action?: { label: string; onClick: () => void }
  /** ms; default 4000 (6000 with an action, 0 = stays until closed). */
  timeout?: number
}

function show(tone: ToastTone, message: string, opts: NotifyOptions = {}): string {
  return toast.add({
    title: message,
    description: opts.description,
    type: tone === "default" ? undefined : tone,
    priority: tone === "error" || tone === "warning" ? "high" : "low",
    timeout: opts.timeout ?? (tone === "loading" ? 0 : opts.action ? 6000 : 4000),
    actionProps: opts.action ? { children: opts.action.label, onClick: opts.action.onClick } : undefined,
  })
}

/**
 * Show a toast. Colours: default (black/white), info (blue), success (green),
 * warning (amber), error (red). Keep the message short: "Ward added."
 */
export const notify = Object.assign((message: string, opts?: NotifyOptions) => show("default", message, opts), {
  info: (message: string, opts?: NotifyOptions) => show("info", message, opts),
  success: (message: string, opts?: NotifyOptions) => show("success", message, opts),
  warning: (message: string, opts?: NotifyOptions) => show("warning", message, opts),
  error: (message: string, opts?: NotifyOptions) => show("error", message, opts),
  loading: (message: string, opts?: NotifyOptions) => show("loading", message, opts),
  /** Turn a loading toast into its result. */
  update: (id: string, tone: Exclude<ToastTone, "loading">, message: string) =>
    toast.update(id, { title: message, type: tone === "default" ? undefined : tone, timeout: 4000 }),
  dismiss: (id?: string) => toast.close(id),
})

const createToastManager = ToastPrimitive.createToastManager
const useToastManager = ToastPrimitive.useToastManager

export {
  Toaster,
  Toast,
  ToastAction,
  ToastClose,
  ToastContent,
  ToastDescription,
  ToastPortal,
  ToastProvider,
  ToastTitle,
  ToastViewport,
  createToastManager,
  toast,
  useToastManager,
}
