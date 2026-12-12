"use client";

import { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Envelope, Key, CheckCircle, WarningCircle, SpinnerGap } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { requestPasswordReset, resetPassword, verifyPasswordResetCode } from "@/lib/actions/password-reset";

type Step = "email" | "verify" | "reset" | "success";

export default function ForgotPasswordPage() {
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);
    const result = await requestPasswordReset(email);
    setIsLoading(false);

    if (result.success) {
      setSuccess(result.message);
      setStep("verify");
    } else {
      setError(result.message);
    }
  };

  const handleVerifySubmit = async () => {
    setError("");
    setIsLoading(true);
    const result = await verifyPasswordResetCode(email, code);
    setIsLoading(false);

    if (result.success) {
      setSuccess(result.message);
      setStep("reset");
    } else {
      setError(result.message);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    setError("");
    setIsLoading(true);
    const result = await resetPassword(email, code, password);
    setIsLoading(false);

    if (result.success) {
      setSuccess(result.message);
      setStep("success");
    } else {
      setError(result.message);
    }
  };

  const slotClass = "h-10 w-10 text-base sm:h-12 sm:w-12 sm:text-lg";

  const renderStep = () => {
    switch (step) {
      case "email":
        return (
          <motion.div key="email" className="space-y-4 sm:space-y-6">
            <div className="text-center">
              <h1 className="text-xl font-bold sm:text-2xl">Forgot Password</h1>
              <p className="mt-2 text-sm text-muted-foreground sm:text-base">Enter the email address associated with your account to receive a reset code.</p>
            </div>
            <form onSubmit={handleEmailSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email" className="text-sm font-medium">Email</Label>
                <div className="relative">
                  <Envelope className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground sm:h-5 sm:w-5" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="h-11 pl-10 text-sm sm:h-12 sm:pl-12 sm:text-base"
                  />
                </div>
              </div>
              <Button type="submit" className="h-11 w-full text-sm sm:h-12 sm:text-base" disabled={isLoading}>
                {isLoading && <SpinnerGap className="mr-2 h-4 w-4 animate-spin" />}
                Send Reset Code
              </Button>
            </form>
          </motion.div>
        );
      case "verify":
        return (
          <motion.div key="verify" className="space-y-4 text-center sm:space-y-6">
            <div className="text-center">
              <h1 className="text-xl font-bold sm:text-2xl">Check Your Email</h1>
              <p className="mt-2 text-sm text-muted-foreground sm:text-base">We&apos;ve sent a 6-digit code to {email}.</p>
            </div>
            <div className="flex justify-center">
              <InputOTP maxLength={6} value={code} onChange={setCode}>
                <InputOTPGroup className="gap-2 sm:gap-3">
                  {[0, 1, 2, 3, 4, 5].map((i) => (
                    <InputOTPSlot key={i} index={i} className={slotClass} />
                  ))}
                </InputOTPGroup>
              </InputOTP>
            </div>
            <Button onClick={handleVerifySubmit} className="h-11 w-full text-sm sm:h-12 sm:text-base" disabled={isLoading || code.length !== 6}>
              {isLoading && <SpinnerGap className="mr-2 h-4 w-4 animate-spin" />}
              Verify Code
            </Button>
          </motion.div>
        );
      case "reset":
        return (
          <motion.div key="reset" className="space-y-4 sm:space-y-6">
            <div className="text-center">
              <h1 className="text-xl font-bold sm:text-2xl">Set a New Password</h1>
              <p className="mt-2 text-sm text-muted-foreground sm:text-base">Create a new, strong password for your account.</p>
            </div>
            <form onSubmit={handleResetSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="password" className="text-sm font-medium">New Password</Label>
                <div className="relative">
                  <Key className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground sm:h-5 sm:w-5" />
                  <Input
                    id="password"
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="h-11 pl-10 text-sm sm:h-12 sm:pl-12 sm:text-base"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm-password" className="text-sm font-medium">Confirm New Password</Label>
                <div className="relative">
                  <Key className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground sm:h-5 sm:w-5" />
                  <Input
                    id="confirm-password"
                    type="password"
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    className="h-11 pl-10 text-sm sm:h-12 sm:pl-12 sm:text-base"
                  />
                </div>
              </div>
              <Button type="submit" className="h-11 w-full text-sm sm:h-12 sm:text-base" disabled={isLoading}>
                {isLoading && <SpinnerGap className="mr-2 h-4 w-4 animate-spin" />}
                Reset Password
              </Button>
            </form>
          </motion.div>
        );
      case "success":
        return (
          <motion.div key="success" className="space-y-4 text-center">
            <CheckCircle className="mx-auto h-12 w-12 text-green-500 sm:h-16 sm:w-16" weight="fill" />
            <h1 className="text-xl font-bold sm:text-2xl">Password Reset!</h1>
            <p className="text-sm text-muted-foreground sm:text-base">{success}</p>
            <Button className="h-11 w-full text-sm sm:h-12 sm:text-base" nativeButton={false} render={<Link href="/login" />}>
              Return to Sign In
            </Button>
          </motion.div>
        );
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 px-4 py-8">
      <div className="w-full max-w-md">
        <div className="rounded-2xl border bg-card p-6 shadow-lg sm:p-8">
          <AnimatePresence mode="wait">{renderStep()}</AnimatePresence>

          {error && (
            <Alert variant="destructive" className="mt-6">
              <WarningCircle className="h-4 w-4" />
              <AlertTitle>Error</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {success && (step === "email" || step === "verify") && (
            <Alert className="mt-6">
              <CheckCircle className="h-4 w-4" />
              <AlertTitle>Success!</AlertTitle>
              <AlertDescription>{success}</AlertDescription>
            </Alert>
          )}

          {step !== "success" && (
            <p className="mt-6 text-center text-sm text-muted-foreground">
              Remembered it?{" "}
              <Link href="/login" className="font-semibold text-primary hover:underline">
                Back to Sign In
              </Link>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
