import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startServer } from "../src/server.js";

let server;
let baseUrl;

before(async () => {
  process.env.PORT = "0";

  server = startServer();

  await new Promise((resolve) => {
    server.once("listening", resolve);
  });

  const address = server.address();
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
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