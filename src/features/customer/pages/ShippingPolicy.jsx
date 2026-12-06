import React from "react";
import Navbar from "../components/layout/Navbar";
import Footer from "../components/layout/Footer";
import "../styles/staticPages.css";

export default function ShippingPolicy() {
  return (
    <div className="static-page-wrapper">
      <Navbar />

      <header className="static-page-header">
        <span className="static-page-subtitle"></span>
        <h1>Shipping Policy</h1>
      </header>

      <main className="static-page-content">
        <p style={{ fontStyle: "italic", color: "#666", marginBottom: "30px", fontFamily: "Inter, sans-serif" }}>
          Last Updated: December 6, 2026
        </p>

        <section className="static-page-section">
          <h2>Our Carbon-Neutral Shipping</h2>
          <p>
            At OSMAKI, our commitment to quality extends to how we deliver your orders across India. We partner with trusted courier networks to ensure reliable, timely delivery of every garment leaving our studio.
          </p>
        </section>

        <section className="static-page-section">
          <h2>Order Processing Times</h2>
          <p>
            All orders are processed and dispatched within <strong>1 to 2 business days</strong>. Orders placed before 1:00 PM IST (Monday through Saturday) begin processing the same business day. Orders placed on Sundays or public holidays will begin processing on the next business day.
          </p>
        </section>

        <section className="static-page-section">
          <h2>Shipping Rates & Delivery Estimates</h2>
          <p>
            We offer simple, transparent nationwide delivery across India:
          </p>
          <ul>
            <li><strong>Standard Delivery:</strong> <strong>4–6 business days</strong> nationwide for a flat fee of <strong>₹50</strong>.</li>
            <li><strong>Serviceable Areas:</strong> Pan-India coverage via our courier partners (including Shiprocket).</li>
          </ul>
        </section>

        <section className="static-page-section">
          <h2>Tracking Your Order</h2>
          <p>
            As soon as your package is picked up by our courier, you can track its live status directly from your <strong>My Orders</strong> page using your registered email or mobile number. Please allow up to 24 hours for tracking scans to update after dispatch.
          </p>
        </section>

        <section className="static-page-section">
          <h2>Returns & Support</h2>
          <p>
            Returns are accepted only within <strong>5 days</strong> of purchase; after 5 days, no returns can be accepted. For any shipping or return inquiries, please reach out to us at <strong>osmakiofficial@gmail.com</strong> with your order ID.
          </p>
        </section>

        <section className="static-page-section">
          <h2>Eco-Packaging Commitment</h2>
          <p>
            Your clothing items arrive in recyclable packaging designed to keep your garments protected during transit.
          </p>
        </section>
      </main>

      <Footer />
    </div>
  );
}
