import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Home from "../features/customer/pages/Home";
import AdminRoute from "./AdminRoute";
import ScrollToTop from "./ScrollToTop";

const Men = lazy(() => import("../features/customer/pages/Men"));
const Women = lazy(() => import("../features/customer/pages/Women"));
const Trending = lazy(() => import("../features/customer/pages/Trending"));
const ProductDetail = lazy(() => import("../features/customer/pages/ProductDetail"));
const Cart = lazy(() => import("../features/customer/pages/Cart"));
const Checkout = lazy(() => import("../features/customer/pages/Checkout"));
const OrderDetails = lazy(() => import("../features/customer/pages/OrderDetails"));
const UserOrders = lazy(() => import("../features/customer/pages/UserOrders"));
const AboutUs = lazy(() => import("../features/customer/pages/AboutUs"));
const ContactUs = lazy(() => import("../features/customer/pages/ContactUs"));
const PrivacyPolicy = lazy(() => import("../features/customer/pages/PrivacyPolicy"));
const TermsConditions = lazy(() => import("../features/customer/pages/TermsConditions"));
const RefundPolicy = lazy(() => import("../features/customer/pages/RefundPolicy"));
const ShippingPolicy = lazy(() => import("../features/customer/pages/ShippingPolicy"));
const Login = lazy(() => import("../features/auth/pages/Login"));

const AdminLayout = lazy(() => import("../features/admin/components/AdminLayout"));
const Dashboard = lazy(() => import("../features/admin/pages/Dashboard"));
const InventoryManager = lazy(() => import("../features/admin/pages/InventoryManager"));
const AddProduct = lazy(() => import("../features/admin/pages/AddProduct"));
const EditProduct = lazy(() => import("../features/admin/pages/EditProduct"));
const InventoryLogs = lazy(() => import("../features/admin/pages/InventoryLogs"));
const SectionManager = lazy(() => import("../features/admin/pages/SectionManager"));
const OrderManager = lazy(() => import("../features/admin/pages/OrderManager"));
const CouponManager = lazy(() => import("../features/admin/pages/CouponManager"));

function RouteFallback() {
  return (
    <div style={{ minHeight: "60vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div
        style={{
          width: "28px",
          height: "28px",
          border: "2.5px solid #e5e5e5",
          borderTopColor: "#111111",
          borderRadius: "50%",
          animation: "spin 0.7s linear infinite",
        }}
        aria-label="Loading page"
      />
    </div>
  );
}

export default function AppRoutes() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Suspense fallback={<RouteFallback />}>
        <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/men" element={<Men />} />
        <Route path="/women" element={<Women />} />
        <Route path="/trending" element={<Trending />} />
        <Route path="/product/:id" element={<ProductDetail />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/order/:orderId" element={<OrderDetails />} />
        <Route path="/orders" element={<UserOrders />} />
        <Route path="/login" element={<Login />} />

        {/* Informational & Legal Pages */}
        <Route path="/about-us" element={<AboutUs />} />
        <Route path="/contact-us" element={<ContactUs />} />
        <Route path="/privacy-policy" element={<PrivacyPolicy />} />
        <Route path="/terms-conditions" element={<TermsConditions />} />
        <Route path="/refund-policy" element={<RefundPolicy />} />
        <Route path="/shipping-policy" element={<ShippingPolicy />} />

        {/* Protected Admin Routes */}
        <Route element={<AdminRoute />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="inventory" element={<InventoryManager />} />
            <Route path="add-product" element={<AddProduct />} />
            <Route path="edit-product/:id" element={<EditProduct />} />
            <Route path="logs" element={<InventoryLogs />} />
            <Route path="sections" element={<SectionManager />} />
            <Route path="orders" element={<OrderManager />} />
            <Route path="coupons" element={<CouponManager />} />
          </Route>
        </Route>
      </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
