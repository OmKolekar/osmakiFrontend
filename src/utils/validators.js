const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INDIAN_PIN_REGEX = /^[1-9][0-9]{5}$/;
const OTP_REGEX = /^\d{6}$/;
const LETTERS_ONLY_REGEX = /^[A-Za-z][A-Za-z\s.'-]*$/;
const HAS_LETTER_REGEX = /[A-Za-z]/;

export function isValidEmail(email) {
  return EMAIL_REGEX.test(String(email || "").trim());
}

export function normalizeIndianPhone(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return digits.slice(1);
  }
  return digits;
}

export function isValidIndianPhone(phone) {
  const normalized = normalizeIndianPhone(phone);
  return /^[6-9]\d{9}$/.test(normalized);
}

export function isValidPinCode(pin) {
  return INDIAN_PIN_REGEX.test(String(pin || "").trim());
}

export function isValidOtp(otp) {
  return OTP_REGEX.test(String(otp || "").trim());
}

export function validateAddressField(field, value, { requireEmail = false } = {}) {
  const trimmed = String(value || "").trim();

  switch (field) {
    case "recipientName":
      if (trimmed.length < 2 || !LETTERS_ONLY_REGEX.test(trimmed)) {
        return "Enter a valid full name (letters only, min 2 characters).";
      }
      return "";
    case "phone": {
      const normalized = normalizeIndianPhone(trimmed);
      if (!/^[6-9]\d{9}$/.test(normalized)) {
        return "Enter a valid 10-digit Indian mobile number (starts with 6–9).";
      }
      return "";
    }
    case "email":
      if (!requireEmail && !trimmed) return "";
      if (!isValidEmail(trimmed)) {
        return "Enter a valid email address (e.g. name@example.com).";
      }
      return "";
    case "postalCode":
      if (!isValidPinCode(trimmed)) {
        return "Enter a valid 6-digit Indian PIN code.";
      }
      return "";
    case "city":
      if (trimmed.length < 2 || !LETTERS_ONLY_REGEX.test(trimmed)) {
        return "Enter a valid city name (letters only).";
      }
      return "";
    case "state":
      if (trimmed.length < 2 || !LETTERS_ONLY_REGEX.test(trimmed)) {
        return "Enter a valid state name (letters only).";
      }
      return "";
    case "streetAddress":
      if (trimmed.length < 5 || !HAS_LETTER_REGEX.test(trimmed)) {
        return "Enter a valid street address (min 5 characters with street/house details).";
      }
      return "";
    default:
      return "";
  }
}

export function validateAddressMap(addr, { requireEmail = false } = {}) {
  const fields = ["recipientName", "phone", "postalCode", "streetAddress", "city", "state"];
  if (requireEmail) fields.push("email");

  const errors = {};
  for (const field of fields) {
    const msg = validateAddressField(field, addr?.[field], { requireEmail });
    if (msg) errors[field] = msg;
  }

  const firstError = Object.values(errors)[0] || null;
  if (firstError) {
    return { error: firstError, errors, cleaned: null };
  }

  return {
    error: null,
    errors: {},
    cleaned: {
      recipientName: String(addr.recipientName).trim(),
      phone: normalizeIndianPhone(addr.phone),
      ...(requireEmail ? { email: String(addr.email).trim().toLowerCase() } : {}),
      streetAddress: String(addr.streetAddress).trim(),
      city: String(addr.city).trim(),
      state: String(addr.state).trim(),
      postalCode: String(addr.postalCode).trim(),
      country: addr?.country || "India",
      isDefault: Boolean(addr?.isDefault),
    },
  };
}

export function validateAddress(addr, options) {
  return validateAddressMap(addr, options);
}
