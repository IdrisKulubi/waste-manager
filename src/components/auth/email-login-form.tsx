"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { Eye, EyeSlash, SpinnerGap, WarningCircle } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

interface EmailLoginFormProps {
  callbackUrl?: string;
}

export function EmailLoginForm({ callbackUrl }: EmailLoginFormProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    const result = await signIn("credentials", {
      redirect: false,
      email,
      password,
    });

    setIsLoading(false);

    if (result?.error) {
      setError("Invalid email or password. Please try again.");
    } else {
      window.location.href = callbackUrl || "/post-login";
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="email-login" className="ml-1 font-medium">Email</Label>
        <Input
          id="email-login"
          type="email"
          placeholder="name@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          className="h-12 rounded-xl shadow-sm"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password-login" className="ml-1 font-medium">Password</Label>
        <div className="relative">
          <Input
            id="password-login"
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
        <div className="text-right">
          <Link href="/forgot-password" className="text-sm font-semibold text-primary hover:underline">
            Forgot Password?
          </Link>
        </div>
      </div>

      {error && (
        <Alert variant="destructive" className="mt-4 rounded-xl">
          <WarningCircle className="h-4 w-4" />
          <AlertTitle className="font-bold">Sign In Failed</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Button
        type="submit"
        className="h-12 w-full rounded-xl text-lg font-bold shadow-lg transition-all duration-300 hover:shadow-xl"
        disabled={isLoading}
      >
        {isLoading && <SpinnerGap className="mr-2 h-5 w-5 animate-spin" />}
        Sign In
      </Button>
    </form>
  );
}
