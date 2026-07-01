import { useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useResetPassword } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { HeartPulse, AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const resetSchema = z
  .object({
    password: z.string().min(6, "Password must be at least 6 characters"),
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type ResetFormValues = z.infer<typeof resetSchema>;

export default function ResetPassword() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const resetMutation = useResetPassword();

  const token = useMemo(() => {
    if (typeof window === "undefined") return "";
    return new URLSearchParams(window.location.search).get("token") ?? "";
  }, []);

  const [invalidToken, setInvalidToken] = useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm<ResetFormValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const onSubmit = (data: ResetFormValues) => {
    resetMutation.mutate(
      { data: { token, password: data.password } },
      {
        onSuccess: () => {
          toast({
            title: "Password reset",
            description: "You can now log in with your new password.",
          });
          setLocation("/login");
        },
        onError: (err) => {
          const message = err.data?.error || "Something went wrong. Please try again.";
          setInvalidToken(true);
          toast({ title: "Reset failed", description: message, variant: "destructive" });
        },
      },
    );
  };

  const showInvalid = !token || invalidToken;

  return (
    <div className="min-h-[100dvh] flex items-center justify-center bg-secondary px-4">
      <div className="w-full max-w-md bg-white p-8 rounded-2xl shadow-lg border border-border">
        {showInvalid ? (
          <div className="text-center space-y-4">
            <div className="inline-flex bg-destructive/10 p-3 rounded-full mb-2">
              <AlertTriangle className="w-8 h-8 text-destructive" />
            </div>
            <h1 className="text-2xl font-bold text-foreground">Link invalid or expired</h1>
            <p className="text-muted-foreground">
              This password reset link is invalid or has expired. Reset links can only be used once
              and expire after 1 hour. Please request a new one.
            </p>
            <div className="pt-2 space-y-3">
              <Button asChild className="w-full">
                <Link href="/forgot-password">Request a new link</Link>
              </Button>
              <Button variant="outline" asChild className="w-full">
                <Link href="/login">Back to login</Link>
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="text-center mb-8">
              <div className="inline-flex bg-primary/10 p-3 rounded-full mb-4">
                <HeartPulse className="w-8 h-8 text-primary" />
              </div>
              <h1 className="text-2xl font-bold text-foreground">Set a new password</h1>
              <p className="text-muted-foreground mt-2">
                Choose a new password for your EazyHealth account.
              </p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="password">New Password</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  {...register("password")}
                  data-testid="input-password"
                />
                {errors.password && (
                  <p className="text-sm text-destructive">{errors.password.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirm New Password</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  placeholder="••••••••"
                  {...register("confirmPassword")}
                  data-testid="input-confirm-password"
                />
                {errors.confirmPassword && (
                  <p className="text-sm text-destructive">{errors.confirmPassword.message}</p>
                )}
              </div>

              <Button
                type="submit"
                className="w-full"
                size="lg"
                disabled={resetMutation.isPending}
                data-testid="button-submit-reset"
              >
                {resetMutation.isPending ? "Resetting..." : "Reset password"}
              </Button>
            </form>

            <div className="mt-6 text-center text-sm text-muted-foreground">
              <Link href="/login" className="text-primary font-medium hover:underline">
                Back to login
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
