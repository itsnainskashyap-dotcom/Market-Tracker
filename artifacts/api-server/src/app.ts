import express, {
  type Express,
  type Request,
  type Response,
  type NextFunction,
} from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import passport from "passport";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";
import { buildSessionMiddleware } from "./auth/session";
import { configurePassport } from "./auth/passport";
import { HttpError } from "./lib/errors";

configurePassport();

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
app.use(
  cors({
    origin: true,
    credentials: true,
  }),
);
app.use(cookieParser());
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(buildSessionMiddleware());
app.use(passport.initialize());
app.use(passport.session());

app.use("/api", router);

// 404 handler for /api routes
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Not found" });
});

// Error handler
app.use(
  (err: unknown, req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) {
      req.log.warn({ err: { message: err.message, code: err.code } }, "Request error");
      return res.status(err.status).json({
        error: err.message,
        code: err.code,
        details: err.details,
      });
    }
    req.log.error({ err }, "Unhandled error");
    return res.status(500).json({ error: "Internal server error" });
  },
);

export default app;
