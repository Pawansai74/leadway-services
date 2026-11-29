import test from "node:test";
import assert from "node:assert";

import { processIncomingWebhook } from "./webhook.service.js";

test("processes a valid webhook successfully", () => {
  const result = processIncomingWebhook(
    {
      event: "lead.created",
      data: {
        leadId: "LD-1001",
        name: "Test Lead"
      }
    },
    "leadway-crm"
  );

  assert.equal(result.success, true);
  assert.equal(result.statusCode, 200);
  assert.equal(result.webhook.event, "lead.created");
  assert.equal(result.webhook.metadata.source, "leadway-crm");
});

test("rejects webhook without event", () => {
  const result = processIncomingWebhook(
    {
      data: { leadId: "LD-1001" }
    },
    "leadway-crm"
  );

  assert.equal(result.success, false);
  assert.equal(result.statusCode, 400);
});

test("rejects webhook without data", () => {
  const result = processIncomingWebhook(
    {
      event: "lead.created"
    },
    "leadway-crm"
  );

  assert.equal(result.success, false);
  assert.equal(result.statusCode, 400);
});

test("accepts type instead of event", () => {
  const result = processIncomingWebhook(
    {
      type: "lead.created",
      payload: {
        leadId: "LD-1001"
      }
    },
    "external-system"
  );

  assert.equal(result.success, true);
  assert.equal(result.webhook.event, "lead.created");
});

test("normalizes event names", () => {
  const result = processIncomingWebhook(
    {
      event: "Lead Created",
      data: { leadId: "LD-1001" }
    },
    "leadway-crm"
  );

  assert.equal(result.success, true);
  assert.equal(result.webhook.event, "lead.created");
});

test("rejects invalid event names", () => {
  const result = processIncomingWebhook(
    {
      event: "   ",
      data: { leadId: "LD-1001" }
    },
    "leadway-crm"
  );

  assert.equal(result.success, false);
  assert.equal(result.statusCode, 400);
});

test("rejects missing webhook source", () => {
  const result = processIncomingWebhook(
    {
      event: "lead.created",
      data: { leadId: "LD-1001" }
    },
    ""
  );

  assert.equal(result.success, false);
  assert.equal(result.statusCode, 400);
});
