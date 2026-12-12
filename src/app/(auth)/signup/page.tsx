import { Suspense } from "react";
import { AuthCard } from "@/components/auth/auth-card";

function SignupPageContent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 p-4">
      <AuthCard defaultTab="signup" />
    </div>
  );
}

export default function SignupPage() {
  return (
    <Suspense>
      <SignupPageContent />
    </Suspense>
  );
}
