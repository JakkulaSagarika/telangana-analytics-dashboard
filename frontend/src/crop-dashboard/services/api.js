import axios from "axios";

const api = axios.create({
  baseURL: "/api/crop-dashboard/",
  timeout: 10000,
});

export default api;
