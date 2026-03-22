"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, BookOpen } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";

export default function SignupPage() {
  const router = useRouter();
  const { signup } = useAuth();

  const [form, setForm] = useState({
    display_name: "",
    email: "",
    password: "",
    organization_name: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const update = (key: string, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    setIsLoading(true);
    setError("");
    try {
      await signup(form);
      router.push("/chat");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F6F8] flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="flex items-center justify-center gap-2.5 mb-8">
          <div className="w-9 h-9 rounded-lg bg-[#0A66C2] flex items-center justify-center">
            <BookOpen className="w-5 h-5 text-white" aria-hidden="true" />
          </div>
          <span className="text-xl font-bold text-[#111827]">KnowBase</span>
        </div>

        <div className="bg-white border border-[#E5E7EB] rounded-xl p-8">
          <h1 className="text-2xl font-bold text-[#111827] mb-1">
            Create your workspace
          </h1>
          <p className="text-sm text-[#6B7280] mb-6">
            Set up KnowBase for your organization
          </p>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <Input
              label="Your full name"
              value={form.display_name}
              onChange={(e) => update("display_name", e.target.value)}
              placeholder="Alice Johnson"
              autoComplete="name"
              required
            />

            <Input
              label="Work email"
              type="email"
              value={form.email}
              onChange={(e) => update("email", e.target.value)}
              placeholder="alice@company.com"
              autoComplete="email"
              required
            />

            <Input
              label="Organization name"
              value={form.organization_name}
              onChange={(e) => update("organization_name", e.target.value)}
              placeholder="Acme Corporation"
              required
            />

            <Input
              label="Password"
              type={showPassword ? "text" : "password"}
              value={form.password}
              onChange={(e) => update("password", e.target.value)}
              placeholder="At least 8 characters"
              autoComplete="new-password"
              hint="Minimum 8 characters"
              required
              rightIcon={
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="hover:text-[#374151]"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              }
            />

            {error && (
              <p role="alert" className="text-sm text-[#B91C1C]">
                {error}
              </p>
            )}

            <Button
              type="submit"
              className="w-full"
              isLoading={isLoading}
              size="lg"
            >
              Create account
            </Button>
          </form>

          <p className="text-xs text-center text-[#9CA3AF] mt-4">
            By creating an account, you agree to our{" "}
            <Link href="/terms" className="text-[#0A66C2] hover:underline">
              Terms
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="text-[#0A66C2] hover:underline">
              Privacy Policy
            </Link>
          </p>
        </div>

        <p className="text-center text-sm text-[#6B7280] mt-6">
          Already have an account?{" "}
          <Link href="/login" className="text-[#0A66C2] font-medium hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
