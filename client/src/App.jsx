import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { ThemeProvider } from "./context/ThemeContext";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { SocketProvider } from "./context/SocketContext";
import { ErrorBoundary } from "./components/ui/ErrorBoundary";
import { AppLayout } from "./components/layout/AppLayout";
import { GuestOnlyRoute, ProtectedRoute } from "./routes/ProtectedRoute";

import { LandingPage } from "./pages/LandingPage";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { VerifyPhonePage } from "./pages/VerifyPhonePage";
import { DonorOverviewPage } from "./pages/DonorOverviewPage";
import { DonationHistoryPage } from "./pages/DonationHistoryPage";
import { MyRequestsPage } from "./pages/MyRequestsPage";
import { CreateRequestPage } from "./pages/CreateRequestPage";
import { RequestDetailPage } from "./pages/RequestDetailPage";
import { FindDonorsPage } from "./pages/FindDonorsPage";
import { NotificationsPage } from "./pages/NotificationsPage";
import { ChatsPage } from "./pages/ChatsPage";
import { AccountPage } from "./pages/AccountPage";
import { NotFoundPage } from "./pages/NotFoundPage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

const AppHomeRedirect = () => {
  const { user } = useAuth();
  return (
    <Navigate
      to={user?.role === "donor" ? "/app/overview" : "/app/requests"}
      replace
    />
  );
};

export function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <SocketProvider>
              <BrowserRouter>
                <Routes>
                  <Route path="/" element={<LandingPage />} />

                  <Route element={<GuestOnlyRoute />}>
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register" element={<RegisterPage />} />
                  </Route>

                  <Route element={<ProtectedRoute requireVerified={false} />}>
                    <Route path="/verify-phone" element={<VerifyPhonePage />} />
                  </Route>

                  <Route element={<ProtectedRoute requireVerified />}>
                    <Route path="/app" element={<AppLayout />}>
                      <Route index element={<AppHomeRedirect />} />

                      <Route element={<ProtectedRoute requireVerified requireDonor />}>
                        <Route path="overview" element={<DonorOverviewPage />} />
                        <Route path="history" element={<DonationHistoryPage />} />
                      </Route>

                      <Route path="requests" element={<MyRequestsPage />} />
                      <Route path="requests/new" element={<CreateRequestPage />} />
                      <Route path="requests/:id" element={<RequestDetailPage />} />
                      <Route path="find-donors" element={<FindDonorsPage />} />
                      <Route path="notifications" element={<NotificationsPage />} />
                      <Route path="chats" element={<ChatsPage />} />
                      <Route path="chats/:conversationId" element={<ChatsPage />} />
                      <Route path="account" element={<AccountPage />} />
                    </Route>
                  </Route>

                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </BrowserRouter>
              <Toaster richColors position="top-right" />
            </SocketProvider>
          </AuthProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
