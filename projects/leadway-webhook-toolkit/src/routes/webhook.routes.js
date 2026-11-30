import { processIncomingWebhook } from "../webhook.service.js";
import { verifyWebhookSignature } from "../security/webhook.signature.js";

const MAX_BODY_SIZE = 1024 * 1024; // 1 MB

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json"
  });

  res.end(JSON.stringify(data));
}

export async function handleWebhookRoutes(req, res) {
  const pathname = new URL(req.url, "http://localhost").pathname;

  // Webhook information endpoint
  if (req.method === "GET" && pathname === "/webhooks") {
    sendJson(res, 200, {
      service: "Leadway Webhook Toolkit",
      endpoints: [
        { method: "GET", path: "/health" },
        { method: "GET", path: "/webhooks" },
        { method: "POST", path: "/webhooks" }
      ]
    });

    return true;
  }

  // Receive and process webhook payloads
  if (req.method === "POST" && pathname === "/webhooks") {
    try {
      const chunks = [];
      let bodySize = 0;

      // Read the raw request body
      for await (const chunk of req) {
        bodySize += chunk.length;

        if (bodySize > MAX_BODY_SIZE) {
          sendJson(res, 413, {
            success: false,
            error: "Payload too large",
            maxSize: "1 MB"
          });

          return true;
        }

        chunks.push(chunk);
      }

      if (bodySize === 0) {
        sendJson(res, 400, {
          success: false,
          error: "Empty webhook payload"
        });

        return true;
      }

      // Preserve the raw body for signature verification
      const body = Buffer.concat(chunks).toString("utf8");

      // Verify signatures when WEBHOOK_SECRET is configured
      const webhookSecret = process.env.WEBHOOK_SECRET;

      if (webhookSecret) {
        const signatureHeader = req.headers["x-webhook-signature"];

        const signature = Array.isArray(signatureHeader)
          ? signatureHeader[0]
          : signatureHeader;

        const isValidSignature = verifyWebhookSignature(
          body,
          signature,
          webhookSecret
        );

        if (!isValidSignature) {
          sendJson(res, 401, {
            success: false,
            error: "Invalid webhook signature"
          });

          return true;
        }
      }

      // Parse JSON only after signature verification
      let payload;

      try {
        payload = JSON.parse(body);
      } catch {
        sendJson(res, 400, {
          success: false,
          error: "Invalid JSON payload"
        });

        return true;
      }

      // Identify source from header, if provided
      const sourceHeader = req.headers["x-webhook-source"];

      const source = Array.isArray(sourceHeader)
        ? sourceHeader[0]
        : sourceHeader || "unknown";

      // Process payload through the service layer
      const result = processIncomingWebhook(payload, source);

      if (!result.success) {
        sendJson(res, result.statusCode || 400, {
          success: false,
          errors: result.errors
        });

        return true;
      }

      // Do not log the entire payload because it may contain personal data
      console.log("Webhook processed:", {
        webhookId: result.webhook.metadata.webhookId,
        event: result.webhook.event,
        source: result.webhook.metadata.source,
        receivedAt: result.webhook.metadata.receivedAt
      });

      sendJson(res, 202, {
        success: true,
        message: "Webhook received and processed",
        webhook: result.webhook
      });

      return true;
    } catch (error) {
      console.error("Webhook processing error:", error.message);

      if (!res.headersSent) {
        sendJson(res, 500, {
          success: false,
          error: "Internal webhook processing error"
        });
      }

      return true;
    }
  }

  return false;
}