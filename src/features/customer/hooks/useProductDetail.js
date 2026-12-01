import { useState, useEffect } from "react";
import { productService } from "../services/productService";
import { getCachedProductSummary } from "./useProducts";

const _detailMemoryCache = new Map();
const _pendingDetailFetches = new Map();
const DETAIL_CACHE_PREFIX = "osmaki_product_detail_";

function getCachedDetail(id) {
  if (!id) return null;
  const key = String(id);
  if (_detailMemoryCache.has(key)) {
    return _detailMemoryCache.get(key);
  }
  try {
    const raw = sessionStorage.getItem(`${DETAIL_CACHE_PREFIX}${key}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.id) {
        _detailMemoryCache.set(key, parsed);
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  return getCachedProductSummary(id);
}

function setCachedDetail(id, data) {
  if (!id || !data) return;
  const key = String(id);
  _detailMemoryCache.set(key, data);
  try {
    sessionStorage.setItem(`${DETAIL_CACHE_PREFIX}${key}`, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export function useProductDetail(id) {
  const initial = getCachedDetail(id);
  const [product, setProduct] = useState(initial);
  const [loading, setLoading] = useState(!initial);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    let isMounted = true;

    const existing = getCachedDetail(id);
    if (existing) {
      setProduct(existing);
      setLoading(false);
    } else {
      setProduct(null);
      setLoading(true);
    }
    setError("");

    async function revalidate() {
      try {
        const key = String(id);
        let promise = _pendingDetailFetches.get(key);
        if (!promise) {
          promise = productService.getProductById(id).finally(() => {
            _pendingDetailFetches.delete(key);
          });
          _pendingDetailFetches.set(key, promise);
        }

        const data = await promise;
        if (!isMounted) return;
        if (data) {
          setCachedDetail(id, data);
          setProduct(data);
          setError("");
        } else if (!existing) {
          setError("Product not found");
        }
      } catch (err) {
        console.error("Error fetching product detail in hook:", err);
        if (isMounted && !existing) setError("Product not found");
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    revalidate();
    return () => {
      isMounted = false;
    };
  }, [id]);

  return { product, loading, error };
}
