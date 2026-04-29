import express, {
  type Express,
  type Request,
  type Response,
  type NextFunction,
} from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";
import { buildSessionMiddleware } from "./auth/session";
import { buildOriginGuard } from "./auth/csrf";
import { buildAllowedOrigins, env } from "./lib/env";
import { HttpError } from "./lib/errors";

const app: Express = express();
app.set("trust proxy", 1);

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return { statusCode: res.statusCode };
      },
    },
  }),
);

const allowedOrigins = buildAllowedOrigins();
const allowedOriginSet = new Set(allowedOrigins);
logger.info(
  { allowedOrigins, isProd: env.isProd },
  "CORS allowed origins configured",
);

app.use(
  cors({
    credentials: true,
    origin(origin, cb) {
      // Same-origin / non-browser requests (no Origin header) are allowed.
      if (!origin) return cb(null, true);
      const normalized = origin.replace(/\/+$/, "");
      if (allowedOriginSet.has(normalized)) return cb(null, true);
      // Silently reject: do not set Access-Control-Allow-Origin so the browser
      // refuses the response, but still return a normal status from the route.
      logger.warn({ origin }, "CORS: blocked origin");
      return cb(null, false);
    },
  }),
);

app.use(cookieParser());
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(buildSessionMiddleware());
app.use("/api", buildOriginGuard());

app.use("/api", router);

// 404 handler for /api routes
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Not found" });
});

// Error handler
app.use(
  (err: unknown, req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) {
      req.log.warn(
        { err: { message: err.message, code: err.code } },
        "Request error",
      );
      return res.status(err.status).json({
        error: err.message,
        code: err.code,
        details: err.details,
      });
    }
    const e = err as { httpStatus?: number; code?: string; message?: string };
    if (typeof e?.httpStatus === "number") {
      req.log.warn({ err: { message: e.message, code: e.code } }, "Request error");
      return res.status(e.httpStatus).json({
        error: e.message ?? "Request failed",
        code: e.code,
      });
    }
    req.log.error({ err }, "Unhandled error");
    return res.status(500).json({ error: "Internal server error" });
  },
);

export default app;
