/**Api Success Reponse **
 * {
        "success": true,
        "message": "Login successful",
        "data": {
            "id": 1,
            "email": "student@hcmute.edu.vn"
        }
    }
*/
export interface ApiSuccessResponse<T> {
  success: true;
  message: string;
  data: T;
}

/**
 * Standard API error response from Spring Boot (GlobalExceptionHandler / Lock responses)
 */
export interface ApiErrorResponse {
  status?: number;
  error?: string | ApiError;
  code?: string;
  message: string;
  timestamp?: string;
  lockRemainingSeconds?: number;
  success?: false;
  data?: null;
}

export interface ApiError {
  code: string;
  details?: unknown;
}

export type ApiResponse<T> =
  | ApiSuccessResponse<T>
  | ApiErrorResponse;