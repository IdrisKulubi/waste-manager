import { cn } from "@/lib/utils"

/** One status pill: deactivated > locked > must change password > active. Text, not colour alone. */
export function UserStatusBadge({
  isActive,
  locked,
  mustChangePassword,
}: {
  isActive: boolean
  locked: boolean
  mustChangePassword: boolean
}) {
  const [label, tone] = !isActive
    ? ["Deactivated", "bg-muted text-muted-foreground"]
    : locked
      ? ["Locked", "bg-destructive/10 text-destructive"]
      : mustChangePassword
        ? ["New password pending", "bg-warning-bg text-foreground"]
        : ["Active", "bg-success-bg text-foreground"]

  return (
    <span className={cn("inline-flex w-fit items-center rounded-full px-2.5 py-0.5 text-caption font-medium", tone)}>
      {label}
    </span>
  )
}
