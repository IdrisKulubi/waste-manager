import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";
import { Button } from "@/components/ui/button";
import { PasswordChangeForm } from "@/components/auth/PasswordChangeForm";
import { currentUserHasPassword } from "@/lib/actions/password.actions";

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/dashboard");
  }

  const hasPassword = await currentUserHasPassword();

  return (
    <main className="mx-auto max-w-2xl space-y-8 p-6 py-12">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Signed in as {session.user.email} ({session.user.role})
          </p>
        </div>
        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/login" });
          }}
        >
          <Button type="submit" variant="outline">Sign out</Button>
        </form>
      </div>

      <PasswordChangeForm hasPassword={hasPassword} />
    </main>
  );
}
