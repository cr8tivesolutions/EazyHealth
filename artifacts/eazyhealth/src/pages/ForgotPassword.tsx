import { useState } from "react";
import { Link } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useForgotPassword } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { HeartPulse, MailCheck } from "lucide-react";

const forgotSchema = z.object({
  email: z.string().trim().email("Please enter a valid email"),
});

type ForgotFormValues = z.infer<typeof forgotSchema>;

export default function ForgotPassword() {
  const forgotMutation = useForgotPassword();
  const [acknowledgement, setAcknowledgement] = useState<string | null>(null);
  const [deliveryError, setDeliveryError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotFormValues>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = (data: ForgotFormValues) => {
    setDeliveryError(null);
    forgotMutation.mutate(
      { data },
      {
        onSuccess: (response) => setAcknowledgement(response.message),
        onError: (err) => {
          setDeliveryError(
            err.data?.error ||
              "We could not request reset instructions. Check your connection and try again.",
          );
        },
      },
    );
  };

  return (
    <div className="min-h-[100dvh] flex items-center justify-center bg-secondary px-4">
      <div className="w-full max-w-md bg-white p-8 rounded-2xl shadow-lg border border-border">
        {acknowledgement ? (
          <div className="text-center space-y-4">
            <div className="inline-flex bg-primary/10 p-3 rounded-full mb-2">
              <MailCheck className="w-8 h-8 text-primary" />
            </div>
            <h1 className="text-2xl font-bold text-foreground">
              Request received
            </h1>
            <p className="text-muted-foreground" role="status">
              {acknowledgement}
            </p>
            <p className="text-sm text-muted-foreground">
              Reset links expire after one hour and can only be used once. Need
              another link?{" "}
              <button
                type="button"
                onClick={() => setAcknowledgement(null)}
                className="text-primary font-medium hover:underline"
                data-testid="button-try-again"
              >
                try again
              </button>
              .
            </p>
            <div className="pt-2">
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
              <h1 className="text-2xl font-bold text-foreground">
                Forgot your password?
              </h1>
              <p className="text-muted-foreground mt-2">
                Enter your email to request password-reset instructions.
                Delivery depends on this installation; we will tell you if
                recovery is unavailable.
              </p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
              {deliveryError ? (
                <p
                  role="alert"
                  className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
                >
                  {deliveryError}
                </p>
              ) : null}
              <div className="space-y-2">
                <Label htmlFor="email">Email Address</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  {...register("email")}
                  data-testid="input-email"
                />
                {errors.email && (
                  <p className="text-sm text-destructive">
                    {errors.email.message}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                className="w-full"
                size="lg"
                disabled={forgotMutation.isPending}
                data-testid="button-submit-forgot"
              >
                {forgotMutation.isPending
                  ? "Requesting..."
                  : "Request reset instructions"}
              </Button>
            </form>

            <div className="mt-6 text-center text-sm text-muted-foreground">
              Remembered it?{" "}
              <Link
                href="/login"
                className="text-primary font-medium hover:underline"
              >
                Back to login
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
