import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { TLSSocket } from "node:tls";
import type { Plugin, ViteDevServer } from "vite";
import { loadEnv } from "vite";

const cookieName = "initprompt_local_session";
const sessionLifetimeMs = 8 * 60 * 60 * 1000;
const maxBodyBytes = 4096;

type LocalSession = {
  expiresAt: number;
};

type LoginBody = {
  email: string;
  password: string;
};

function isLoginBody(value: unknown): value is LoginBody {
  if (typeof value !== "object" || value === null) return false;
  const body = value as Record<string, unknown>;
  return typeof body.email === "string" && typeof body.password === "string";
}

function jsonResponse(
  response: ServerResponse,
  status: number,
  value: unknown,
  cookie?: string,
) {
  response.writeHead(status, {
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8",
    "X-Content-Type-Options": "nosniff",
    ...(cookie ? { "Set-Cookie": cookie } : {}),
  });
  response.end(JSON.stringify(value));
}

function cookieValue(request: IncomingMessage, name: string): string | null {
  const cookie = request.headers.cookie
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  return cookie ? cookie.slice(name.length + 1) : null;
}

function isSameOrigin(request: IncomingMessage): boolean {
  const host = request.headers.host;
  if (!host) return false;
  const protocol = request.socket instanceof TLSSocket ? "https" : "http";
  return request.headers.origin === `${protocol}://${host}`;
}

async function readLoginBody(request: IncomingMessage): Promise<LoginBody> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > maxBodyBytes) throw new RangeError("Request body is too large.");
    chunks.push(buffer);
  }
  const value: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  if (!isLoginBody(value)) throw new TypeError("Invalid sign-in request.");
  return value;
}

function localAuthMiddleware(server: ViteDevServer) {
  const env = loadEnv(server.config.mode, server.config.envDir, "");
  const adminEmail = env.LOCAL_ADMIN_EMAIL?.trim().toLowerCase() ?? "";
  const adminPassword = env.LOCAL_ADMIN_PASSWORD ?? "";
  const passwordSalt = randomBytes(16);
  const passwordHash =
    adminPassword.length >= 8 && adminPassword.length <= 1024
      ? scryptSync(adminPassword, passwordSalt, 64)
      : Buffer.alloc(0);
  const configured =
    adminEmail.length > 0 &&
    passwordHash.length === 64;
  const sessions = new Map<string, LocalSession>();
  const failedAttempts = new Map<string, { count: number; expiresAt: number }>();

  const sessionUser = {
    id: "local-admin",
    email: adminEmail,
    app_metadata: { role: "admin" },
  };

  server.middlewares.use((request, response, next) => {
    const pathname = new URL(request.url ?? "/", "http://localhost").pathname;
    if (!pathname.startsWith("/api/local-auth/")) {
      next();
      return;
    }

    const secureCookie = request.socket instanceof TLSSocket ? "; Secure" : "";
    const clearCookie = `${cookieName}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secureCookie}`;

    const handle = async () => {
      if (pathname === "/api/local-auth/session" && request.method === "GET") {
        const token = cookieValue(request, cookieName);
        const session = token ? sessions.get(token) : undefined;
        if (!session || session.expiresAt <= Date.now()) {
          if (token) sessions.delete(token);
          jsonResponse(response, 401, { error: "Not signed in." });
          return;
        }
        jsonResponse(response, 200, { user: sessionUser });
        return;
      }

      if (pathname === "/api/local-auth/sign-out" && request.method === "POST") {
        if (!isSameOrigin(request)) {
          jsonResponse(response, 403, { error: "Request origin was rejected." });
          return;
        }
        const token = cookieValue(request, cookieName);
        if (token) sessions.delete(token);
        jsonResponse(response, 200, { success: true }, clearCookie);
        return;
      }

      if (pathname !== "/api/local-auth/sign-in" || request.method !== "POST") {
        jsonResponse(response, 405, { error: "Method not allowed." });
        return;
      }

      if (!configured) {
        jsonResponse(response, 503, { error: "Local publisher sign-in is not configured." });
        return;
      }
      if (!isSameOrigin(request)) {
        jsonResponse(response, 403, { error: "Request origin was rejected." });
        return;
      }
      if (!request.headers["content-type"]?.startsWith("application/json")) {
        jsonResponse(response, 415, { error: "Sign-in requires a JSON request." });
        return;
      }

      let login: LoginBody;
      try {
        login = await readLoginBody(request);
      } catch (error) {
        const tooLarge = error instanceof RangeError;
        jsonResponse(response, tooLarge ? 413 : 400, {
          error: tooLarge ? "Sign-in request is too large." : "Invalid sign-in request.",
        });
        return;
      }

      const remoteAddress = request.socket.remoteAddress ?? "local";
      const attempts = failedAttempts.get(remoteAddress);
      if (attempts && attempts.expiresAt > Date.now() && attempts.count >= 5) {
        jsonResponse(response, 429, { error: "Too many sign-in attempts. Try again later." });
        return;
      }

      const candidate = scryptSync(login.password, passwordSalt, passwordHash.length);
      const validPassword =
        candidate.length === passwordHash.length && timingSafeEqual(candidate, passwordHash);
      if (login.email.trim().toLowerCase() !== adminEmail || !validPassword) {
        const current =
          attempts && attempts.expiresAt > Date.now()
            ? attempts
            : { count: 0, expiresAt: Date.now() + 15 * 60 * 1000 };
        current.count += 1;
        failedAttempts.set(remoteAddress, current);
        jsonResponse(response, 401, { error: "Invalid email or password." });
        return;
      }

      failedAttempts.delete(remoteAddress);
      const token = randomBytes(32).toString("base64url");
      sessions.set(token, { expiresAt: Date.now() + sessionLifetimeMs });
      const cookie = `${cookieName}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${sessionLifetimeMs / 1000}${secureCookie}`;
      jsonResponse(response, 200, { user: sessionUser }, cookie);
    };

    void handle().catch((error: unknown) => {
      server.config.logger.error(
        error instanceof Error ? error.message : "Local sign-in failed unexpectedly.",
      );
      if (!response.headersSent) {
        jsonResponse(response, 500, { error: "Local sign-in failed unexpectedly." });
      }
    });
  });
}

export function localAdminAuth(): Plugin {
  return {
    name: "initprompt-local-admin-auth",
    configureServer: localAuthMiddleware,
  };
}
