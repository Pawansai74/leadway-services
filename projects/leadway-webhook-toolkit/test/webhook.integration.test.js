import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startServer } from "../src/server.js";
import { resetRateLimiter } from "../src/middleware/rateLimiter.js";
import { generateWebhookSignature } from "../src/security/webhook.signature.js";

let server;
let baseUrl;

const TEST_WEBHOOK_SECRET = "integration-test-secret";

before(async () => {
  process.env.PORT = "0";
  process.env.WEBHOOK_RATE_LIMIT_MAX_REQUESTS = "5";

  // Ensure ordinary integration tests run without signature enforcement.
  delete process.env.WEBHOOK_SECRET;

  server = startServer();

  await new Promise((resolve) => {
    server.once("listening", resolve);
  });

  const address = server.address();
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  // Clean up test environment variables.
  delete process.env.WEBHOOK_SECRET;

  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => {
        if (error) reject(error);
        else resolve();
      });
    });
  }
});

test("GET /health returns healthy status", async () => {
  const response = await fetch(`${baseUrl}/health`);
  const data = await response.json();

  assert.equal(response.status, 200);
  assert.equal(data.status, "ok");
  assert.equal(data.service, "leadway-webhook-toolkit");
});

test("GET /webhooks returns available endpoints", async () => {
  const response = await fetch(`${baseUrl}/webhooks`);
  const data = await response.json();

  assert.equal(response.status, 200);
  assert.equal(data.service, "Leadway Webhook Toolkit");
  assert.ok(Array.isArray(data.endpoints));
});

test("POST /webhooks processes a valid webhook", async () => {
  const payload = {
    event: "lead.created",
    data: {
      leadId: "LD-1001",
      name: "Test Lead"
    }
  };

  const response = await fetch(`${baseUrl}/webhooks`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-webhook-source": "integration-test"
    },
    body: JSON.stringify(payload)
  });

  const data = await response.json();

  assert.equal(response.status, 202);
  assert.equal(data.success, true);
  assert.equal(data.webhook.event, "lead.created");
  assert.equal(data.webhook.metadata.source, "integration-test");
  assert.equal(data.webhook.data.leadId, "LD-1001");
});

test("POST /webhooks rejects invalid payload", async () => {
  const payload = {
    data: {
      leadId: "LD-1001"
    }
  };

  const response = await fetch(`${baseUrl}/webhooks`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  const data = await response.json();

  assert.equal(response.status, 400);
  assert.equal(data.success, false);
  assert.ok(Array.isArray(data.errors));
});

test("POST /webhooks rejects invalid JSON", async () => {
  const response = await fetch(`${baseUrl}/webhooks`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: "{ invalid json"
  });

  const data = await response.json();

  assert.equal(response.status, 400);
  assert.equal(data.success, false);
  assert.equal(data.error, "Invalid JSON payload");
});

// Signature security integration tests

test("POST /webhooks accepts a valid signature", async () => {
  resetRateLimiter();
  process.env.WEBHOOK_SECRET = TEST_WEBHOOK_SECRET;

  try {
    const body = JSON.stringify({
      event: "lead.created",
      data: {
        leadId: "SIGNED-LEAD-1001"
      }
    });

    const signature = generateWebhookSignature(
      body,
      TEST_WEBHOOK_SECRET
    );

    const response = await fetch(`${baseUrl}/webhooks`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-webhook-signature": signature,
        "x-webhook-source": "signature-test"
      },
      body
    });

    const data = await response.json();

    assert.equal(response.status, 202);
    assert.equal(data.success, true);
    assert.equal(data.webhook.data.leadId, "SIGNED-LEAD-1001");
  } finally {
    delete process.env.WEBHOOK_SECRET;
  }
});

test("POST /webhooks rejects an invalid signature", async () => {
  resetRateLimiter();
  process.env.WEBHOOK_SECRET = TEST_WEBHOOK_SECRET;

  try {
    const body = JSON.stringify({
      event: "lead.created",
      data: {
        leadId: "INVALID-SIGNATURE-TEST"
      }
    });

    const response = await fetch(`${baseUrl}/webhooks`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-webhook-signature": "sha256=invalid-signature"
      },
      body
    });

    const data = await response.json();

    assert.equal(response.status, 401);
    assert.equal(data.success, false);
    assert.equal(data.error, "Invalid webhook signature");
  } finally {
    delete process.env.WEBHOOK_SECRET;
  }
});

test("POST /webhooks rejects a missing signature when a secret is configured", async () => {
  resetRateLimiter();
  process.env.WEBHOOK_SECRET = TEST_WEBHOOK_SECRET;

  try {
    const body = JSON.stringify({
      event: "lead.created",
      data: {
        leadId: "MISSING-SIGNATURE-TEST"
      }
    });

    const response = await fetch(`${baseUrl}/webhooks`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body
    });

    const data = await response.json();

    assert.equal(response.status, 401);
    assert.equal(data.success, false);
    assert.equal(data.error, "Invalid webhook signature");
  } finally {
    delete process.env.WEBHOOK_SECRET;
  }
});

test("POST /webhooks rejects a tampered payload", async () => {
  resetRateLimiter();
  process.env.WEBHOOK_SECRET = TEST_WEBHOOK_SECRET;

  try {
    const originalBody = JSON.stringify({
      event: "lead.created",
      data: {
        leadId: "ORIGINAL-LEAD"
      }
    });

    const signature = generateWebhookSignature(
      originalBody,
      TEST_WEBHOOK_SECRET
    );

    // Change the payload after generating the signature.
    const tamperedBody = JSON.stringify({
      event: "lead.created",
      data: {
        leadId: "TAMPERED-LEAD"
      }
    });

    const response = await fetch(`${baseUrl}/webhooks`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-webhook-signature": signature
      },
      body: tamperedBody
    });

    const data = await response.json();

    assert.equal(response.status, 401);
    assert.equal(data.success, false);
    assert.equal(data.error, "Invalid webhook signature");
  } finally {
    delete process.env.WEBHOOK_SECRET;
  }
});

test("POST /webhooks enforces rate limits", async () => {
  // Reset rate-limit counters to make this test independent.
  resetRateLimiter();

  const payload = {
    event: "lead.created",
    data: {
      leadId: "RATE-LIMIT-TEST"
    }
  };

  // Five requests should be allowed.
  for (let i = 0; i < 5; i++) {
    const response = await fetch(`${baseUrl}/webhooks`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-webhook-source": "rate-limit-test"
      },
      body: JSON.stringify(payload)
    });

    assert.equal(response.status, 202);
  }

  // The sixth request should be rejected.
  const blockedResponse = await fetch(`${baseUrl}/webhooks`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-webhook-source": "rate-limit-test"
    },
    body: JSON.stringify(payload)
  });

  const blockedData = await blockedResponse.json();

  assert.equal(blockedResponse.status, 429);
  assert.equal(blockedData.success, false);
  assert.equal(blockedData.error, "Too many requests");

  assert.ok(blockedResponse.headers.get("retry-after"));
  assert.ok(blockedResponse.headers.get("x-ratelimit-limit"));
});