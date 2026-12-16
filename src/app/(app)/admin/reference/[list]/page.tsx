import { notFound } from "next/navigation"
import { requireRole } from "@/lib/auth/session"
import { isReferenceSlug, REFERENCE_DEFINITIONS } from "@/lib/reference/definitions"
import { loadPickLists, loadReferenceRows } from "@/lib/reference/queries"
import { ReferenceList } from "../reference-list"

type Params = Promise<{ list: string }>

export async function generateMetadata({ params }: { params: Params }) {
  const { list } = await params
  return { title: `${isReferenceSlug(list) ? REFERENCE_DEFINITIONS[list].title : "Reference lists"} – Waste Records` }
}

export default async function ReferenceListPage({ params }: { params: Params }) {
  await requireRole("sys_admin")
  const { list } = await params
  if (!isReferenceSlug(list)) notFound()

  const [rows, pickLists] = await Promise.all([loadReferenceRows(list), loadPickLists()])
  return <ReferenceList slug={list} rows={rows} pickLists={pickLists} />
}
