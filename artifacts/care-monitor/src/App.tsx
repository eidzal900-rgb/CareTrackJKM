import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ClerkProvider } from "@clerk/react";
import { publishableKeyFromHost } from "@clerk/react/internal";
import { shadcn } from "@clerk/themes";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import LoginPage from "@/pages/login";
import SignInPage from "@/pages/sign-in";
import ClerkBridgePage from "@/pages/clerk-bridge";
import AdminDashboard from "@/pages/admin/dashboard";
import AdminWorkers from "@/pages/admin/workers";
import AdminClients from "@/pages/admin/clients";
import AdminClientDetail from "@/pages/admin/client-detail";
import AdminLogs from "@/pages/admin/logs";
import AdminReports from "@/pages/admin/reports";
import AdminAggregateReport from "@/pages/admin/aggregate-report";
import AdminInstitutionsPage from "@/pages/admin/institutions";
import AdminDevicePage from "@/pages/admin/device";
import AdminShiftSettingsPage from "@/pages/admin/shift-settings";
import { RegisterIndexPage, RegisterPage } from "@/pages/register";
import WorkerDashboard from "@/pages/worker/dashboard";
import WorkerClientDetail from "@/pages/worker/client-detail";
import ProfilePage from "@/pages/profile";
import ChangePasswordPage from "@/pages/change-password";
import ForgotPasswordPage from "@/pages/forgot-password";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");
const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || "/"
    : path;
}

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: "clerk",
  options: {
    logoPlacement: "inside" as const,
    logoLinkUrl: basePath || "/",
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
  },
  variables: {
    colorPrimary: "#54b620",
    colorForeground: "#1d2530",
    colorMutedForeground: "#5b6675",
    colorDanger: "#dc2626",
    colorBackground: "#ffffff",
    colorInput: "#ffffff",
    colorInputForeground: "#1d2530",
    colorNeutral: "#1d2530",
    fontFamily: "Inter, system-ui, sans-serif",
    borderRadius: "0.75rem",
  },
  elements: {
    rootBox: "w-full flex justify-center",
    cardBox: "bg-white rounded-2xl w-[440px] max-w-full overflow-hidden shadow-lg border",
    card: "!shadow-none !border-0 !bg-transparent !rounded-none",
    footer: "!shadow-none !border-0 !bg-transparent !rounded-none",
    headerTitle: "text-[#1d2530] text-xl font-semibold",
    headerSubtitle: "text-[#5b6675] text-sm",
    socialButtonsBlockButtonText: "text-[#1d2530] font-medium",
    formFieldLabel: "text-[#1d2530] text-sm font-medium",
    footerActionLink: "text-[#54b620] font-medium",
    footerActionText: "text-[#5b6675]",
    dividerText: "text-[#5b6675]",
    formButtonPrimary: "bg-[#54b620] hover:opacity-90 text-white font-semibold",
  },
};

function ClerkRoutedApp() {
  const [, setLocation] = useLocation();
  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signInForceRedirectUrl={`${basePath}/clerk-bridge`}
      signInFallbackRedirectUrl={`${basePath}/clerk-bridge`}
      localization={{
        signIn: {
          start: {
            title: "Selamat datang ke CareTrack",
            subtitle: "Sila log masuk dengan akaun Google anda",
          },
        },
      }}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <Switch>
        <Route path="/login" component={LoginPage} />
        <Route path="/sign-in/*?" component={SignInPage} />
        <Route path="/clerk-bridge" component={ClerkBridgePage} />
        <Route path="/" component={AdminDashboard} />
        <Route path="/admin/workers" component={AdminWorkers} />
        <Route path="/admin/clients" component={AdminClients} />
        <Route path="/admin/clients/:id" component={AdminClientDetail} />
        <Route path="/admin/logs" component={AdminLogs} />
        <Route path="/admin/reports" component={AdminReports} />
        <Route path="/admin/laporan-himpunan" component={AdminAggregateReport} />
        <Route path="/admin/institusi" component={AdminInstitutionsPage} />
        <Route path="/admin/peranti" component={AdminDevicePage} />
        <Route path="/admin/pengurusan-masa" component={AdminShiftSettingsPage} />
        <Route path="/daftar" component={RegisterIndexPage} />
        <Route path="/daftar/:code" component={RegisterPage} />
        <Route path="/worker" component={WorkerDashboard} />
        <Route path="/worker/clients/:id" component={WorkerClientDetail} />
        <Route path="/profil" component={ProfilePage} />
        <Route path="/tukar-katalaluan" component={ChangePasswordPage} />
        <Route path="/lupa-katalaluan" component={ForgotPasswordPage} />
        <Route component={NotFound} />
      </Switch>
    </ClerkProvider>
  );
}

function App() {
  if (!clerkPubKey) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 text-center">
        <div>
          <h1 className="text-xl font-bold mb-2">Konfigurasi Clerk hilang</h1>
          <p className="text-sm text-muted-foreground">
            VITE_CLERK_PUBLISHABLE_KEY tidak ditetapkan. Sila restart pelayan.
          </p>
        </div>
      </div>
    );
  }
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={basePath}>
          <ClerkRoutedApp />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
