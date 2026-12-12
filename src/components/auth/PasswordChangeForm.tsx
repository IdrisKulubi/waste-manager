"use client";

import { useState, useActionState, useEffect, useRef } from "react";
import Link from "next/link";
import { ShieldCheck, ShieldWarning, Check, X, Eye, EyeSlash, SpinnerGap, CheckCircle, WarningCircle } from "@phosphor-icons/react";
import { updatePassword } from "@/lib/actions/password.actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";

export function PasswordChangeForm({ hasPassword = true }: { hasPassword?: boolean }) {
  const [state, action, isPending] = useActionState(updatePassword, null);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const formRef = useRef<HTMLFormElement>(null);

  const requirements = [
    { label: "At least 8 characters", test: (p: string) => p.length >= 8 },
    { label: "Contains uppercase letter", test: (p: string) => /[A-Z]/.test(p) },
    { label: "Contains lowercase letter", test: (p: string) => /[a-z]/.test(p) },
    { label: "Contains a number", test: (p: string) => /\d/.test(p) },
    { label: "Contains special character (@$!%*?&)", test: (p: string) => /[@$!%*?&]/.test(p) },
  ];

  const strength = requirements.filter((r) => r.test(newPassword)).length;
  const strengthColor = strength <= 2 ? "bg-red-500" : strength <= 4 ? "bg-amber-500" : "bg-green-500";
  const strengthText = strength <= 2 ? "Weak" : strength <= 4 ? "Medium" : "Strong";

  useEffect(() => {
    if (state?.success) {
      formRef.current?.reset();
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setNewPassword("");
    }
  }, [state]);

  const toggleClass = "absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground hover:text-foreground";

  return (
    <Card className="overflow-hidden shadow-sm">
      <CardHeader className="border-b bg-muted/40">
        <CardTitle className="flex items-center gap-2 text-xl font-bold">
          <ShieldCheck className="h-5 w-5 text-primary" />
          {hasPassword ? "Change password" : "Set a password"}
        </CardTitle>
        <CardDescription>
          {hasPassword
            ? "Update the password you use to sign in to your account."
            : "Create a password so you can also sign in with your email."}
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-6">
        <form ref={formRef} action={action} className="space-y-6">
          {state && (
            <Alert variant={state.success ? "default" : "destructive"}>
              {state.success ? <CheckCircle className="h-4 w-4" /> : <WarningCircle className="h-4 w-4" />}
              <AlertDescription>{state.message}</AlertDescription>
            </Alert>
          )}

          {hasPassword && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="currentPassword">Current password</Label>
                <Link href="/forgot-password" className="text-xs font-medium text-primary hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Input
                  id="currentPassword"
                  name="currentPassword"
                  type={showCurrent ? "text" : "password"}
                  autoComplete="current-password"
                  className="pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent(!showCurrent)}
                  className={toggleClass}
                  aria-label={showCurrent ? "Hide current password" : "Show current password"}
                >
                  {showCurrent ? <EyeSlash size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>
          )}

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="newPassword">New password</Label>
              <div className="relative">
                <Input
                  id="newPassword"
                  name="newPassword"
                  type={showNew ? "text" : "password"}
                  autoComplete="new-password"
                  className="pr-10"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowNew(!showNew)}
                  className={toggleClass}
                  aria-label={showNew ? "Hide new password" : "Show new password"}
                >
                  {showNew ? <EyeSlash size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {/* Strength Indicator */}
            <div className="space-y-3 rounded-xl border bg-muted/40 p-4">
              <div className="flex items-center justify-between text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                <span>Password Strength</span>
                <span className={strength <= 2 ? "text-red-500" : strength <= 4 ? "text-amber-500" : "text-green-600"}>
                  {strengthText}
                </span>
              </div>
              <div className="flex h-1.5 w-full gap-1 overflow-hidden rounded-full bg-muted">
                {[1, 2, 3, 4, 5].map((lvl) => (
                  <div
                    key={lvl}
                    className={`h-full flex-1 transition-all duration-500 ${lvl <= strength ? strengthColor : "bg-transparent"}`}
                  />
                ))}
              </div>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {requirements.map((req, i) => {
                  const met = req.test(newPassword);
                  return (
                    <div key={i} className="flex items-center gap-2 text-xs">
                      {met ? <Check className="h-3 w-3 text-green-500" /> : <X className="h-3 w-3 text-muted-foreground/50" />}
                      <span className={met ? "font-medium text-foreground" : "text-muted-foreground"}>{req.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirm new password</Label>
              <div className="relative">
                <Input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showConfirm ? "text" : "password"}
                  autoComplete="new-password"
                  className="pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(!showConfirm)}
                  className={toggleClass}
                  aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}
                >
                  {showConfirm ? <EyeSlash size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>
          </div>

          <Button
            type="submit"
            disabled={isPending || strength < 5}
            className="h-12 w-full text-base font-bold shadow-lg transition-all disabled:opacity-50"
          >
            {isPending ? (
              <>
                <SpinnerGap className="mr-2 h-4 w-4 animate-spin" />
                Updating Password...
              </>
            ) : hasPassword ? (
              "Update password"
            ) : (
              "Set password"
            )}
          </Button>
        </form>
      </CardContent>
      <CardFooter className="border-t bg-muted/20 p-4">
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <ShieldWarning className="h-3 w-3" />
          Use a unique password that you do not reuse on other sites.
        </p>
      </CardFooter>
    </Card>
  );
}
