import { Switch, Route, Router as WouterRouter, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth, AuthProvider } from "@/hooks/use-auth";
import NotFound from "@/pages/not-found";
import { Spinner } from "@/components/ui/spinner";
import { Layout } from "@/components/layout";

// Import pages
import Home from "@/pages/Home";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import ForgotPassword from "@/pages/ForgotPassword";
import ResetPassword from "@/pages/ResetPassword";
import Dashboard from "@/pages/Dashboard";
import Admin from "@/pages/Admin";
import UploadReport from "@/pages/UploadReport";
import Reports from "@/pages/Reports";
import ReportDetail from "@/pages/ReportDetail";
import Pharmacies from "@/pages/Pharmacies";
import Reminders from "@/pages/Reminders";
import Doctors from "@/pages/Doctors";
import Consultations from "@/pages/Consultations";
import DoctorDashboard from "@/pages/DoctorDashboard";
import PharmacyDashboard from "@/pages/PharmacyDashboard";

const queryClient = new QueryClient();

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

function ProtectedRoute({ component: Component, roles, ...rest }: any) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <div className="flex h-screen items-center justify-center"><Spinner /></div>;
  }

  if (!user) {
    return <Redirect to="/login" />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Redirect to={homePathForRole(user.role)} />;
  }

  return <Component {...rest} />;
}

function Router() {
  return (
    <Layout>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/login" component={Login} />
        <Route path="/register" component={Register} />
        <Route path="/forgot-password" component={ForgotPassword} />
        <Route path="/reset-password" component={ResetPassword} />
        
        {/* Protected Routes */}
        <Route path="/dashboard">
          {() => <ProtectedRoute component={Dashboard} />}
        </Route>
        <Route path="/upload">
          {() => <ProtectedRoute component={UploadReport} />}
        </Route>
        <Route path="/reports">
          {() => <ProtectedRoute component={Reports} />}
        </Route>
        <Route path="/reports/:id">
          {(params) => <ProtectedRoute component={ReportDetail} params={params} />}
        </Route>
        <Route path="/pharmacies">
          {() => <ProtectedRoute component={Pharmacies} />}
        </Route>
        <Route path="/reminders">
          {() => <ProtectedRoute component={Reminders} />}
        </Route>
        <Route path="/doctors">
          {() => <ProtectedRoute component={Doctors} />}
        </Route>
        <Route path="/consultations">
          {() => <ProtectedRoute component={Consultations} />}
        </Route>
        
        {/* Provider Routes */}
        <Route path="/doctor">
          {() => <ProtectedRoute component={DoctorDashboard} roles={["doctor"]} />}
        </Route>
        <Route path="/pharmacy">
          {() => <ProtectedRoute component={PharmacyDashboard} roles={["pharmacy"]} />}
        </Route>

        {/* Admin Route */}
        <Route path="/admin">
          {() => <ProtectedRoute component={Admin} roles={["admin"]} />}
        </Route>
        
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <Router />
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
