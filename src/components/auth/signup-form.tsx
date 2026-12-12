"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Eye, EyeSlash, SpinnerGap, CheckCircle, WarningCircle } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Switch } from "@/components/ui/switch";
import {
  sendVerificationCodeAction,
  verifyCodeAndCreateAccount,
  resendVerificationCode,
} from "@/lib/actions/email-verification";

interface SignupFormProps {
  callbackUrl?: string;
}

type SignupStep = "details" | "verification" | "success";

export function SignupForm({ callbackUrl }: SignupFormProps) {
  const [step, setStep] = useState<SignupStep>("details");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [resendTimer, setResendTimer] = useState(0);
  const [termsAccepted, setTermsAccepted] = useState(false);

  const startResendTimer = () => {
    setResendTimer(60);
    const interval = setInterval(() => {
      setResendTimer((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const handleSendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    setError("");
    setIsLoading(true);
    const result = await sendVerificationCodeAction(email);
    setIsLoading(false);

    if (result.success) {
      setSuccess(result.message || "A verification code has been sent to your email.");
      setStep("verification");
      startResendTimer();
    } else {
      setError(result.error || "Failed to send verification code.");
    }
  };

  const handleVerifyCode = async () => {
    setError("");
    setIsLoading(true);
    const result = await verifyCodeAndCreateAccount({ email, code: verificationCode.trim(), password, name });
    setIsLoading(false);

    if (result.success) {
      setSuccess(result.message || "Account created successfully! You will be redirected shortly.");
      setStep("success");
      setTimeout(() => {
        signIn("credentials", { email, password, callbackUrl: callbackUrl || "/post-login" });
      }, 2000);
    } else {
      setError(result.error || "Invalid or expired verification code.");
    }
  };

  const handleResendCode = async () => {
    if (resendTimer > 0) return;
    setIsLoading(true);
    const result = await resendVerificationCode(email);
    setIsLoading(false);
    if (result.success) {
      setSuccess("A new verification code has been sent.");
      startResendTimer();
    } else {
      setError(result.error || "Failed to resend code.");
    }
  };

  return (
    <div className="space-y-4">
      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, x: 50 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -50 }}
          transition={{ duration: 0.3 }}
        >
          {step === "details" && (
            <form onSubmit={handleSendCode} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name" className="ml-1 font-medium">Full Name</Label>
                <Input id="name" placeholder="Full Name" value={name} onChange={(e) => setName(e.target.value)} required className="h-12 rounded-xl shadow-sm" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email" className="ml-1 font-medium">Email</Label>
                <Input id="email" type="email" placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required className="h-12 rounded-xl shadow-sm" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password" className="ml-1 font-medium">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="h-12 rounded-xl pr-10 shadow-sm"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute top-1/2 right-1 h-9 w-9 -translate-y-1/2 text-muted-foreground hover:text-primary"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeSlash className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
              </div>

              <div className="flex items-center space-x-2 py-2">
                <Switch
                  id="terms"
                  checked={termsAccepted}
                  onCheckedChange={(checked) => setTermsAccepted(checked)}
                />
                <Label htmlFor="terms" className="cursor-pointer text-sm leading-none font-medium text-muted-foreground">
                  I agree to the{" "}
                  <Link
                    href="/terms-and-privacy"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline"
                    onClick={(e) => e.stopPropagation()}
                  >
                    Terms and Privacy Policy
                  </Link>
                </Label>
              </div>

              <Button
                type="submit"
                className="h-12 w-full rounded-xl text-lg font-bold shadow-lg transition-all duration-300 hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-50"
                disabled={isLoading || !termsAccepted}
              >
                {isLoading && <SpinnerGap className="mr-2 h-5 w-5 animate-spin" />}
                Create Account
              </Button>
            </form>
          )}

          {step === "verification" && (
            <div className="space-y-6 text-center">
              <div>
                <h3 className="text-lg font-semibold">Verify Your Email</h3>
                <p className="text-sm text-muted-foreground">Enter the 6-digit code sent to {email}</p>
              </div>
              <div className="flex justify-center">
                <InputOTP maxLength={6} value={verificationCode} onChange={(value) => setVerificationCode(value)}>
                  <InputOTPGroup>
                    <InputOTPSlot index={0} />
                    <InputOTPSlot index={1} />
                    <InputOTPSlot index={2} />
                    <InputOTPSlot index={3} />
                    <InputOTPSlot index={4} />
                    <InputOTPSlot index={5} />
                  </InputOTPGroup>
                </InputOTP>
              </div>
              <Button
                onClick={handleVerifyCode}
                disabled={verificationCode.length !== 6 || isLoading}
                className="h-12 w-full rounded-xl text-lg font-bold shadow-lg transition-all duration-300 hover:shadow-xl"
              >
                {isLoading ? <SpinnerGap className="mr-2 h-5 w-5 animate-spin" /> : "Verify & Create Account"}
              </Button>
              <Button variant="link" onClick={handleResendCode} disabled={resendTimer > 0 || isLoading}>
                {resendTimer > 0 ? `Resend in ${resendTimer}s` : "Resend Code"}
              </Button>
            </div>
          )}

          {step === "success" && (
            <Alert>
              <CheckCircle className="h-4 w-4" />
              <AlertTitle>Success!</AlertTitle>
              <AlertDescription>{success}</AlertDescription>
            </Alert>
          )}
        </motion.div>
      </AnimatePresence>

      {error && (
        <Alert variant="destructive">
          <WarningCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
