export function handleWebhookRoutes(req, res) {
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
            method: "POST",
            path: "/webhooks"
          }
        ]
      })
    );

    return true;
  }

  return false;
}
