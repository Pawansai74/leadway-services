import http from "node:http";
import { handleWebhookRoutes } from "./routes/webhook.routes.js";

export function startServer() {
  const PORT = process.env.PORT || 3000;

  const server = http.createServer(async (req, res) => {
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

    const handled = await handleWebhookRoutes(req, res);

    if (handled) return;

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
    console.log(
      `Leadway Webhook Toolkit running on port ${PORT}`
    );
  });

  return server;
}
