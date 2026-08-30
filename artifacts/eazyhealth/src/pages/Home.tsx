import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { ShieldAlert, FileText, Pill, MapPin } from "lucide-react";
import marketingImg from "@assets/ChatGPT_Image_Apr_28,_2026,_03_00_20_PM_1777384882114.png";

export default function Home() {
  return (
    <div className="flex flex-col min-h-[100dvh]">
      {/* Disclaimer */}
      <div className="bg-accent/20 border-b border-accent/30 p-3">
        <div className="container mx-auto flex items-start gap-3 text-sm text-foreground">
          <ShieldAlert className="w-5 h-5 text-accent shrink-0 mt-0.5" />
          <p>
            <strong>Safety Notice:</strong> EazyHealth is not a diagnostic tool. We provide guidance, not emergency care. Always consult a qualified health professional for medical advice and treatment.
          </p>
        </div>
      </div>

      {/* Hero Section */}
      <section className="py-16 md:py-24 bg-gradient-to-b from-secondary to-white flex-1">
        <div className="container mx-auto px-4 grid md:grid-cols-2 gap-12 items-center h-full">
          <div className="space-y-6">
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight text-foreground">
              Your Health. <span className="text-primary">Simplified.</span>
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground max-w-lg">
              Browse care providers and keep a medication schedule. Report upload and analysis are not available yet.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 pt-4">
              <Button size="lg" asChild className="text-lg" data-testid="button-register">
                <Link href="/register">Get Started</Link>
              </Button>
              <Button size="lg" variant="outline" asChild className="text-lg" data-testid="button-login">
                <Link href="/login">Login</Link>
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">
              Trouble logging in?{" "}
              <Link
                href="/forgot-password"
                className="text-primary font-medium hover:underline"
                data-testid="link-forgot-password-home"
              >
                Reset your password
              </Link>
            </p>
          </div>
          <div className="relative rounded-2xl overflow-hidden shadow-2xl border-4 border-white">
            <img 
              src={marketingImg} 
              alt="EazyHealth App Interface" 
              className="w-full h-auto object-cover"
            />
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-20 bg-white">
        <div className="container mx-auto px-4">
          <h2 className="text-3xl font-bold text-center mb-12 text-foreground">Everything you need, in your pocket</h2>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="bg-secondary p-6 rounded-2xl border border-secondary-border text-center space-y-4 hover:shadow-md transition-shadow">
              <div className="w-16 h-16 mx-auto bg-primary/10 rounded-full flex items-center justify-center">
                <FileText className="w-8 h-8 text-primary" />
              </div>
              <h3 className="text-xl font-semibold text-foreground">Report Review — Coming Later</h3>
              <p className="text-muted-foreground">Upload and analysis are unavailable. Discuss your original report with a qualified health professional.</p>
            </div>
            <div className="bg-secondary p-6 rounded-2xl border border-secondary-border text-center space-y-4 hover:shadow-md transition-shadow">
              <div className="w-16 h-16 mx-auto bg-primary/10 rounded-full flex items-center justify-center">
                <MapPin className="w-8 h-8 text-primary" />
              </div>
              <h3 className="text-xl font-semibold text-foreground">Find Pharmacies</h3>
              <p className="text-muted-foreground">Locate trusted, verified pharmacies near you in major Nigerian cities.</p>
            </div>
            <div className="bg-secondary p-6 rounded-2xl border border-secondary-border text-center space-y-4 hover:shadow-md transition-shadow">
              <div className="w-16 h-16 mx-auto bg-primary/10 rounded-full flex items-center justify-center">
                <Pill className="w-8 h-8 text-primary" />
              </div>
              <h3 className="text-xl font-semibold text-foreground">Track Medications</h3>
              <p className="text-muted-foreground">Keep a medication schedule. Automatic alerts are not available; use a separate alarm.</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
