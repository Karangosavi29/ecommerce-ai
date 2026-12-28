import { lazy, Suspense, useEffect } from "react";
import Spinner from "@/components/shared/Spinner";
import { BrowserRouter, Routes, Route } from "react-router-dom";

import { Toaster } from "react-hot-toast";

import { useAuth } from "@/hooks/useAuth";
import useWishlistStore from "@/store/wishlistStore";
import useCartStore from "@/store/cartStore";
import useCouponStore from "@/store/couponStore";
import MainLayout from "@/components/layout/MainLayout";
import ProtectedRoute from "@/components/shared/ProtectedRoute";

import Home from "@/pages/Home";

import ScrollToTop from "./components/shared/ScrollToTop";
import TopLoadingBar from "@/components/shared/TopLoadingBar";


// Pages load on first visit, so shoppers do not download the admin panel.
const ProductDetail = lazy(() => import("@/pages/ProductDetail"));
const EMIInfo = lazy(() => import("@/pages/EMIInfo"));
const Cart = lazy(() => import("@/pages/Cart"));
const Checkout = lazy(() => import("@/pages/Checkout"));
const Orders = lazy(() => import("@/pages/Orders"));
const OrderDetail = lazy(() => import("@/pages/OrderDetail"));
const Login = lazy(() => import("@/pages/Login"));
const Register = lazy(() => import("@/pages/Register"));
const Profile = lazy(() => import("@/pages/Profile"));
const AdminDashboard = lazy(() => import("@/pages/admin/AdminDashboard"));
const AdminProducts = lazy(() => import("@/pages/admin/AdminProducts"));
const AdminOrders = lazy(() => import("@/pages/admin/AdminOrders"));
const AdminUsers = lazy(() => import("@/pages/admin/AdminUsers"));
const AdminHomeSections = lazy(() => import("@/pages/admin/AdminHomeSections"));
const AdminCoupons = lazy(() => import("@/pages/admin/AdminCoupons"));
const Wishlist = lazy(() => import("@/pages/Wishlist"));
const About = lazy(() => import("@/pages/About"));
const AdminLayout = lazy(() => import("@/components/layout/AdminLayout"));

function App() {
  const { checkAuth, isAuthenticated, isLoading } = useAuth();
  const fetchWishlist = useWishlistStore((s) => s.fetchWishlist);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    if (isLoading) return;
    if (isAuthenticated) {
      fetchWishlist();
      useCartStore.getState().fetchCart(); // keeps the header badge right after a reload
    } else {
      useCartStore.getState().reset();
      useWishlistStore.getState().reset();
      useCouponStore.getState().clearCoupon();
    }
  }, [isAuthenticated, isLoading, fetchWishlist]);

  return (
    <BrowserRouter>
      <ScrollToTop />
      <TopLoadingBar />
      <Toaster position="top-center" />
      {/* AIChatButton intentionally NOT mounted here — it's mounted once inside MainLayout so it
          only appears on storefront routes, not the admin panel. Mounting it here too created a
          second, independent instance stacked on top of the storefront one (colliding popups/panels). */}
      <Routes>
        {/* Storefront — wrapped in the customer Navbar/Footer */}
        <Route element={<MainLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/products/:id" element={<ProductDetail />} />
          <Route path="/emi" element={<EMIInfo />} />
          <Route path="/about" element={<About />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          <Route path="/cart" element={<ProtectedRoute><Cart /></ProtectedRoute>} />
          <Route path="/checkout" element={<ProtectedRoute><Checkout /></ProtectedRoute>} />
          <Route path="/orders" element={<ProtectedRoute><Orders /></ProtectedRoute>} />
          <Route path="/orders/:orderId" element={<ProtectedRoute><OrderDetail /></ProtectedRoute>} />
          <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
          <Route path="/wishlist" element={<ProtectedRoute><Wishlist /></ProtectedRoute>} />
        </Route>

        {/* Admin panel — its own sidebar layout, no storefront Navbar/Footer */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute adminOnly>
              <Suspense fallback={<Spinner fullScreen />}>
                <AdminLayout />
              </Suspense>
            </ProtectedRoute>
          }
        >
          <Route index element={<AdminDashboard />} />
          <Route path="products" element={<AdminProducts />} />
          <Route path="orders" element={<AdminOrders />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="home-sections" element={<AdminHomeSections />} />
          <Route path="coupons" element={<AdminCoupons />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;