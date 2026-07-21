import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Ping } from "@ui-halo/ui";

import { AuthProvider } from "./auth";
import { ChaosProvider } from "./chaos";
import { ChaosPanel } from "./components/ChaosPanel";
import { Protected } from "./components/Protected";

import { DashboardPage } from "./pages/DashboardPage";
import { ForgotPasswordPage } from "./pages/ForgotPasswordPage";
import { LoginPage } from "./pages/LoginPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { ResetPasswordPage } from "./pages/ResetPasswordPage";
import { SignupPage } from "./pages/SignupPage";
import { StatesPage } from "./pages/StatesPage";
import { VerifyEmailPage } from "./pages/VerifyEmailPage";

export function App() {
  return (
    <ChaosProvider>
      <BrowserRouter>
        <AuthProvider>
          <a href="#main" className="skip-link">
            Skip to content
          </a>

          <Routes>
            <Route path="/" element={<Navigate to="/login" replace />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
            <Route path="/states" element={<StatesPage />} />
            <Route
              path="/dashboard"
              element={
                <Protected>
                  <DashboardPage />
                </Protected>
              }
            />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>

          <ChaosPanel />

          {/* One toast host for the whole app. Every notice — errors, rate
              limits, the "link sent" confirmations — is a Ping fired from
              wherever it happens. Top-center keeps it near the auth card. */}
          <Ping position="top-center" />
        </AuthProvider>
      </BrowserRouter>
    </ChaosProvider>
  );
}
