import React, { Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "react-hot-toast";
import { AuthProvider } from "./providers/AuthProvider";
import { ProtectedRoute, RoleRedirect } from "./routes/ProtectedRoute";
import { AppLayout } from "./layouts/AppLayout";

const LoginPage = lazy(() =>
  import("./pages/LoginPage").then((m) => ({ default: m.LoginPage }))
);
const SignupPage = lazy(() =>
  import("./pages/SignupPage").then((m) => ({ default: m.SignupPage }))
);
const StudentDashboardPage = lazy(() =>
  import("./pages/student/StudentDashboardPage").then((m) => ({
    default: m.StudentDashboardPage,
  }))
);
const StudentTicketsPage = lazy(() =>
  import("./pages/student/StudentTicketsPage").then((m) => ({
    default: m.StudentTicketsPage,
  }))
);
const CreateTicketPage = lazy(() =>
  import("./pages/student/CreateTicketPage").then((m) => ({
    default: m.CreateTicketPage,
  }))
);
const StaffDashboardPage = lazy(() =>
  import("./pages/staff/StaffDashboardPage").then((m) => ({
    default: m.StaffDashboardPage,
  }))
);
const StaffTicketsPage = lazy(() =>
  import("./pages/staff/StaffTicketsPage").then((m) => ({
    default: m.StaffTicketsPage,
  }))
);
const StaffReopenRequestsPage = lazy(() =>
  import("./pages/staff/StaffReopenRequestsPage").then((m) => ({
    default: m.StaffReopenRequestsPage,
  }))
);
const TicketDetailsPage = lazy(() =>
  import("./pages/TicketDetailsPage").then((m) => ({
    default: m.TicketDetailsPage,
  }))
);
const ForbiddenPage = lazy(() =>
  import("./pages/ErrorPages").then((m) => ({ default: m.ForbiddenPage }))
);
const NotFoundPage = lazy(() =>
  import("./pages/ErrorPages").then((m) => ({ default: m.NotFoundPage }))
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error: unknown) => {
        const status = (error as { response?: { status?: number } })?.response
          ?.status;
        if (status && status >= 400 && status < 500) return false;
        return failureCount < 1;
      },
      refetchOnWindowFocus: false,
    },
  },
});

const PageLoader: React.FC = () => (
  <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
    Loading...
  </div>
);

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/" element={<RoleRedirect />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
              <Route path="/403" element={<ForbiddenPage />} />
              <Route path="/404" element={<NotFoundPage />} />

              {/* Student Routes */}
              <Route element={<ProtectedRoute allowedRoles={["student"]} />}>
                <Route element={<AppLayout />}>
                  <Route
                    path="/student/dashboard"
                    element={<StudentDashboardPage />}
                  />
                  <Route
                    path="/student/tickets"
                    element={<StudentTicketsPage />}
                  />
                  <Route
                    path="/student/tickets/new"
                    element={<CreateTicketPage />}
                  />
                  <Route
                    path="/student/tickets/:id"
                    element={<TicketDetailsPage />}
                  />
                </Route>
              </Route>

              {/* Staff Routes */}
              <Route element={<ProtectedRoute allowedRoles={["staff"]} />}>
                <Route element={<AppLayout />}>
                  <Route
                    path="/staff/dashboard"
                    element={<StaffDashboardPage />}
                  />
                  <Route
                    path="/staff/tickets"
                    element={<StaffTicketsPage />}
                  />
                  <Route
                    path="/staff/tickets/:id"
                    element={<TicketDetailsPage />}
                  />
                  <Route
                    path="/staff/reopen-requests"
                    element={<StaffReopenRequestsPage />}
                  />
                </Route>
              </Route>

              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
        <Toaster position="top-right" />
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
