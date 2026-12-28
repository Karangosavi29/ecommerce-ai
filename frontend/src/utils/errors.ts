import type { AxiosError } from "axios";
import type { ApiErrorResponse } from "@/types";

// The server's message when there is one, otherwise the given fallback.
export const errorMessage = (err: unknown, fallback: string) =>
  (err as AxiosError<ApiErrorResponse>).response?.data?.message || fallback;