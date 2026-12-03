import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_LABOUR_WELFARE_API_BASE_URL || "/api/labour-welfare/",
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 10000,
  withCredentials: true,
  xsrfCookieName: "csrftoken",
  xsrfHeaderName: "X-CSRFToken",
  withXSRFToken: true,
});

export default api;
