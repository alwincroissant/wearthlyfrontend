import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import axios from "axios";
import Swal from "sweetalert2";
import { Register } from "./assets/pages/Register";
import { Login } from "./assets/pages/Login";
import { isDeactivationError, loadUser } from "./actions/userActions";
import { Homepage } from "./assets/pages/customer/Homepage";
import { Shop } from "./assets/pages/customer/Shop";
import { ProductDetails } from "./assets/pages/customer/ProductDetails";
import { Orders } from "./assets/pages/customer/Orders";
import { Profile } from "./assets/pages/customer/Profile";
import { Cart } from "./assets/pages/customer/Cart";
import { Shipping } from "./assets/pages/customer/Shipping";
import { ConfirmOrder } from "./assets/pages/customer/ConfirmOrder";
import { About } from "./assets/pages/customer/About";
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import { Layout } from "./assets/components/Layout";
import { RiderLayout } from "./assets/components/RiderLayout";
import { ScrollToTop } from "./assets/components/ScrollToTop";
import "./App.css";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { AdminLayout } from "./assets/components/AdminLayout";
import { AdminDashboard } from "./assets/pages/admin/AdminDashboard";
import { AdminInventory } from "./assets/pages/admin/AdminInventory";
import { AdminOrders } from "./assets/pages/admin/AdminOrders";
import { AdminDispatch } from "./assets/pages/admin/AdminDispatch";
import { AdminRiderApplications } from "./assets/pages/admin/AdminRiderApplications";
import { AdminProducts } from "./assets/pages/admin/AdminProducts";
import { AdminReviews } from "./assets/pages/admin/AdminReviews";
import { AdminStoreSettings } from "./assets/pages/admin/AdminStoreSettings";
import { AdminCustomers } from "./assets/pages/admin/AdminCustomers";
import ProtectedRoute from "./assets/components/ProtectedRoute";
import { RiderDashboard } from "./assets/pages/rider/RiderDashboard";
import { RiderOverview } from "./assets/pages/rider/RiderOverview";
import { RiderProfile } from "./assets/pages/rider/RiderProfile";
import { RiderApplication } from "./assets/pages/rider/RiderApplication";
import { LOGOUT_SUCCESS } from "./constants/userConstants";

let deactivationHandlingPromise = null;

const DashboardRedirect = () => {
  const { user } = useSelector((state) => state.auth);
  const applicationStatus = user?.riderApplication?.status;
  if (user?.role === "admin") return <Navigate to="/admin/dashboard" replace />;
  if (user?.role === "rider" || applicationStatus === "approved") {
    return <Navigate to="/rider/dashboard" replace />;
  }
  if (applicationStatus === "pending" || applicationStatus === "rejected") {
    return <Navigate to="/apply-rider" replace />;
  }
  return <Navigate to="/" replace />;
};

// Redirects already-authenticated users away from guest-only pages (/login, /register).
const GuestRoute = ({ children }) => {
  const { isAuthenticated, loading } = useSelector((state) => state.auth);
  if (loading) return null;
  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  return children;
};

// Keeps pending/rejected applicants on their status page, and approved riders
// inside the rider dashboard instead of the customer storefront/account pages.
const CustomerGate = ({ children }) => {
  const { user } = useSelector((state) => state.auth);
  const applicationStatus = user?.riderApplication?.status;

  if (user?.role === "rider" || applicationStatus === "approved") {
    return <Navigate to="/rider/dashboard" replace />;
  }
  if (applicationStatus === "pending" || applicationStatus === "rejected") {
    return <Navigate to="/apply-rider" replace />;
  }
  return children;
};

function App() {
  const dispatch = useDispatch();

  useEffect(() => {
    const interceptorId = axios.interceptors.response.use(
      (response) => response,
      async (error) => {
        if (isDeactivationError(error) && !error?.config?.skipDeactivationRedirect) {
          if (!deactivationHandlingPromise) {
            const message = error.response.data.message;
            deactivationHandlingPromise = Swal.fire({
              icon: "warning",
              title: "Account deactivated",
              text: message,
              confirmButtonText: "Go to login",
              allowOutsideClick: false,
              allowEscapeKey: false,
              buttonsStyling: false,
              customClass: {
                popup: "rounded-xl border border-zinc-200 shadow-xl",
                title: "text-base font-bold text-zinc-900",
                htmlContainer: "text-sm text-zinc-600",
                confirmButton:
                  "rounded-md bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800",
              },
            }).then(() => {
              try {
                localStorage.removeItem("isLoggedIn");
              } catch {
                // Redux still clears the session if storage is unavailable.
              }
              dispatch({ type: LOGOUT_SUCCESS });
              window.location.assign("/login");
            });
          }
          await deactivationHandlingPromise;
        }
        return Promise.reject(error);
      },
    );

    return () => axios.interceptors.response.eject(interceptorId);
  }, [dispatch]);

  // Restore the authenticated session (if any) from the JWT cookie on load.
  // This effect runs after the interceptor setup above.
  useEffect(() => {
    let shouldLoad;
    try {
      shouldLoad = !!localStorage.getItem("isLoggedIn");
    } catch {
      shouldLoad = false;
    }
    if (shouldLoad) {
      dispatch(loadUser());
    }
  }, [dispatch]);

  return (
    <>
      <BrowserRouter>
        <ScrollToTop />
        <Routes>
          {/* Rider application stays standalone; the rider workspace uses the
              same admin-style shell and menu. */}
          <Route
            path="/apply-rider"
            element={
              <ProtectedRoute>
                <RiderApplication />
              </ProtectedRoute>
            }
          />
          <Route
            element={
              <ProtectedRoute allowedRole="rider">
                <RiderLayout />
              </ProtectedRoute>
            }
          >
            <Route
              path="/rider"
              element={<Navigate to="/rider/dashboard" replace />}
            />
            <Route path="/rider/dashboard" element={<RiderOverview />} />
            <Route path="/rider/deliveries" element={<RiderDashboard />} />
            <Route path="/rider/profile" element={<RiderProfile />} />
          </Route>

          {/* Customer pages — blocked for pending applicants and riders. */}
          <Route element={<CustomerGate><Layout /></CustomerGate>}>
            <Route path="/" element={<Homepage />} />
            <Route path="/profile" element={<Profile />} />
            <Route
              path="/profile/personal-info"
              element={<Profile activeTab="profile" />}
            />
            <Route
              path="/profile/address"
              element={<Profile activeTab="address" />}
            />
            <Route path="/shop" element={<Shop />} />
            <Route path="/about" element={<About />} />
            <Route path="/product/:id" element={<ProductDetails />} />
            <Route path="/cart" element={<Cart />} />
            <Route
              path="/checkout/shipping"
              element={
                <ProtectedRoute>
                  <Shipping />
                </ProtectedRoute>
              }
            />
            <Route
              path="/checkout/confirm"
              element={
                <ProtectedRoute>
                  <ConfirmOrder />
                </ProtectedRoute>
              }
            />
            <Route
              path="/orders"
              element={
                <ProtectedRoute>
                  <Orders />
                </ProtectedRoute>
              }
            />
            {/* Compatibility aliases matching reference repo routes */}
            <Route path="/shipping" element={<Navigate to="/checkout/shipping" replace />} />
            <Route path="/confirm" element={<Navigate to="/checkout/confirm" replace />} />
            <Route path="/orders/me" element={<Navigate to="/orders" replace />} />
          </Route>

          {/* Admin routes — requires authenticated admin role
              Reference: itcp318-s3a-2026/frontend/src/Components/Route/ProtectedRoute.jsx */}
          <Route
            element={
              <ProtectedRoute isAdmin>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="/admin/dashboard" element={<AdminDashboard />} />
            <Route path="/admin/inventory" element={<AdminInventory />} />
            <Route path="/admin/orders" element={<AdminOrders />} />
            <Route path="/admin/dispatch" element={<AdminDispatch />} />
            <Route
              path="/admin/rider-applications"
              element={<AdminRiderApplications />}
            />
            <Route path="/admin/products" element={<AdminProducts />} />
            <Route path="/admin/reviews" element={<AdminReviews />} />
            <Route path="/admin/customers" element={<AdminCustomers />} />
            <Route path="/admin/settings" element={<AdminStoreSettings />} />
          </Route>

          {/* Auth routes — with navigation menu, blocked when already authenticated */}
          <Route element={<Layout />}>
            <Route
              path="/login"
              element={
                <GuestRoute>
                  <Login />
                </GuestRoute>
              }
            />
            <Route
              path="/register"
              element={
                <GuestRoute>
                  <Register />
                </GuestRoute>
              }
            />
          </Route>
          <Route path="/dashboard" element={<DashboardRedirect />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <ToastContainer
          position="bottom-right"
          autoClose={3500}
          hideProgressBar={false}
          newestOnTop
          closeOnClick
          rtl={false}
          pauseOnFocusLoss
          draggable
          pauseOnHover
          theme="light"
          toastClassName="text-xs font-sans font-medium"
        />
      </BrowserRouter>
    </>
  );
}

export default App;
