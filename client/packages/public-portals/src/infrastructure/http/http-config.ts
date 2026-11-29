import { requiredPublicEnv } from "@eventorch/config/public-environment";
import axios from "axios";

const BASE_URL = requiredPublicEnv(
  "NEXT_PUBLIC_API_URL",
  process.env.NEXT_PUBLIC_API_URL,
);

const http = axios.create({
  baseURL: BASE_URL,
  timeoutErrorMessage: "Waiting for too long...Aborted!",
  headers: { "Content-Type": "application/json" },
});

export default http;
