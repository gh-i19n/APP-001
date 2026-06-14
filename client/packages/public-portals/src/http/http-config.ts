import axios from "axios";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";

const http = axios.create({
  baseURL: BASE_URL,
  timeoutErrorMessage: "Waiting for too long...Aborted!",
  headers: { "Content-Type": "application/json" },
});

export default http;
