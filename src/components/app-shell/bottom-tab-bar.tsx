"use client"

import { useEffect, useId, useRef, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { CaretRightIcon } from "@phosphor-icons/react"
import { cn } from "@/lib/utils"
import { isActivePath, type NavItem } from "@/lib/nav"
import { NavIcon } from "./nav-icon"

/**
 * Mobile (< 1024 px) bottom tab bar, max 5 tabs (DESIGN §7.2).
 * Translucent material; content scrolls underneath. Respects the iPhone home indicator.
 *
 * "More" opens a floating panel just above the bar, over the current page (the page
 * stays visible around it), instead of going to a separate screen. The /more page
 * stays as a fallback for a direct link.
 */
export function BottomTabBar({ tabs, more }: { tabs: NavItem[]; more: NavItem[] }) {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [openedAt, setOpenedAt] = useState(pathname)
  const panelId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  // Close when the page changes (an item was chosen, or back/forward).
  if (open && pathname !== openedAt) setOpen(false)

  const toggle = () => {
    setOpenedAt(pathname)
    setOpen((o) => !o)
  }

  useEffect(() => {
    if (!open) return
    panelRef.current?.querySelector<HTMLElement>("a")?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [open])

  const moreActive = open || more.some((item) => isActivePath(pathname, item.href))

  return (
    <>
      {open ? (
        <>
          {/* Light scrim: the page stays visible; tapping it closes the menu. */}
          <div aria-hidden="true" className="fixed inset-0 z-40 bg-black/25 motion-safe:animate-in motion-safe:fade-in-0 lg:hidden" onClick={() => setOpen(false)} />
          <div
            id={panelId}
            ref={panelRef}
            role="dialog"
            aria-modal="false"
            aria-label="More"
            className={cn(
              "fixed inset-x-3 z-50 mx-auto max-w-lg lg:hidden",
              "bottom-[calc(3.5rem+env(safe-area-inset-bottom)+0.5rem)]",
              "max-h-[min(70svh,34rem)] overflow-y-auto overscroll-contain rounded-2xl border bg-popover p-1.5 text-popover-foreground shadow-2xl",
              "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-150"
            )}
          >
            <ul className="space-y-0.5">
              {more.map((item, i) => {
                const active = isActivePath(pathname, item.href)
                const startsGroup = i > 0 && item.section !== more[i - 1].section
                return (
                  <li key={item.key} className={cn(startsGroup && "mt-1.5 border-t pt-1.5")}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setOpen(false)}
                      className={cn(
                        "flex h-12 items-center gap-3 rounded-lg px-3 text-body outline-none transition-colors",
                        "hover:bg-accent focus-visible:bg-accent active:bg-accent",
                        active ? "bg-accent font-medium text-foreground" : "text-foreground/85"
                      )}
                    >
                      <NavIcon name={item.icon} weight={active ? "fill" : "regular"} className="size-5 shrink-0" />
                      <span className="flex-1">{item.label}</span>
                      <CaretRightIcon aria-hidden className="size-4 text-muted-foreground" />
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        </>
      ) : null}

      <nav
        aria-label="Main navigation"
        className="material-bar fixed inset-x-0 bottom-0 z-50 border-t pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <ul className="mx-auto flex max-w-lg">
          {tabs.map((tab) => {
            const itemClass = "flex h-14 w-full flex-col items-center justify-center gap-0.5 text-caption font-medium outline-none transition-colors focus-visible:bg-accent/60 active:bg-accent/40"
            if (tab.key === "more") {
              return (
                <li key={tab.key} className="flex-1">
                  <button
                    ref={buttonRef}
                    type="button"
                    aria-expanded={open}
                    aria-controls={open ? panelId : undefined}
                    aria-haspopup="dialog"
                    onClick={toggle}
                    className={cn(itemClass, moreActive ? "text-primary" : "text-muted-foreground")}
                  >
                    <NavIcon name={tab.icon} weight={moreActive ? "fill" : "regular"} className="size-6" />
                    {tab.label}
                  </button>
                </li>
              )
            }
            const active = !open && isActivePath(pathname, tab.href)
            return (
              <li key={tab.key} className="flex-1">
                <Link
                  href={tab.href}
                  aria-current={isActivePath(pathname, tab.href) ? "page" : undefined}
                  onClick={() => setOpen(false)}
                  className={cn(itemClass, active ? "text-primary" : "text-muted-foreground")}
                >
                  <NavIcon name={tab.icon} weight={active ? "fill" : "regular"} className="size-6" />
                  {tab.label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
    </>
  )
}
