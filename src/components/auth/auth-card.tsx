"use client";

import { signIn, useSession } from "next-auth/react";
import { redirect } from "next/navigation";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getRoleHomePath } from "@/lib/users/role-home";
import { SignupForm } from "./signup-form";
import { EmailLoginForm } from "./email-login-form";

interface AuthCardProps {
  callbackUrl?: string;
  defaultTab?: "signin" | "signup";
}

export function AuthCard({ callbackUrl, defaultTab = "signin" }: AuthCardProps) {
  const { data: session } = useSession();
  if (session) {
    redirect(callbackUrl || getRoleHomePath(session.user.role));
  }
  return (
    <div className="w-full max-w-lg">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative overflow-hidden rounded-3xl border bg-card p-8 shadow-2xl backdrop-blur-xl md:p-10"
      >
        {/* Decorative top sheen */}
        <div className="absolute top-0 left-0 h-1 w-full bg-gradient-to-r from-transparent via-primary to-transparent opacity-50"></div>

        <div className="space-y-8">
          {/* Header */}
          <div className="space-y-4 text-center">
            <div className="space-y-1">
              <h1 className="text-2xl font-bold tracking-tight text-foreground">
                Welcome to Waste Manager
              </h1>
              <p className="text-sm font-medium text-muted-foreground">
                Smarter waste collection and management
              </p>
            </div>
          </div>

          {/* Auth Forms */}
          <Tabs defaultValue={defaultTab} className="w-full">
            <TabsList className="mb-6 grid h-11! w-full grid-cols-2 rounded-xl p-1.5">
              <TabsTrigger value="signin" className="rounded-lg font-semibold">
                Sign In
              </TabsTrigger>
              <TabsTrigger value="signup" className="rounded-lg font-semibold">
                Create Account
              </TabsTrigger>
            </TabsList>

            <TabsContent value="signin" className="mt-2">
              <div className="space-y-5">
                <Button
                  variant="outline"
                  className="h-12 w-full rounded-xl text-base font-medium shadow-sm"
                  onClick={() => signIn("google", { callbackUrl: callbackUrl || "/post-login" })}
                >
                  <svg className="mr-3 h-5 w-5" aria-hidden="true" viewBox="0 0 24 24">
                    <path
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      fill="#4285F4"
                    />
                    <path
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      fill="#34A853"
                    />
                    <path
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      fill="#FBBC05"
                    />
                    <path
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      fill="#EA4335"
                    />
                  </svg>
                  Continue with Google
                </Button>
                <div className="relative my-6">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t" />
                  </div>
                  <div className="relative flex justify-center text-xs font-semibold tracking-wider uppercase">
                    <span className="rounded bg-card px-2 text-muted-foreground">
                      Or continue with
                    </span>
                  </div>
                </div>
                <EmailLoginForm callbackUrl={callbackUrl} />
              </div>
            </TabsContent>

            <TabsContent value="signup" className="mt-2">
              <SignupForm callbackUrl={callbackUrl} />
            </TabsContent>
          </Tabs>
        </div>
      </motion.div>
    </div>
  );
}
