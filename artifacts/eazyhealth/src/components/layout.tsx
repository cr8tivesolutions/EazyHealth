import { Link } from "wouter";
import { HeartPulse } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useLogout } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

const PATIENT_LINKS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/reports", label: "Reports" },
  { href: "/doctors", label: "Doctors" },
  { href: "/consultations", label: "My Consultations" },
  { href: "/pharmacies", label: "Pharmacies" },
  { href: "/reminders", label: "Reminders" },
];

function navLinksForRole(role: string | undefined) {
  switch (role) {
    case "admin":
      return [{ href: "/admin", label: "Admin" }];
    case "doctor":
      return [{ href: "/doctor", label: "Doctor Dashboard" }];
    case "pharmacy":
      return [{ href: "/pharmacy", label: "Pharmacy Dashboard" }];
    default:
      return PATIENT_LINKS;
  }
}

function homePathForRole(role: string | undefined) {
  switch (role) {
    case "admin":
      return "/admin";
    case "doctor":
      return "/doctor";
    case "pharmacy":
      return "/pharmacy";
    default:
      return "/dashboard";
  }
}

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout: localLogout } = useAuth();
  const logoutMutation = useLogout();
  const navLinks = navLinksForRole(user?.role);

  const handleLogout = () => {
    logoutMutation.mutate(undefined, {
      onSettled: () => {
        localLogout();
        window.location.href = "/";
      }
    });
  };

  return (
    <div className="min-h-[100dvh] flex flex-col">
      <header className="border-b bg-white sticky top-0 z-50">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <Link href={user ? homePathForRole(user.role) : "/"} className="flex items-center gap-2 group">
            <div className="bg-primary/10 p-2 rounded-lg group-hover:bg-primary/20 transition-colors">
              <HeartPulse className="w-6 h-6 text-primary" />
            </div>
            <div>
              <span className="font-bold text-xl tracking-tight text-foreground block leading-none">EazyHealth</span>
              <span className="text-[10px] uppercase font-semibold text-primary tracking-wider">EazyCare</span>
            </div>
          </Link>

          <nav className="flex items-center gap-4">
            {!user ? (
              <div className="flex items-center gap-2">
                <Button variant="ghost" asChild>
                  <Link href="/login">Login</Link>
                </Button>
                <Button asChild>
                  <Link href="/register">Sign Up</Link>
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-4">
                <div className="hidden md:flex items-center gap-1">
                  {navLinks.map((link) => (
                    <Button key={link.href} variant="ghost" size="sm" asChild>
                      <Link href={link.href}>{link.label}</Link>
                    </Button>
                  ))}
                </div>
                
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="relative h-10 w-10 rounded-full">
                      <Avatar className="h-10 w-10">
                        <AvatarFallback className="bg-primary/10 text-primary">
                          {user.name.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-56" align="end" forceMount>
                    <div className="flex items-center justify-start gap-2 p-2">
                      <div className="flex flex-col space-y-1 leading-none">
                        <p className="font-medium">{user.name}</p>
                        <p className="w-[200px] truncate text-sm text-muted-foreground">
                          {user.email}
                        </p>
                      </div>
                    </div>
                    {navLinks.map((link) => (
                      <DropdownMenuItem key={link.href} className="md:hidden" asChild>
                        <Link href={link.href}>{link.label}</Link>
                      </DropdownMenuItem>
                    ))}
                    <DropdownMenuItem onClick={handleLogout} className="text-destructive focus:text-destructive">
                      Log out
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {children}
      </main>

      <footer className="border-t py-8 bg-white mt-auto">
        <div className="container mx-auto px-4 text-center">
          <div className="flex justify-center items-center gap-2 mb-4 text-muted-foreground">
            <HeartPulse className="w-5 h-5" />
            <span className="font-semibold">EazyHealth</span>
          </div>
          <p className="text-sm text-muted-foreground max-w-md mx-auto">
            Your health companion in Nigeria. Making healthcare navigation simpler, friendlier, and more accessible.
          </p>
          <div className="mt-8 text-xs text-muted-foreground/70">
            &copy; {new Date().getFullYear()} EazyHealth. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}
