import { redirect } from "next/navigation"

/** The proxy sends signed-in people to their home page; this is the fallback. */
export default function Page() {
  redirect("/login")
}
