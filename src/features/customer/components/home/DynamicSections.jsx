import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { usePageSections } from "../../hooks/usePageSections";
import Hero from "./Hero";
import HeroSlider from "../shared/HeroSlider";
import { isValidEmail } from "../../../../utils/validators";
import "../../styles/dynamicSections.css";

export default function DynamicSections() {
  const { sections, loading } = usePageSections("home");
  const [subscribedEmail, setSubscribedEmail] = useState("");
  const [subscribedMessage, setSubscribedMessage] = useState("");
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const navigate = useNavigate();

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const handleSubscribe = (e) => {
    e.preventDefault();
    const cleanEmail = subscribedEmail.trim();
    if (!isValidEmail(cleanEmail)) {
      setSubscribedMessage("Please enter a valid email address.");
      return;
    }
    setSubscribedMessage("Thank you for subscribing! Keep an eye on your inbox.");
    setSubscribedEmail("");
  };

  const getTargetLink = (section) => {
    if (section.targetType === "product" && section.targetId) {
      return `/product/${section.targetId}`;
    }
    if (section.targetType === "category" && section.targetId) {
      // Map basic categories if they exist, or just use custom URL
      return section.targetUrl || "/";
    }
    if (section.targetUrl) {
      return section.targetUrl;
    }
    return "/";
  };

  const handleNavigation = (section) => {
    const link = getTargetLink(section);
    if (link.startsWith("http")) {
      window.open(link, "_blank", "noopener,noreferrer");
    } else {
      navigate(link);
    }
  };

  if (loading) {
    return (
      <div className="sections-loader">
        <div className="loader-spinner"></div>
      </div>
    );
  }

  const heroSections = sections.filter((s) => s.sectionType === "hero");
  const otherSections = sections.filter((s) => s.sectionType !== "hero");

  return (
    <div className="dynamic-sections-container">
      <HeroSlider sections={heroSections} fallback={<Hero />} />

      {otherSections.map((section) => {
        const isDarkText = section.textColor === "dark";
        const textAlignClass = `text-${section.textAlign || "center"}`;
        const targetLink = getTargetLink(section);

        switch (section.sectionType) {
          case "banner":
            return (
              <section key={section.id} className="dynamic-banner-section">
                <div 
                  className="banner-card" 
                  onClick={() => handleNavigation(section)}
                  style={{ cursor: section.buttonText ? "default" : "pointer" }}
                >
                  <picture className="banner-picture">
                    {section.mobileImage && (
                      <source media="(max-width: 768px)" srcSet={section.mobileImage} />
                    )}
                    <img
                      src={section.desktopImage}
                      alt={section.imageAltText || section.title || "Promotion banner"}
                      className="banner-bg-img"
                    />
                  </picture>
                  <div className={`banner-content ${textAlignClass} ${isDarkText ? "text-dark" : "text-light"}`}>
                    {section.title && <h2 className="banner-title">{section.title}</h2>}
                    {section.subtitle && <p className="banner-subtitle">{section.subtitle}</p>}
                    {section.buttonText && (
                      <button onClick={(e) => { e.stopPropagation(); handleNavigation(section); }} className="banner-action-btn">
                        {section.buttonText}
                      </button>
                    )}
                  </div>
                </div>
              </section>
            );

          case "newsletter":
            const newsletterBg = (isMobile && section.mobileImage) ? section.mobileImage : section.desktopImage;
            return (
              <section 
                key={section.id} 
                className="dynamic-newsletter-section"
                style={
                  newsletterBg 
                    ? { backgroundImage: `url(${newsletterBg})` } 
                    : undefined
                }
              >
                <div className="newsletter-overlay-container">
                  <div className="newsletter-card-glass">
                    {section.title && <h2 className="newsletter-title">{section.title}</h2>}
                    {section.subtitle && <p className="newsletter-subtitle">{section.subtitle}</p>}
                    
                    <form onSubmit={handleSubscribe} className="newsletter-form-row">
                      <input
                        type="email"
                        placeholder="Enter your email address"
                        value={subscribedEmail}
                        onChange={(e) => setSubscribedEmail(e.target.value)}
                        required
                        className="newsletter-input-field"
                      />
                      <button type="submit" className="newsletter-submit-btn">
                        {section.buttonText || "Subscribe"}
                      </button>
                    </form>
                    {subscribedMessage && (
                      <p className="newsletter-success-msg">{subscribedMessage}</p>
                    )}
                  </div>
                </div>
              </section>
            );

          default:
            return null;
        }
      })}
    </div>
  );
}
