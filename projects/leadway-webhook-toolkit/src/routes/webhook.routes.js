const MAX_BODY_SIZE = 1024 * 1024; // 1 MB

export async function handleWebhookRoutes(req, res) {
  // Webhook information endpoint
  if (req.method === "GET" && req.url === "/webhooks") {
    res.writeHead(200, {
      "Content-Type": "application/json"
    });

    res.end(
      JSON.stringify({
        service: "Leadway Webhook Toolkit",
        endpoints: [
          {
            method: "GET",
            path: "/health"
          },
          {
            method: "GET",
            path: "/webhooks"
          },
          {
            method: "POST",
            path: "/webhooks"
          }
        ]
      })
    );

    return true;
  }

  // Receive webhook payloads
  if (req.method === "POST" && req.url === "/webhooks") {
    try {
      let body = "";
      let bodySize = 0;

      for await (const chunk of req) {
        bodySize += chunk.length;

        if (bodySize > MAX_BODY_SIZE) {
          res.writeHead(413, {
            "Content-Type": "application/json"
          });

          res.end(
            JSON.stringify({
              error: "Payload too large"
            })
          );

          return true;
        }

        body += chunk.toString();
      }

      if (!body) {
        res.writeHead(400, {
          "Content-Type": "application/json"
        });

        res.end(
          JSON.stringify({
            error: "Empty webhook payload"
          })
        );

        return true;
      }

      let payload;

      try {
        payload = JSON.parse(body);
      } catch {
        res.writeHead(400, {
          "Content-Type": "application/json"
        });

        res.end(
          JSON.stringify({
            error: "Invalid JSON payload"
          })
        );

        return true;
      }

      console.log("Webhook received:", payload);

      res.writeHead(202, {
        "Content-Type": "application/json"
      });

      res.end(
        JSON.stringify({
          success: true,
          message: "Webhook received successfully",
          received: true
        })
      );

      return true;
    } catch (error) {
      console.error("Webhook processing error:", error);

      if (!res.headersSent) {
        res.writeHead(500, {
          "Content-Type": "application/json"
        });

        res.end(
          JSON.stringify({
            error: "Internal webhook processing error"
          })
        );
      }

      return true;
    }
  }

  return false;
}
