"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AuthCard } from "@/components/auth/auth-card";

function LoginPageContent() {
  const searchParams = useSearchParams();
  const defaultTab = searchParams.get("tab") === "signup" ? "signup" : "signin";
  const requestedCallbackUrl = searchParams.get("callbackUrl");
  const callbackUrl =
    requestedCallbackUrl?.startsWith("/") && !requestedCallbackUrl.startsWith("//")
      ? requestedCallbackUrl
      : undefined;

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-muted/40">
      {/* Background Blobs */}
      <div className="absolute top-0 -left-20 h-[600px] w-[600px] rounded-full bg-primary/10 blur-[120px]"></div>
      <div className="absolute -right-20 bottom-0 h-[600px] w-[600px] rounded-full bg-primary/5 blur-[120px]"></div>

      <div className="relative z-10 flex w-full justify-center p-4">
        <AuthCard defaultTab={defaultTab} callbackUrl={callbackUrl} />
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginPageContent />
    </Suspense>
  );
}
