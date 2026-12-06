import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";
import { useCart } from "../context/CartContext";
import { orderApi } from "../api/orderApi";
import { paymentApi } from "../api/paymentApi";
import { couponApi } from "../api/couponApi";
import { shippingApi } from "../api/shippingApi";
import { validateAddress, validateAddressField, validateAddressMap } from "../../../utils/validators";
import Navbar from "../components/layout/Navbar";
import Footer from "../components/layout/Footer";
import "../styles/checkout.css";

const DEFAULT_ADDRESS = {
  recipientName: "",
  phone: "",
  email: "",
  streetAddress: "",
  city: "Kolhapur",
  state: "Maharashtra",
  postalCode: "",
  country: "India",
  isDefault: false,
};

export default function Checkout() {
  const { user } = useAuth();
  const { cartItems, cartTotal, refreshCart, removeFromCart, updateQuantity } = useCart();
  const navigate = useNavigate();

  // Address State
  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [guestAddressSaved, setGuestAddressSaved] = useState(() => {
    try {
      const saved = sessionStorage.getItem("osmaki_guest_address");
      return Boolean(saved && JSON.parse(saved)?.recipientName);
    } catch {
      return false;
    }
  });
  const [newAddress, setNewAddress] = useState(() => {
    try {
      const saved = sessionStorage.getItem("osmaki_guest_address");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.recipientName) {
          return {
            ...DEFAULT_ADDRESS,
            ...parsed,
            city: parsed.city || DEFAULT_ADDRESS.city,
            state: parsed.state || DEFAULT_ADDRESS.state,
          };
        }
      }
    } catch {}
    return { ...DEFAULT_ADDRESS };
  });

  // Checkout Options
  const [shippingMethod, setShippingMethod] = useState("standard");
  const [paymentMethod, setPaymentMethod] = useState("online"); // 100% online prepaid via Razorpay
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponError, setCouponError] = useState("");
  const [couponLoading, setCouponLoading] = useState(false);

  // Pricing Summary State (Flat ₹50 Delivery Fee, Tax Included in Product Price)
  const [summary, setSummary] = useState({
    items: [],
    outOfStockItems: [],
    hasOutOfStock: false,
    subtotal: cartTotal,
    shippingCharge: cartTotal > 0 ? 50 : 0,
    discount: 0,
    tax: 0,
    finalAmount: cartTotal + (cartTotal > 0 ? 50 : 0),
  });

  // UI States
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [loadingOrder, setLoadingOrder] = useState(false);
  const [error, setError] = useState("");
  
  // Payment Simulator State
  const [showSimulator, setShowSimulator] = useState(false);
  const [simulatorDetails, setSimulatorDetails] = useState(null);

  // Fetch Addresses on Mount
  useEffect(() => {
    if (user) {
      fetchAddresses();
    }
  }, [user]);

  // Re-calculate Summary when options change (works for both logged-in & guest users)
  useEffect(() => {
    if (cartItems.length > 0) {
      calculateSummary();
    } else {
      setSummary({
        items: [],
        outOfStockItems: [],
        hasOutOfStock: false,
        subtotal: 0,
        shippingCharge: 0,
        discount: 0,
        tax: 0,
        finalAmount: 0,
      });
    }
  }, [user, selectedAddressId, shippingMethod, appliedCoupon, cartItems]);

  const handleRemoveItem = async (itemId) => {
    try {
      setError("");
      await removeFromCart(itemId);
    } catch (err) {
      console.error("Failed to remove item from checkout:", err);
      setError("Failed to remove item. Please try again.");
    }
  };

  const handleUpdateQty = async (itemId, newQty) => {
    try {
      setError("");
      if (newQty <= 0) {
        await removeFromCart(itemId);
      } else {
        await updateQuantity(itemId, newQty);
      }
    } catch (err) {
      console.error("Failed to update item quantity:", err);
      setError("Failed to update quantity. Please try again.");
    }
  };

  const fetchAddresses = async () => {
    try {
      const list = await orderApi.getAddresses(user.id);
      setAddresses(list);
      if (list.length > 0) {
        const def = list.find((a) => a.isDefault) || list[0];
        setSelectedAddressId(def.id);
      } else {
        setShowAddressForm(true);
      }
    } catch (err) {
      console.error("Failed to load addresses:", err);
    }
  };

  const calculateSummary = async () => {
    setLoadingSummary(true);
    try {
      const summaryData = user
        ? await orderApi.getCheckoutSummary(
            user.id,
            selectedAddressId || null,
            appliedCoupon ? appliedCoupon.code : null,
            shippingMethod
          )
        : await orderApi.getGuestCheckoutSummary(
            cartItems.map((i) => ({ variantId: i.id, quantity: i.quantity })),
            appliedCoupon ? appliedCoupon.code : null
          );
      setSummary(summaryData);
      setError("");
    } catch (err) {
      console.error("Failed to fetch checkout summary:", err);
      setError(err.message || "Failed to update pricing calculations");
    } finally {
      setLoadingSummary(false);
    }
  };

  const handleAddressFieldChange = (field, rawValue, requireEmail = false) => {
    let value = rawValue;
    if (field === "phone" || field === "postalCode") {
      value = rawValue.replace(/\D/g, "");
    }
    setNewAddress((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      const msg = validateAddressField(field, value, { requireEmail });
      setFieldErrors((prev) => ({ ...prev, [field]: msg }));
    }
  };

  const handleAddressFieldBlur = (field, requireEmail = false) => {
    const msg = validateAddressField(field, newAddress[field], { requireEmail });
    setFieldErrors((prev) => ({ ...prev, [field]: msg }));
  };

  const handleGuestAddressSave = (e) => {
    e.preventDefault();
    const { error: valErr, errors, cleaned } = validateAddressMap(newAddress, { requireEmail: true });
    if (valErr) {
      setFieldErrors(errors);
      setError(valErr);
      return;
    }
    setFieldErrors({});
    setError("");
    setNewAddress(cleaned);
    try {
      sessionStorage.setItem("osmaki_guest_address", JSON.stringify(cleaned));
    } catch {}
    setGuestAddressSaved(true);
  };

  // Address Submit Handler
  const handleAddressSubmit = async (e) => {
    e.preventDefault();
    const { error: valErr, errors, cleaned } = validateAddressMap(newAddress, { requireEmail: false });
    if (valErr) {
      setFieldErrors(errors);
      setError(valErr);
      return;
    }

    try {
      setFieldErrors({});
      setError("");
      const added = await orderApi.addAddress({
        userId: user.id,
        ...cleaned,
      });
      setAddresses((prev) => [added.address, ...prev]);
      setSelectedAddressId(added.address.id);
      setShowAddressForm(false);
      setNewAddress({ ...DEFAULT_ADDRESS });
    } catch (err) {
      setError(err.message || "Failed to add address");
    }
  };

  // Coupon Handlers
  const handleApplyCoupon = async () => {
    const code = couponCode.trim();
    if (!code) {
      setCouponError("Please enter a promo code");
      return;
    }
    setCouponLoading(true);
    setCouponError("");
    try {
      const validation = await couponApi.validateCoupon(code, summary.subtotal);
      setAppliedCoupon({
        code: validation.code,
        discount: validation.discount,
      });
      setCouponCode("");
    } catch (err) {
      setCouponError(err.message || "Invalid coupon code");
      setAppliedCoupon(null);
    } finally {
      setCouponLoading(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponError("");
  };

  // Load Razorpay Script Dynamically
  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      if (window.Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  // Place Order Action
  const handlePlaceOrder = async () => {
    if (user && !selectedAddressId) {
      setError("Please select or add a shipping address");
      return;
    }

    let guestCleanedAddress = null;
    if (!user) {
      const { error: valErr, errors, cleaned } = validateAddressMap(newAddress, { requireEmail: true });
      if (valErr) {
        setFieldErrors(errors);
        setError(valErr);
        return;
      }
      setFieldErrors({});
      guestCleanedAddress = cleaned;
      if (!guestAddressSaved) {
        setNewAddress(cleaned);
        setGuestAddressSaved(true);
        try {
          sessionStorage.setItem("osmaki_guest_address", JSON.stringify(cleaned));
        } catch {}
      }
    }

    setLoadingOrder(true);
    setError("");

    try {
      // 1. Create Pending Order for Online Payment (Logged-in or Guest)
      const placement = user
        ? await orderApi.createOrder(
            user.id,
            selectedAddressId,
            appliedCoupon ? appliedCoupon.code : null,
            shippingMethod,
            "online"
          )
        : await orderApi.createGuestOrder(
            cartItems.map((i) => ({ variantId: i.id, quantity: i.quantity })),
            guestCleanedAddress,
            appliedCoupon ? appliedCoupon.code : null,
            shippingMethod
          );

      const { orderId, guestToken, guestPhone, guestEmail } = placement;
      const purchasedIds = (summary.items || []).map((i) => i.variantId);

      // 2. Create Payment Request
      const gatewayResponse = await paymentApi.createPaymentRequest(orderId);

      if (gatewayResponse.isMock) {
        // Trigger Test Gateway Modal
        setSimulatorDetails({ ...gatewayResponse, guestToken, guestPhone, guestEmail, purchasedIds });
        setShowSimulator(true);
      } else {
        // Trigger Real Razorpay Gateway
        const scriptLoaded = await loadRazorpayScript();
        if (!scriptLoaded) {
          throw new Error("Failed to load Razorpay Payment Gateway. Check network connection.");
        }

        const options = {
          key: gatewayResponse.keyId,
          amount: Math.round(parseFloat(gatewayResponse.amount) * 100), // paise
          currency: "INR",
          name: "OSMAKÌ",
          description: `Order Purchase #${orderId.substring(0, 8)}`,
          order_id: gatewayResponse.gatewayOrderId,
          handler: async function (response) {
            try {
              setLoadingOrder(true);
              const verification = await paymentApi.verifyPayment({
                appOrderId: orderId,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpayOrderId: response.razorpay_order_id,
                razorpaySignature: response.razorpay_signature,
              });

              if (verification.success) {
                if (!user && guestToken) {
                  sessionStorage.setItem(
                    "osmaki_last_guest_order",
                    JSON.stringify({
                      orderId,
                      guestToken,
                      phone: guestPhone || newAddress.phone,
                      email: guestEmail || newAddress.email,
                    })
                  );
                }
                await refreshCart(purchasedIds);
                navigate(user ? `/order/${orderId}` : `/order/${orderId}?guest=1`, {
                  state: { animate: true, justPaidGuest: !user },
                });
              }
            } catch (err) {
              setError(err.message || "Payment verification failed");
              setLoadingOrder(false);
            }
          },
          prefill: {
            name: user ? user.name : newAddress.recipientName,
            email: user ? user.email : newAddress.email,
            contact: user ? (user.phone || "") : newAddress.phone,
          },
          theme: {
            color: "#111111",
          },
          modal: {
            ondismiss: function () {
              setLoadingOrder(false);
              setError("Payment cancelled by customer.");
            },
          },
        };

        const rzp = new window.Razorpay(options);
        rzp.open();
      }
    } catch (err) {
      setError(err.message || "Order placement failed");
      setLoadingOrder(false);
    }
  };

  // Mock Payment Action Simulation
  const handleSimulatePayment = async (success) => {
    setShowSimulator(false);
    if (!simulatorDetails) return;

    const { appOrderId, gatewayOrderId } = simulatorDetails;

    if (!success) {
      setError("Test payment declined. Order created in PENDING_PAYMENT status.");
      setLoadingOrder(false);
      // Let them view the pending order
      navigate(`/order/${appOrderId}`);
      return;
    }

    try {
      const mockPayload = {
        appOrderId,
        razorpayPaymentId: `pay_mock_${Math.random().toString(36).substring(2, 10)}`,
        razorpayOrderId: gatewayOrderId,
        razorpaySignature: "mock_signature_success",
      };

      const verification = await paymentApi.verifyPayment(mockPayload);
      if (verification.success) {
        if (!user && simulatorDetails.guestToken) {
          sessionStorage.setItem(
            "osmaki_last_guest_order",
            JSON.stringify({
              orderId: appOrderId,
              guestToken: simulatorDetails.guestToken,
              phone: simulatorDetails.guestPhone || newAddress.phone,
              email: simulatorDetails.guestEmail || newAddress.email,
            })
          );
        }
        await refreshCart(simulatorDetails.purchasedIds);
        navigate(user ? `/order/${appOrderId}` : `/order/${appOrderId}?guest=1`, {
          state: { justPlaced: true, justPaidGuest: !user },
        });
      }
    } catch (err) {
      setError(err.message || "Simulated payment verification failed");
    } finally {
      setLoadingOrder(false);
    }
  };

  return (
    <div className="checkout-page">
      <Navbar />

      <div className="checkout-container">
        {/* Progress Timeline */}
        <div className="checkout-progress">
          <div className="progress-step active">
            <span className="step-dot"></span>
            <span className="step-text">Cart</span>
          </div>
          <div className="progress-line active"></div>
          <div className="progress-step active">
            <span className="step-dot"></span>
            <span className="step-text">Checkout</span>
          </div>
          <div className="progress-line"></div>
          <div className="progress-step">
            <span className="step-dot"></span>
            <span className="step-text">Payment</span>
          </div>
        </div>

        <div className="checkout-layout">
          {/* Left Column: Form Configurations (70%) */}
          <div className="checkout-forms">
            <h1 className="checkout-main-title">Shipping & Payment</h1>

            {error && (
              <div className="checkout-error-banner" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                <span>
                  {(() => {
                    try {
                      const p = JSON.parse(error);
                      return p.message || p.error || error;
                    } catch {
                      return error;
                    }
                  })()}
                </span>
                {String(error).toLowerCase().includes("stock") && (
                  <Link to="/cart" style={{ color: "#b91c1c", fontWeight: 700, textDecoration: "underline", fontSize: "13px" }}>
                    Modify Cart Quantity →
                  </Link>
                )}
              </div>
            )}

            {summary.outOfStockItems?.length > 0 && (
              <div className="checkout-oos-banner" role="status">
                <span>
                  {summary.outOfStockItems.length === 1
                    ? "1 item in your cart is currently out of stock and has been excluded from your order total."
                    : `${summary.outOfStockItems.length} items in your cart are currently out of stock and have been excluded from your order total.`}
                </span>
              </div>
            )}

            {/* Section 1: Cart Items Review */}
            <section className="checkout-section">
              <div className="checkout-section-header-row">
                <h2 className="section-title" style={{ margin: 0 }}>1. Review Cart Items</h2>
                {cartItems.length > 0 && (
                  <span className="checkout-items-count-badge">
                    {cartItems.length} {cartItems.length === 1 ? "product" : "products"}
                  </span>
                )}
              </div>

              {cartItems.length === 0 ? (
                <div className="checkout-empty-cart-msg">
                  <p>Your shopping cart is currently empty.</p>
                  <Link to="/" className="continue-shopping-link">
                    Explore Products →
                  </Link>
                </div>
              ) : (
                <div className="checkout-items-preview">
                  {cartItems.map((item) => {
                    const oosInfo = (summary.outOfStockItems || []).find(
                      (oos) => oos.variantId === item.id
                    );
                    const isOutOfStock = Boolean(oosInfo);

                    return (
                    <div key={item.id} className={`checkout-preview-item ${isOutOfStock ? "out-of-stock" : ""}`}>
                      <img src={item.image} alt={item.name} className="preview-item-img" />
                      <div className="preview-item-info">
                        <div className="preview-item-title-row">
                          <h4 className="preview-item-name">{item.name}</h4>
                          {isOutOfStock && (
                            <span className="preview-item-oos-badge">
                              {oosInfo.availableStock > 0
                                ? `Only ${oosInfo.availableStock} left`
                                : "Out of Stock"}
                            </span>
                          )}
                        </div>
                        <p className="preview-item-variant">
                          {item.selectedSize && <span>Size: <strong>{item.selectedSize}</strong></span>}
                          {item.selectedColor && <span>Color: <strong>{item.selectedColor}</strong></span>}
                        </p>
                        {isOutOfStock && (
                          <p className="preview-item-oos-msg">
                            {oosInfo.availableStock > 0
                              ? `Only ${oosInfo.availableStock} available — reduce quantity or remove to include in this order.`
                              : "Currently out of stock — excluded from order total."}
                          </p>
                        )}
                        
                        <div className="preview-item-controls">
                          {/* Minus/Plus Quantity Stepper */}
                          <div className="preview-qty-stepper">
                            <button
                              type="button"
                              className="checkout-qty-btn"
                              onClick={() => handleUpdateQty(item.id, item.quantity - 1)}
                              title="Decrease quantity or remove"
                              aria-label="Decrease quantity"
                            >
                              −
                            </button>
                            <span className="checkout-qty-val">{item.quantity}</span>
                            <button
                              type="button"
                              className="checkout-qty-btn"
                              onClick={() => handleUpdateQty(item.id, item.quantity + 1)}
                              disabled={isOutOfStock}
                              title={isOutOfStock ? "Item is out of stock" : "Increase quantity"}
                              aria-label="Increase quantity"
                            >
                              +
                            </button>
                          </div>

                          {/* Dedicated - Remove Button to immediately remove/unselect product */}
                          <button
                            type="button"
                            className="checkout-remove-item-btn"
                            onClick={() => handleRemoveItem(item.id)}
                            title="Remove from buying"
                          >
                            <span className="remove-minus-icon">−</span> Remove
                          </button>
                        </div>
                      </div>

                      <div className="preview-item-pricing">
                        <span className={`preview-item-price ${isOutOfStock ? "excluded" : ""}`}>
                          ₹{item.price * item.quantity}
                        </span>
                        {isOutOfStock ? (
                          <span className="preview-item-excluded-label">Excluded</span>
                        ) : (
                          item.quantity > 1 && (
                            <span className="preview-item-unit-price">₹{item.price} each</span>
                          )
                        )}
                      </div>
                    </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Section 2: Address Manager (Saved addresses for logged-in, inline form for guest) */}
            <section className="checkout-section">
              <div className="checkout-section-header-row" style={{ marginBottom: "18px" }}>
                <h2 className="section-title" style={{ margin: 0, borderBottom: "none", paddingBottom: 0 }}>2. Delivery Address</h2>
                {!user && (
                  <Link to="/login" state={{ from: "/checkout" }} style={{ fontSize: "12px", fontWeight: 600, color: "#111", textDecoration: "underline" }}>
                    Have an account? Sign in
                  </Link>
                )}
              </div>

              {!user ? (
                guestAddressSaved ? (
                  <div className="address-selector-block">
                    <div className="address-card-label selected" style={{ cursor: "default", justifyContent: "space-between", alignItems: "flex-start" }}>
                      <div className="address-card-content">
                        <div className="address-card-header">
                          <span className="recipient-name">{newAddress.recipientName}</span>
                          <span className="default-pill">Saved</span>
                        </div>
                        <p className="address-detail">{newAddress.streetAddress}</p>
                        <p className="address-detail">
                          {newAddress.city}, {newAddress.state} - <strong>{newAddress.postalCode}</strong>
                        </p>
                        <p className="address-phone">
                          Phone: {newAddress.phone} {newAddress.email ? `· ${newAddress.email}` : ""}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setGuestAddressSaved(false)}
                        style={{
                          padding: "6px 12px",
                          fontSize: "12px",
                          fontWeight: 600,
                          border: "1px solid #d4d4d8",
                          borderRadius: "6px",
                          background: "#ffffff",
                          color: "#111111",
                          cursor: "pointer",
                        }}
                      >
                        Edit
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleGuestAddressSave} noValidate className="address-form-grid">
                    <div className="form-row span-2">
                      <input
                        type="text"
                        placeholder="Recipient Full Name *"
                        value={newAddress.recipientName}
                        onChange={(e) => handleAddressFieldChange("recipientName", e.target.value, true)}
                        onBlur={() => handleAddressFieldBlur("recipientName", true)}
                        className={`checkout-input ${fieldErrors.recipientName ? "input-error" : ""}`}
                      />
                      {fieldErrors.recipientName && <span className="field-error-msg">{fieldErrors.recipientName}</span>}
                    </div>
                    <div className="form-row">
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        placeholder="Mobile Number (10 digits) *"
                        value={newAddress.phone}
                        onChange={(e) => handleAddressFieldChange("phone", e.target.value, true)}
                        onBlur={() => handleAddressFieldBlur("phone", true)}
                        className={`checkout-input ${fieldErrors.phone ? "input-error" : ""}`}
                      />
                      {fieldErrors.phone && <span className="field-error-msg">{fieldErrors.phone}</span>}
                    </div>
                    <div className="form-row">
                      <input
                        type="email"
                        placeholder="Email Address (for receipt & tracking) *"
                        value={newAddress.email}
                        onChange={(e) => handleAddressFieldChange("email", e.target.value, true)}
                        onBlur={() => handleAddressFieldBlur("email", true)}
                        className={`checkout-input ${fieldErrors.email ? "input-error" : ""}`}
                      />
                      {fieldErrors.email && <span className="field-error-msg">{fieldErrors.email}</span>}
                    </div>
                    <div className="form-row">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        placeholder="Postal / PIN Code *"
                        value={newAddress.postalCode}
                        onChange={(e) => handleAddressFieldChange("postalCode", e.target.value, true)}
                        onBlur={() => handleAddressFieldBlur("postalCode", true)}
                        className={`checkout-input ${fieldErrors.postalCode ? "input-error" : ""}`}
                      />
                      {fieldErrors.postalCode && <span className="field-error-msg">{fieldErrors.postalCode}</span>}
                    </div>
                    <div className="form-row">
                      <input
                        type="text"
                        placeholder="City *"
                        value={newAddress.city}
                        onChange={(e) => handleAddressFieldChange("city", e.target.value, true)}
                        onBlur={() => handleAddressFieldBlur("city", true)}
                        className={`checkout-input ${fieldErrors.city ? "input-error" : ""}`}
                      />
                      {fieldErrors.city && <span className="field-error-msg">{fieldErrors.city}</span>}
                    </div>
                    <div className="form-row span-2">
                      <input
                        type="text"
                        placeholder="Street Address, Apartment, Suite *"
                        value={newAddress.streetAddress}
                        onChange={(e) => handleAddressFieldChange("streetAddress", e.target.value, true)}
                        onBlur={() => handleAddressFieldBlur("streetAddress", true)}
                        className={`checkout-input ${fieldErrors.streetAddress ? "input-error" : ""}`}
                      />
                      {fieldErrors.streetAddress && <span className="field-error-msg">{fieldErrors.streetAddress}</span>}
                    </div>
                    <div className="form-row span-2">
                      <input
                        type="text"
                        placeholder="State *"
                        value={newAddress.state}
                        onChange={(e) => handleAddressFieldChange("state", e.target.value, true)}
                        onBlur={() => handleAddressFieldBlur("state", true)}
                        className={`checkout-input ${fieldErrors.state ? "input-error" : ""}`}
                      />
                      {fieldErrors.state && <span className="field-error-msg">{fieldErrors.state}</span>}
                    </div>
                    <div className="form-actions span-2">
                      <button type="submit" className="save-address-btn">
                        Save Delivery Address
                      </button>
                    </div>
                  </form>
                )
              ) : !showAddressForm ? (
                <div className="address-selector-block">
                  {addresses.map((addr) => (
                    <label
                      key={addr.id}
                      className={`address-card-label ${selectedAddressId === addr.id ? "selected" : ""}`}
                    >
                      <input
                        type="radio"
                        name="selectedAddress"
                        value={addr.id}
                        checked={selectedAddressId === addr.id}
                        onChange={() => setSelectedAddressId(addr.id)}
                        className="address-radio"
                      />
                      <div className="address-card-content">
                        <div className="address-card-header">
                          <span className="recipient-name">{addr.recipientName}</span>
                          {addr.isDefault && <span className="default-pill">Default</span>}
                        </div>
                        <p className="address-detail">{addr.streetAddress}</p>
                        <p className="address-detail">
                          {addr.city}, {addr.state} - <strong>{addr.postalCode}</strong>
                        </p>
                        <p className="address-phone">Phone: {addr.phone}</p>
                      </div>
                    </label>
                  ))}

                  <button
                    type="button"
                    className="add-address-trigger-btn"
                    onClick={() => setShowAddressForm(true)}
                  >
                    + Add New Shipping Address
                  </button>
                </div>
              ) : (
                <form onSubmit={handleAddressSubmit} noValidate className="address-form-grid">
                  <div className="form-row span-2">
                    <input
                      type="text"
                      placeholder="Recipient Full Name"
                      value={newAddress.recipientName}
                      onChange={(e) => handleAddressFieldChange("recipientName", e.target.value)}
                      onBlur={() => handleAddressFieldBlur("recipientName")}
                      className={`checkout-input ${fieldErrors.recipientName ? "input-error" : ""}`}
                    />
                    {fieldErrors.recipientName && <span className="field-error-msg">{fieldErrors.recipientName}</span>}
                  </div>
                  <div className="form-row">
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      placeholder="Phone Number (10 digits)"
                      value={newAddress.phone}
                      onChange={(e) => handleAddressFieldChange("phone", e.target.value)}
                      onBlur={() => handleAddressFieldBlur("phone")}
                      className={`checkout-input ${fieldErrors.phone ? "input-error" : ""}`}
                    />
                    {fieldErrors.phone && <span className="field-error-msg">{fieldErrors.phone}</span>}
                  </div>
                  <div className="form-row">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="Postal / ZIP Code"
                      value={newAddress.postalCode}
                      onChange={(e) => handleAddressFieldChange("postalCode", e.target.value)}
                      onBlur={() => handleAddressFieldBlur("postalCode")}
                      className={`checkout-input ${fieldErrors.postalCode ? "input-error" : ""}`}
                    />
                    {fieldErrors.postalCode && <span className="field-error-msg">{fieldErrors.postalCode}</span>}
                  </div>
                  <div className="form-row span-2">
                    <input
                      type="text"
                      placeholder="Street Address, Apartment, Suite"
                      value={newAddress.streetAddress}
                      onChange={(e) => handleAddressFieldChange("streetAddress", e.target.value)}
                      onBlur={() => handleAddressFieldBlur("streetAddress")}
                      className={`checkout-input ${fieldErrors.streetAddress ? "input-error" : ""}`}
                    />
                    {fieldErrors.streetAddress && <span className="field-error-msg">{fieldErrors.streetAddress}</span>}
                  </div>
                  <div className="form-row">
                    <input
                      type="text"
                      placeholder="City"
                      value={newAddress.city}
                      onChange={(e) => handleAddressFieldChange("city", e.target.value)}
                      onBlur={() => handleAddressFieldBlur("city")}
                      className={`checkout-input ${fieldErrors.city ? "input-error" : ""}`}
                    />
                    {fieldErrors.city && <span className="field-error-msg">{fieldErrors.city}</span>}
                  </div>
                  <div className="form-row">
                    <input
                      type="text"
                      placeholder="State"
                      value={newAddress.state}
                      onChange={(e) => handleAddressFieldChange("state", e.target.value)}
                      onBlur={() => handleAddressFieldBlur("state")}
                      className={`checkout-input ${fieldErrors.state ? "input-error" : ""}`}
                    />
                    {fieldErrors.state && <span className="field-error-msg">{fieldErrors.state}</span>}
                  </div>
                  <div className="form-row span-2 default-checkbox-row">
                    <label className="checkbox-container">
                      <input
                        type="checkbox"
                        checked={newAddress.isDefault}
                        onChange={(e) => setNewAddress({ ...newAddress, isDefault: e.target.checked })}
                      />
                      <span>Make this my default shipping address</span>
                    </label>
                  </div>
                  <div className="form-actions span-2">
                    <button type="submit" className="save-address-btn">
                      Save Address
                    </button>
                    {addresses.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowAddressForm(false)}
                        className="cancel-address-btn"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>
              )}
            </section>

            {/* Section 3: Payment Method */}
            <section className="checkout-section">
              <h2 className="section-title">3. Payment Method</h2>
              <div className="payment-options-grid" style={{ display: "grid", gridTemplateColumns: "1fr", gap: "12px" }}>
                <div className="payment-option-card selected" style={{ cursor: "default", border: "1.5px solid #111" }}>
                  <div className="payment-radio" style={{ width: "18px", height: "18px", borderRadius: "50%", border: "5px solid #111", background: "#fff", display: "inline-block", flexShrink: 0, marginTop: "2px" }} />
                  <div className="payment-option-info">
                    <span className="payment-name" style={{ fontWeight: 600, fontSize: "15px" }}>Instant Online Payment (UPI, Cards, NetBanking, Wallets)</span>
                    <span className="payment-desc" style={{ marginTop: "4px", color: "#555", fontSize: "13px", lineHeight: "1.5" }}>
                      Pay securely via Razorpay. Supports Google Pay, PhonePe, Paytm, BHIM, all major Debit & Credit Cards, NetBanking, and Wallets.
                    </span>
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* Right Column: Checkout Summary (30%) */}
          <div className="checkout-summary-sidebar">
            <div className="checkout-summary-card">
              <h3 className="summary-card-title">Order Summary</h3>

              {/* Coupon Section */}
              <div className="coupon-card-section">
                {!appliedCoupon ? (
                  <div className="coupon-input-group">
                    <input
                      type="text"
                      placeholder="Enter Promo / Partner Code"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                      className="coupon-field"
                      disabled={couponLoading}
                    />
                    <button
                      type="button"
                      onClick={handleApplyCoupon}
                      className="coupon-apply-btn"
                      disabled={couponLoading}
                    >
                      {couponLoading ? "..." : "Apply"}
                    </button>
                  </div>
                ) : (
                  <div className="applied-coupon-pill">
                    <div className="coupon-pill-text">
                      <span className="coupon-icon">✓</span>
                      <span>Coupon <strong>{appliedCoupon.code}</strong> applied</span>
                    </div>
                    <button type="button" onClick={handleRemoveCoupon} className="coupon-remove-btn">
                      ✕
                    </button>
                  </div>
                )}
                {couponError && <p className="coupon-error-txt">{couponError}</p>}
              </div>

              <div className="summary-breakdowns">
                <div className="summary-line">
                  <span>Subtotal</span>
                  <span>₹{summary.subtotal}</span>
                </div>
                {summary.discount > 0 && (
                  <div className="summary-line discount">
                    <span>Discount</span>
                    <span>-₹{summary.discount}</span>
                  </div>
                )}
                <div className="summary-line">
                  <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span>Delivery Charges</span>
                    <span style={{ fontSize: "11px", color: "#71717a", fontWeight: "400" }}>4 - 6 business days</span>
                  </div>
                  <span>₹{summary.shippingCharge ?? 0}</span>
                </div>
                {summary.tax > 0 && (
                  <div className="summary-line">
                    <span>Estimated Tax</span>
                    <span>₹{summary.tax}</span>
                  </div>
                )}
                <div className="summary-line total">
                  <span>Total</span>
                  <span>₹{summary.finalAmount}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={handlePlaceOrder}
                disabled={loadingOrder || loadingSummary || (Boolean(user) && showAddressForm) || (summary.items?.length ?? 0) === 0}
                className="place-order-cta"
              >
                {loadingOrder
                  ? "Processing..."
                  : cartItems.length === 0
                  ? "Cart is Empty"
                  : (summary.items?.length ?? 0) === 0 && !loadingSummary
                  ? "No In-Stock Items"
                  : `Place Order (₹${summary.finalAmount})`}
              </button>
              
              <Link to="/cart" className="back-to-cart-link">
                ← Modify Shopping Cart
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Test Payment Gateway Simulator Modal */}
      {showSimulator && simulatorDetails && (
        <div className="simulator-overlay">
          <div className="simulator-modal">
            <div className="simulator-header">
              <span className="simulator-logo">𝓞SMAKÌ Payment Gate</span>
              <span className="simulator-badge">Test Mode</span>
            </div>
            
            <div className="simulator-content">
              <h3>Simulated Payment Processing</h3>
              <p className="simulator-info">
                You are checking out in <strong>Test Sandbox Mode</strong> because no production API keys were detected in the backend `.env`.
              </p>
              
              <div className="simulator-transaction-card">
                <div className="sim-row">
                  <span>Order Reference:</span>
                  <strong>#{simulatorDetails.appOrderId.substring(0, 8)}</strong>
                </div>
                <div className="sim-row">
                  <span>Mock Gateway Order:</span>
                  <span>{simulatorDetails.gatewayOrderId}</span>
                </div>
                <div className="sim-row">
                  <span>Total Charge:</span>
                  <strong className="sim-amount">₹{simulatorDetails.amount}</strong>
                </div>
              </div>

              <div className="simulator-select-payment">
                <p>Select Simulated Transaction Resolution:</p>
                <div className="simulator-actions-column">
                  <button
                    type="button"
                    onClick={() => handleSimulatePayment(true)}
                    className="simulator-btn success"
                  >
                    Simulate Successful Transaction (Confirm Order)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSimulatePayment(false)}
                    className="simulator-btn failure"
                  >
                    Simulate Payment Declined / Cancelled (Pending Status)
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
