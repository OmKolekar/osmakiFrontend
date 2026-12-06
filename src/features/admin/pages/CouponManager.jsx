import { useState, useEffect, useMemo } from "react";
import { couponAdminApi } from "../api/couponAdminApi";
import "../styles/couponManager.css";

const defaultExpiryDate = () => {
  const d = new Date();
  d.setFullYear(d.getFullYear() + 1);
  return d.toISOString().split("T")[0];
};

const emptyForm = () => ({
  partnerName: "",
  partnerPhone: "",
  code: "",
  discountType: "percentage",
  discountValue: "10",
  minOrderValue: "0",
  maxDiscountAmount: "",
  expiryDate: defaultExpiryDate(),
  notes: "",
  isActive: true,
});

function buildSuggestedCode(name, value) {
  const prefix = (name || "OSMAKI")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 6) || "OSMAKI";
  const valTag = Math.max(1, Math.round(parseFloat(value) || 10));
  return `${prefix}${valTag}`;
}

export default function CouponManager() {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [codeManuallyEdited, setCodeManuallyEdited] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    fetchCoupons();
  }, []);

  const fetchCoupons = async () => {
    setLoading(true);
    try {
      const data = await couponAdminApi.getCoupons();
      setCoupons(Array.isArray(data) ? data : []);
      setError("");
    } catch (err) {
      setError(err.message || "Failed to load discount codes");
    } finally {
      setLoading(false);
    }
  };

  const handleFieldChange = (field, value) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      if (!editingId && !codeManuallyEdited && (field === "partnerName" || field === "discountValue")) {
        next.code = buildSuggestedCode(
          field === "partnerName" ? value : prev.partnerName,
          field === "discountValue" ? value : prev.discountValue
        );
      }
      return next;
    });
  };

  const handleRegenerateCode = () => {
    const suffix = Math.floor(10 + Math.random() * 90);
    const base = buildSuggestedCode(form.partnerName, form.discountValue);
    setCodeManuallyEdited(true);
    setForm((prev) => ({ ...prev, code: `${base}${suffix}` }));
  };

  const resetForm = () => {
    setEditingId(null);
    setCodeManuallyEdited(false);
    setForm(emptyForm());
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setFeedback("");

    if (!form.partnerName.trim() || !form.partnerPhone.trim()) {
      setError("Partner name and mobile number are required.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        ...form,
        code: form.code.trim().toUpperCase() || undefined,
        maxDiscountAmount: form.discountType === "percentage" && form.maxDiscountAmount !== ""
          ? form.maxDiscountAmount
          : null,
      };

      if (editingId) {
        await couponAdminApi.updateCoupon(editingId, payload);
        setFeedback("Partner discount code updated.");
      } else {
        const created = await couponAdminApi.createCoupon(payload);
        setFeedback(`Created discount code "${created.code}" for ${form.partnerName}.`);
      }

      resetForm();
      await fetchCoupons();
    } catch (err) {
      setError(err.message || "Failed to save discount code");
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (c) => {
    setError("");
    setFeedback("");
    setEditingId(c.id);
    setCodeManuallyEdited(true);
    setForm({
      partnerName: c.partnerName || "",
      partnerPhone: c.partnerPhone || "",
      code: c.code || "",
      discountType: c.discountType || "percentage",
      discountValue: String(c.discountValue ?? "10"),
      minOrderValue: String(c.minOrderValue ?? "0"),
      maxDiscountAmount: c.maxDiscountAmount != null ? String(c.maxDiscountAmount) : "",
      expiryDate: c.expiryDate ? new Date(c.expiryDate).toISOString().split("T")[0] : defaultExpiryDate(),
      notes: c.notes || "",
      isActive: Boolean(c.isActive),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleToggleActive = async (c) => {
    try {
      setError("");
      await couponAdminApi.updateCoupon(c.id, { isActive: !c.isActive });
      await fetchCoupons();
    } catch (err) {
      setError(err.message || "Failed to update status");
    }
  };

  const handleDelete = async (c) => {
    if (!window.confirm(`Delete or deactivate discount code "${c.code}"?`)) return;
    try {
      setError("");
      const res = await couponAdminApi.deleteCoupon(c.id);
      setFeedback(res.message || "Updated");
      await fetchCoupons();
    } catch (err) {
      setError(err.message || "Failed to delete discount code");
    }
  };

  const handleCopyCode = async (id, code) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // clipboard fallback ignored
    }
  };

  const filteredCoupons = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return coupons;
    return coupons.filter(
      (c) =>
        (c.code || "").toLowerCase().includes(q) ||
        (c.partnerName || "").toLowerCase().includes(q) ||
        (c.partnerPhone || "").toLowerCase().includes(q)
    );
  }, [coupons, search]);

  const stats = useMemo(() => {
    const active = coupons.filter((c) => c.isActive && new Date(c.expiryDate) > new Date()).length;
    const totalOrders = coupons.reduce((sum, c) => sum + (c.ordersCount || 0), 0);
    const totalRevenue = coupons.reduce((sum, c) => sum + (c.totalRevenue || 0), 0);
    return { total: coupons.length, active, totalOrders, totalRevenue };
  }, [coupons]);

  return (
    <div className="coupon-manager">
      <div className="admin-header">
        <h1 className="admin-header-title">Discount Codes & Partners</h1>
      </div>

      <div className="coupon-kpi-grid">
        <div className="coupon-kpi-card">
          <div className="coupon-kpi-label">Total Codes</div>
          <div className="coupon-kpi-value">{stats.total}</div>
        </div>
        <div className="coupon-kpi-card">
          <div className="coupon-kpi-label">Active Codes</div>
          <div className="coupon-kpi-value">{stats.active}</div>
        </div>
        <div className="coupon-kpi-card">
          <div className="coupon-kpi-label">Partner Orders</div>
          <div className="coupon-kpi-value">{stats.totalOrders}</div>
        </div>
        <div className="coupon-kpi-card">
          <div className="coupon-kpi-label">Revenue Driven</div>
          <div className="coupon-kpi-value">₹{stats.totalRevenue.toLocaleString("en-IN")}</div>
        </div>
      </div>

      {error && <div className="coupon-feedback error">{error}</div>}
      {feedback && <div className="coupon-feedback success">{feedback}</div>}

      <form className="coupon-form-card" onSubmit={handleSubmit}>
        <h2 className="coupon-form-title">
          {editingId ? "Edit Partner Discount Code" : "Add Promotional Partner & Discount Code"}
        </h2>

        <div className="coupon-form-grid">
          <div className="coupon-field-group">
            <label>Partner Name *</label>
            <input
              type="text"
              className="coupon-input"
              placeholder="e.g. Rahul Sharma"
              value={form.partnerName}
              onChange={(e) => handleFieldChange("partnerName", e.target.value)}
              required
            />
          </div>

          <div className="coupon-field-group">
            <label>Mobile Number *</label>
            <input
              type="tel"
              className="coupon-input"
              placeholder="e.g. 9876543210"
              value={form.partnerPhone}
              onChange={(e) => handleFieldChange("partnerPhone", e.target.value)}
              required
            />
          </div>

          <div className="coupon-field-group">
            <label>Discount Code *</label>
            <div className="coupon-code-input-row">
              <input
                type="text"
                className="coupon-input"
                placeholder="RAHUL10"
                value={form.code}
                onChange={(e) => {
                  setCodeManuallyEdited(true);
                  handleFieldChange("code", e.target.value.toUpperCase());
                }}
              />
              <button type="button" className="coupon-gen-btn" onClick={handleRegenerateCode}>
                Generate
              </button>
            </div>
          </div>

          <div className="coupon-field-group">
            <label>Discount Type</label>
            <select
              className="coupon-select"
              value={form.discountType}
              onChange={(e) => handleFieldChange("discountType", e.target.value)}
            >
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed Amount (₹)</option>
            </select>
          </div>

          <div className="coupon-field-group">
            <label>{form.discountType === "percentage" ? "Discount (%)" : "Discount (₹)"}</label>
            <input
              type="number"
              min="1"
              max={form.discountType === "percentage" ? "100" : undefined}
              step="0.01"
              className="coupon-input"
              value={form.discountValue}
              onChange={(e) => handleFieldChange("discountValue", e.target.value)}
              required
            />
          </div>

          <div className="coupon-field-group">
            <label>Min Order Value (₹)</label>
            <input
              type="number"
              min="0"
              step="1"
              className="coupon-input"
              value={form.minOrderValue}
              onChange={(e) => handleFieldChange("minOrderValue", e.target.value)}
            />
          </div>

          {form.discountType === "percentage" && (
            <div className="coupon-field-group">
              <label>Max Discount Cap (₹, optional)</label>
              <input
                type="number"
                min="0"
                step="1"
                className="coupon-input"
                placeholder="No limit"
                value={form.maxDiscountAmount}
                onChange={(e) => handleFieldChange("maxDiscountAmount", e.target.value)}
              />
            </div>
          )}

          <div className="coupon-field-group">
            <label>Expiry Date</label>
            <input
              type="date"
              className="coupon-input"
              value={form.expiryDate}
              onChange={(e) => handleFieldChange("expiryDate", e.target.value)}
              required
            />
          </div>

          <div className="coupon-field-group">
            <label>Campaign / Video Note (optional)</label>
            <input
              type="text"
              className="coupon-input"
              placeholder="e.g. YouTube Reel Dec"
              value={form.notes}
              onChange={(e) => handleFieldChange("notes", e.target.value)}
            />
          </div>
        </div>

        <div className="coupon-form-actions">
          <button type="submit" className="coupon-submit-btn" disabled={submitting}>
            {submitting ? "Saving..." : editingId ? "Save Changes" : "Create Discount Code"}
          </button>
          {editingId && (
            <button type="button" className="coupon-cancel-btn" onClick={resetForm}>
              Cancel Edit
            </button>
          )}
        </div>
      </form>

      <div className="coupon-table-card">
        <div className="coupon-table-toolbar">
          <h2 className="coupon-form-title" style={{ margin: 0 }}>
            Active & Past Partner Codes
          </h2>
          <input
            type="text"
            className="coupon-search-input"
            placeholder="Search by partner name, phone, or code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {loading ? (
          <div style={{ padding: "32px", textAlign: "center" }}>Loading discount codes...</div>
        ) : filteredCoupons.length === 0 ? (
          <div style={{ padding: "32px", textAlign: "center", color: "#71717a" }}>
            No discount codes found.
          </div>
        ) : (
          <table className="coupon-table">
            <thead>
              <tr>
                <th>Partner</th>
                <th>Code</th>
                <th>Discount</th>
                <th>Min Order</th>
                <th>Orders</th>
                <th>Revenue</th>
                <th>Expires</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredCoupons.map((c) => (
                <tr key={c.id}>
                  <td>
                    <div style={{ fontWeight: 600, color: "#111" }}>{c.partnerName || "Storewide"}</div>
                    {c.partnerPhone && (
                      <div style={{ fontSize: "12px", color: "#71717a" }}>{c.partnerPhone}</div>
                    )}
                    {c.notes && (
                      <div style={{ fontSize: "11px", color: "#a1a1aa" }}>{c.notes}</div>
                    )}
                  </td>
                  <td>
                    <span className="coupon-code-pill">
                      <span>{c.code}</span>
                      <button
                        type="button"
                        className="coupon-copy-btn"
                        onClick={() => handleCopyCode(c.id, c.code)}
                      >
                        {copiedId === c.id ? "Copied" : "Copy"}
                      </button>
                    </span>
                  </td>
                  <td>
                    {c.discountType === "percentage"
                      ? `${parseFloat(c.discountValue)}% OFF`
                      : `₹${parseFloat(c.discountValue)} OFF`}
                    {c.maxDiscountAmount && (
                      <div style={{ fontSize: "11px", color: "#71717a" }}>
                        Max ₹{parseFloat(c.maxDiscountAmount)}
                      </div>
                    )}
                  </td>
                  <td>₹{parseFloat(c.minOrderValue || 0)}</td>
                  <td>{c.ordersCount || 0}</td>
                  <td>₹{(c.totalRevenue || 0).toLocaleString("en-IN")}</td>
                  <td>{c.expiryDate ? new Date(c.expiryDate).toLocaleDateString("en-IN") : "-"}</td>
                  <td>
                    <button
                      type="button"
                      className={`coupon-status-btn ${c.isActive ? "active" : "paused"}`}
                      onClick={() => handleToggleActive(c)}
                    >
                      {c.isActive ? "Active" : "Paused"}
                    </button>
                  </td>
                  <td>
                    <div className="coupon-row-actions">
                      <button type="button" className="coupon-action-btn" onClick={() => handleEdit(c)}>
                        Edit
                      </button>
                      <button
                        type="button"
                        className="coupon-action-btn danger"
                        onClick={() => handleDelete(c)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
