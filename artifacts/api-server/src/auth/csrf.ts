import type { RequestHandler } from "express";
import { buildAllowedOrigins } from "../lib/env";
import { Forbidden } from "../lib/errors";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Same-origin enforcement for state-changing requests.
 *
 * Cookie-auth APIs are vulnerable to CSRF when the session cookie is sent on
 * cross-site requests. Even with SameSite=Lax (which blocks top-level
 * cross-site POSTs) we add a defense-in-depth check: every mutating request
 * must originate from an allow-listed Origin (or matching Referer).
 *
 * Same-origin browser requests always include the Origin header. Server-to-server
 * (no Origin/Referer) requests are allowed — they cannot be CSRF'd because they
 * are not initiated by a browser carrying the user's session cookie.
 */
export function buildOriginGuard(): RequestHandler {
  const allowed = new Set(buildAllowedOrigins());
  return (req, _res, next) => {
    if (SAFE_METHODS.has(req.method)) return next();
    const origin = (req.headers.origin as string | undefined)?.replace(
      /\/+$/,
      "",
    );
    if (origin) {
      if (allowed.has(origin)) return next();
      return next(new Forbidden("Cross-site request blocked"));
    }
    const referer = (req.headers.referer as string | undefined) ?? "";
    if (referer) {
      try {
        const refOrigin = new URL(referer).origin.replace(/\/+$/, "");
        if (allowed.has(refOrigin)) return next();
        return next(new Forbidden("Cross-site request blocked"));
      } catch {
        return next(new Forbidden("Cross-site request blocked"));
      }
    }
    // Neither Origin nor Referer present: not a browser request — allow.
    return next();
  };
}
