export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
    readonly headers?: Record<string, string>,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const unauthorized = () => new ApiError(401, "unauthorized", "Please sign in to continue.");
export const forbidden = (message = "You don't have permission to do that.") => new ApiError(403, "forbidden", message);
export const notFound = (what = "That") => new ApiError(404, "not_found", `${what} could not be found.`);
