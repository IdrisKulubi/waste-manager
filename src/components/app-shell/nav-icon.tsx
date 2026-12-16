"use client"

import {
  BooksIcon,
  CalendarCheckIcon,
  ChartBarIcon,
  ClockCounterClockwiseIcon,
  DotsThreeOutlineIcon,
  FileTextIcon,
  FunnelIcon,
  ListBulletsIcon,
  MoneyIcon,
  PackageIcon,
  PlusCircleIcon,
  ReceiptIcon,
  ScalesIcon,
  TrashIcon,
  TableIcon,
  TruckIcon,
  UserCircleIcon,
  UserGearIcon,
  UsersThreeIcon,
  type Icon,
  type IconWeight,
} from "@phosphor-icons/react"
import type { NavIcon as NavIconName } from "@/lib/nav"

const ICONS: Record<NavIconName, Icon> = {
  record: PlusCircleIcon,
  dashboard: ChartBarIcon,
  trips: TruckIcon,
  intake: ScalesIcon,
  disposal: TrashIcon,
  sorting: FunnelIcon,
  sales: ReceiptIcon,
  today: CalendarCheckIcon,
  lists: ListBulletsIcon,
  members: UsersThreeIcon,
  deliveries: PackageIcon,
  payments: MoneyIcon,
  reports: FileTextIcon,
  records: TableIcon,
  users: UserGearIcon,
  reference: BooksIcon,
  audit: ClockCounterClockwiseIcon,
  account: UserCircleIcon,
  more: DotsThreeOutlineIcon,
}

/** DESIGN §13: regular weight by default, fill for the active tab. */
export function NavIcon({
  name,
  weight = "regular",
  className,
}: {
  name: NavIconName
  weight?: IconWeight
  className?: string
}) {
  const Component = ICONS[name]
  return <Component weight={weight} className={className} aria-hidden />
}
