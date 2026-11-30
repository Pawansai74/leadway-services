import http from "node:http";
import { handleWebhookRoutes } from "./routes/webhook.routes.js";
import { createRateLimiter } from "./middleware/rateLimiter.js";

export function startServer() {
  const PORT = process.env.PORT || 3000;

  // Configure rate limiting when the server starts
  const rateLimit = createRateLimiter({
    windowMs: 60 * 1000,
    maxRequests: Number(
      process.env.WEBHOOK_RATE_LIMIT_MAX_REQUESTS || 60
    )
  });

  const server = http.createServer(async (req, res) => {
    // Health check endpoint
    if (req.method === "GET" && req.url === "/health") {
      res.writeHead(200, {
        "Content-Type": "application/json"
      });

      res.end(
        JSON.stringify({
          status: "ok",
          service: "leadway-webhook-toolkit"
        })
      );

      return;
    }

    // Apply rate limiting to webhook requests
    if (req.method === "POST" && req.url.startsWith("/webhooks")) {
      const allowed = rateLimit(req, res);

      if (!allowed) return;
    }

    // Process application routes
    const handled = await handleWebhookRoutes(req, res);

    if (handled) return;

    // 404 - Route not found
    res.writeHead(404, {
      "Content-Type": "application/json"
    });

    res.end(
      JSON.stringify({
        error: "Route not found"
      })
    );
  });

  server.listen(PORT, () => {
    console.log(`Leadway Webhook Toolkit running on port ${PORT}`);
  });

  return server;
}