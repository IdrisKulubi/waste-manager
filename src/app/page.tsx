import { redirect } from "next/navigation"

/** No public landing page: "/" sends people to sign in or to their home page. */
export default function Page() {
  redirect("/post-login")
}
