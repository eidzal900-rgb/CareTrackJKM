import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import LoginPage from "@/pages/login";
import AdminDashboard from "@/pages/admin/dashboard";
import AdminWorkers from "@/pages/admin/workers";
import AdminClients from "@/pages/admin/clients";
import AdminClientDetail from "@/pages/admin/client-detail";
import AdminLogs from "@/pages/admin/logs";
import AdminReports from "@/pages/admin/reports";
import WorkerDashboard from "@/pages/worker/dashboard";
import WorkerClientDetail from "@/pages/worker/client-detail";
import ProfilePage from "@/pages/profile";
import ChangePasswordPage from "@/pages/change-password";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

function Router() {
  return (
    <Switch>
      <Route path="/login" component={LoginPage} />
      <Route path="/" component={AdminDashboard} />
      <Route path="/admin/workers" component={AdminWorkers} />
      <Route path="/admin/clients" component={AdminClients} />
      <Route path="/admin/clients/:id" component={AdminClientDetail} />
      <Route path="/admin/logs" component={AdminLogs} />
      <Route path="/admin/reports" component={AdminReports} />
      <Route path="/worker" component={WorkerDashboard} />
      <Route path="/worker/clients/:id" component={WorkerClientDetail} />
      <Route path="/profil" component={ProfilePage} />
      <Route path="/tukar-katalaluan" component={ChangePasswordPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
