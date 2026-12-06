import { apiClient } from "../../../api/apiClient";

export const couponAdminApi = {
  getCoupons: () => apiClient.get("/api/coupons"),
  createCoupon: (data) => apiClient.post("/api/coupons", data),
  updateCoupon: (id, data) => apiClient.put(`/api/coupons/${id}`, data),
  deleteCoupon: (id) => apiClient.delete(`/api/coupons/${id}`),
};
