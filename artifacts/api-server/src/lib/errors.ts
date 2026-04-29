export class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, message: string, code?: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code ?? `HTTP_${status}`;
    this.details = details;
  }
}

export class BadRequest extends HttpError {
  constructor(message: string, details?: unknown) {
    super(400, message, "BAD_REQUEST", details);
  }
}

export class Unauthorized extends HttpError {
  constructor(message = "Authentication required") {
    super(401, message, "UNAUTHORIZED");
  }
}

export class Forbidden extends HttpError {
  constructor(message = "Forbidden") {
    super(403, message, "FORBIDDEN");
  }
}

export class NotFound extends HttpError {
  constructor(message = "Not found") {
    super(404, message, "NOT_FOUND");
  }
}

export class Conflict extends HttpError {
  constructor(message: string) {
    super(409, message, "CONFLICT");
  }
}

export function isUniqueViolation(err: unknown, constraintName: string): boolean {
  const visited = new Set<unknown>();
  let current: unknown = err;
  while (current && typeof current === "object" && !visited.has(current)) {
    visited.add(current);
    const e = current as { code?: unknown; constraint?: unknown; message?: unknown; cause?: unknown };
    if (e.code === "23505") {
      if (typeof e.constraint === "string" && e.constraint === constraintName) return true;
      if (typeof e.message === "string" && e.message.includes(constraintName)) return true;
    }
    if (typeof e.message === "string" && e.message.includes(constraintName)) return true;
    current = e.cause;
  }
  return false;
}
