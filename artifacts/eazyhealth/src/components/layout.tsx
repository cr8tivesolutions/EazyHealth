import { Link } from "wouter";
import { HeartPulse } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useLogout } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout: localLogout } = useAuth();
  const logoutMutation = useLogout();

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
          <Link href={user ? "/dashboard" : "/"} className="flex items-center gap-2 group">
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
                  <Button variant="ghost" size="sm" asChild>
                    <Link href="/dashboard">Dashboard</Link>
                  </Button>
                  <Button variant="ghost" size="sm" asChild>
                    <Link href="/reports">Reports</Link>
                  </Button>
                  <Button variant="ghost" size="sm" asChild>
                    <Link href="/doctors">Doctors</Link>
                  </Button>
                  <Button variant="ghost" size="sm" asChild>
                    <Link href="/pharmacies">Pharmacies</Link>
                  </Button>
                  <Button variant="ghost" size="sm" asChild>
                    <Link href="/reminders">Reminders</Link>
                  </Button>
                  {user.role === "admin" && (
                    <Button variant="ghost" size="sm" asChild>
                      <Link href="/admin">Admin</Link>
                    </Button>
                  )}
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
                    <DropdownMenuItem className="md:hidden" asChild>
                      <Link href="/dashboard">Dashboard</Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem className="md:hidden" asChild>
                      <Link href="/reports">Reports</Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem className="md:hidden" asChild>
                      <Link href="/doctors">Doctors</Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem className="md:hidden" asChild>
                      <Link href="/consultations">My Consultations</Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem className="md:hidden" asChild>
                      <Link href="/pharmacies">Pharmacies</Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem className="md:hidden" asChild>
                      <Link href="/reminders">Reminders</Link>
                    </DropdownMenuItem>
                    {user.role === "admin" && (
                       <DropdownMenuItem className="md:hidden" asChild>
                        <Link href="/admin">Admin</Link>
                      </DropdownMenuItem>
                    )}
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
