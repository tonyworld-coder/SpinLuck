import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";

import RouteFallback from "./components/RouteFallback";
import ProtectedRoute from "./components/ProtectedRoute";
import VerifiedRoute from "./components/VerifiedRoute";
import AdminRoute from "./components/AdminRoute";
import PlayerRoute from "./components/PlayerRoute";
import MainLayout from "./layouts/MainLayout";
import MaintenanceGate from "./components/MaintenanceGate";
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/register"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const LegalPage = lazy(() => import("./pages/LegalPage"));
const PaymentSuccess = lazy(() => import("./pages/PaymentSuccess"));
const VerifyEmail = lazy(() => import("./pages/VerifyEmail"));
const HomeRoute = lazy(() => import("./pages/HomeRoute"));

const Dashboard = lazy(() => import("./pages/Dashboard"));
const Transactions = lazy(() => import("./pages/Transactions"));
const Wallet = lazy(() => import("./pages/Wallet"));
const Profile = lazy(() => import("./pages/Profile"));
const DeleteAccount = lazy(() => import("./pages/DeleteAccount"));
const BankAccounts = lazy(() => import("./pages/BankAccounts"));
const GameLobby = lazy(() => import("./pages/GameLobby"));
const TwoManSpin = lazy(() => import("./pages/TwoManSpin"));
const GameView = lazy(() => import("./pages/GameView"));
const GameHistory = lazy(() => import("./pages/GameHistory"));
const AdminWithdrawals = lazy(() => import("./pages/AdminWithdrawals"));
const AdminAnnouncements = lazy(() => import("./pages/AdminAnnouncements"));
const AdminTwoManSpin = lazy(() => import("./pages/AdminTwoManSpin"));
const AdminUsers = lazy(() => import("./pages/AdminUsers"));
const AdminMaintenance = lazy(() => import("./pages/AdminMaintenance"));

function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<HomeRoute />} />

          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/terms" element={<LegalPage kind="terms" />} />
          <Route path="/privacy" element={<LegalPage kind="privacy" />} />
          <Route path="/refunds" element={<LegalPage kind="refunds" />} />
          <Route path="/fair-play" element={<LegalPage kind="fair-play" />} />
          <Route path="/payment-success" element={<PaymentSuccess />} />

          <Route
            path="/verify-email"
            element={
              <ProtectedRoute>
                <VerifyEmail />
              </ProtectedRoute>
            }
          />

          <Route
            path="/delete-account"
            element={
              <ProtectedRoute>
                <DeleteAccount />
              </ProtectedRoute>
            }
          />

          <Route
            element={
              <ProtectedRoute>
                <VerifiedRoute>
                  <MaintenanceGate>
                    <MainLayout />
                  </MaintenanceGate>
                </VerifiedRoute>
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard" element={<Dashboard />} />
            <Route
              path="/wallet"
              element={
                <PlayerRoute>
                  <Wallet />
                </PlayerRoute>
              }
            />
            <Route
              path="/transactions"
              element={
                <PlayerRoute>
                  <Transactions />
                </PlayerRoute>
              }
            />
            <Route
              path="/bank-accounts"
              element={
                <PlayerRoute>
                  <BankAccounts />
                </PlayerRoute>
              }
            />
            <Route path="/profile" element={<Profile />} />
            <Route path="/game-lobby" element={<GameLobby />} />
            <Route
              path="/two-man-spin"
              element={
                <PlayerRoute>
                  <TwoManSpin />
                </PlayerRoute>
              }
            />
            <Route path="/games/:id" element={<GameView />} />
            <Route
              path="/game-history"
              element={
                <PlayerRoute>
                  <GameHistory />
                </PlayerRoute>
              }
            />
            <Route
              path="/admin/users"
              element={
                <AdminRoute>
                  <AdminUsers />
                </AdminRoute>
              }
            />
            <Route
              path="/admin/withdrawals"
              element={
                <AdminRoute>
                  <AdminWithdrawals />
                </AdminRoute>
              }
            />
            <Route
              path="/admin/announcements"
              element={
                <AdminRoute>
                  <AdminAnnouncements />
                </AdminRoute>
              }
            />
            <Route
              path="/admin/two-man-spin"
              element={
                <AdminRoute>
                  <AdminTwoManSpin />
                </AdminRoute>
              }
            />
            <Route
              path="/admin/maintenance"
              element={
                <AdminRoute>
                  <AdminMaintenance />
                </AdminRoute>
              }
            />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
