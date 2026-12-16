"use client"

import Link from "next/link"
import { useState } from "react"
import { PlusIcon } from "@phosphor-icons/react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { createUser, updateUser } from "@/lib/actions/users"
import { isSiteBound, ROLE_LABELS, type AppRole } from "@/lib/auth/roles"
import type { PickOption } from "@/lib/reference/queries"
import { formatDateTime } from "@/lib/format"
import { AccountActions } from "./account-actions"
import { UserForm } from "./user-form"
import { UserStatusBadge } from "./user-status-badge"

export interface UserListItem {
  id: string
  username: string
  fullName: string
  phone: string | null
  email: string | null
  role: AppRole
  siteId: string | null
  siteName: string | null
  isActive: boolean
  mustChangePassword: boolean
  lockedUntil: Date | null
  lastLogin: Date | null
}

const EMPTY = { username: "", fullName: "", phone: "", email: "", role: "", siteId: "" }

/** User list; clicking a user (or "Add user") opens the form in a pop-up on this page. */
export function UsersList({
  users,
  currentUserId,
  siteOptions,
}: {
  users: UserListItem[]
  currentUserId: string
  siteOptions: PickOption[]
}) {
  const [openId, setOpenId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [addKey, setAddKey] = useState(0)
  const now = new Date()
  const selected = users.find((u) => u.id === openId) ?? null
  const isLocked = (u: UserListItem) => u.lockedUntil !== null && new Date(u.lockedUntil) > now

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-callout text-muted-foreground">
          {users.length} {users.length === 1 ? "user" : "users"}
        </p>
        <button
          type="button"
          onClick={() => {
            setAddKey((k) => k + 1)
            setAdding(true)
          }}
          className="inline-flex h-11 sm:h-10 items-center gap-2 rounded-md bg-primary px-4 text-callout font-medium text-primary-foreground outline-none hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/40"
        >
          <PlusIcon className="size-5" aria-hidden /> Add user
        </button>
      </div>

      {users.length === 0 ? (
        <p className="rounded-xl border bg-card p-6 text-center text-callout text-muted-foreground">
          No users match these filters.
        </p>
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card text-card-foreground">
          {users.map((u) => (
            <li key={u.id}>
              <button
                type="button"
                onClick={() => setOpenId(u.id)}
                className="grid w-full gap-1 px-4 py-3 text-left outline-none hover:bg-accent/40 focus-visible:bg-accent/60 sm:grid-cols-[1.5fr_1fr_1fr_auto] sm:items-center sm:gap-4"
              >
                <span className="min-w-0">
                  <span className="block truncate text-body font-medium">{u.fullName}</span>
                  <span className="block truncate text-footnote text-muted-foreground">
                    {u.username}
                    {u.phone ? ` · ${u.phone}` : ""}
                  </span>
                </span>
                <span className="min-w-0 text-callout">
                  {ROLE_LABELS[u.role]}
                  {u.siteName && <span className="block truncate text-footnote text-muted-foreground">{u.siteName}</span>}
                  {isSiteBound(u.role) && !u.siteId && <span className="block text-footnote text-warning">No site yet</span>}
                </span>
                <span className="text-footnote text-muted-foreground">
                  Last sign-in: {u.lastLogin ? formatDateTime(u.lastLogin) : "never"}
                </span>
                <UserStatusBadge isActive={u.isActive} locked={isLocked(u)} mustChangePassword={u.mustChangePassword} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Edit user */}
      <Dialog open={selected !== null} onOpenChange={(open) => !open && setOpenId(null)}>
        <DialogContent className="max-h-[92svh] gap-5 overflow-y-auto sm:max-w-3xl sm:p-7">
          {selected && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-2 pr-10">
                  <DialogTitle className="text-title-3">{selected.fullName}</DialogTitle>
                  <UserStatusBadge
                    isActive={selected.isActive}
                    locked={isLocked(selected)}
                    mustChangePassword={selected.mustChangePassword}
                  />
                </div>
                <DialogDescription className="text-footnote">
                  {ROLE_LABELS[selected.role]}
                  {selected.siteName ? ` at ${selected.siteName}` : ""} · Last sign-in:{" "}
                  {selected.lastLogin ? formatDateTime(selected.lastLogin) : "never"}
                  {isLocked(selected) && selected.lockedUntil
                    ? ` · Locked until ${formatDateTime(selected.lockedUntil)}`
                    : ""}
                </DialogDescription>
              </DialogHeader>

              <UserForm
                siteOptions={siteOptions}
                key={selected.id}
                action={updateUser.bind(null, selected.id)}
                mode="edit"
                onCancel={() => setOpenId(null)}
                defaults={{
                  username: selected.username,
                  fullName: selected.fullName,
                  phone: selected.phone ?? "",
                  email: selected.email ?? "",
                  role: selected.role,
                  siteId: selected.siteId ?? "",
                }}
              />

              <section className="space-y-3 border-t pt-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-subhead font-semibold">Account</h3>
                  <Link
                    href={`/admin/audit?record=${selected.id}&model=user`}
                    className="text-footnote text-link underline-offset-4 hover:underline"
                  >
                    View history in the audit log
                  </Link>
                </div>
                <AccountActions
                  key={selected.id}
                  userId={selected.id}
                  isActive={selected.isActive}
                  locked={isLocked(selected)}
                  isSelf={selected.id === currentUserId}
                />
              </section>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Add user */}
      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="max-h-[92svh] gap-5 overflow-y-auto sm:max-w-3xl sm:p-7">
          <DialogHeader>
            <DialogTitle className="text-title-3">Add user</DialogTitle>
            <DialogDescription className="text-footnote">
              A temporary password is created for them. They must choose their own at first sign-in.
            </DialogDescription>
          </DialogHeader>
          <UserForm
                siteOptions={siteOptions}
            key={addKey}
            action={createUser}
            mode="create"
            defaults={EMPTY}
            onCancel={() => setAdding(false)}
            onAddAnother={() => setAddKey((k) => k + 1)}
          />
        </DialogContent>
      </Dialog>
    </>
  )
}
