/**
 * Inserts Cloudinary auto-format, auto-quality, and width transformations
 * into `/upload/` URLs while leaving non-Cloudinary URLs untouched.
 */
export function optimizeImageUrl(url, width = 600) {
  if (!url || typeof url !== "string") return url || "";
  if (!url.includes("res.cloudinary.com") || !url.includes("/upload/")) {
    return url;
  }
  const [prefix, rest] = url.split("/upload/");
  if (!rest) return url;
  // Avoid duplicating transforms if already present
  if (/^(f_auto|q_auto|w_\d+)/.test(rest)) {
    return url;
  }
  return `${prefix}/upload/f_auto,q_auto,w_${width}/${rest}`;
}
