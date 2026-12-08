import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";

import {
  createRateLimiter,
  resetRateLimiter
} from "./rateLimiter.js";

function createMockRequest(ip = "127.0.0.1", headers = {}) {
  return {
    headers,
    socket: {
      remoteAddress: ip
    }
  };
}

function createMockResponse() {
  const headers = {};

  return {
    headers,
    statusCode: null,
    body: null,

    setHeader(name, value) {
      headers[name] = value;
    },

    writeHead(statusCode, responseHeaders = {}) {
      this.statusCode = statusCode;
      Object.assign(headers, responseHeaders);
    },

    end(body) {
      this.body = body;
    }
  };
}

describe("Rate Limiter", () => {
  beforeEach(() => {
    resetRateLimiter();
  });

  it("allows requests within the configured limit", () => {
    const limiter = createRateLimiter({
      windowMs: 60_000,
      maxRequests: 2
    });

    const req = createMockRequest();

    assert.equal(limiter(req, createMockResponse()), true);
    assert.equal(limiter(req, createMockResponse()), true);
  });

  it("blocks requests exceeding the configured limit", () => {
    const limiter = createRateLimiter({
      windowMs: 60_000,
      maxRequests: 2
    });

    const req = createMockRequest();

    limiter(req, createMockResponse());
    limiter(req, createMockResponse());

    const res = createMockResponse();

    assert.equal(limiter(req, res), false);
    assert.equal(res.statusCode, 429);
  });

  it("returns rate-limit headers", () => {
    const limiter = createRateLimiter({
      windowMs: 60_000,
      maxRequests: 3
    });

    const res = createMockResponse();

    limiter(createMockRequest(), res);

    assert.equal(res.headers["X-RateLimit-Limit"], 3);
    assert.equal(res.headers["X-RateLimit-Remaining"], 2);
    assert.ok(res.headers["X-RateLimit-Reset"]);
  });

  it("tracks clients independently", () => {
    const limiter = createRateLimiter({
      windowMs: 60_000,
      maxRequests: 1
    });

    const clientA = createMockRequest("192.168.1.1");
    const clientB = createMockRequest("192.168.1.2");

    assert.equal(limiter(clientA, createMockResponse()), true);
    assert.equal(limiter(clientA, createMockResponse()), false);

    assert.equal(limiter(clientB, createMockResponse()), true);
  });

  it("returns a Retry-After header when limit is exceeded", () => {
    const limiter = createRateLimiter({
      windowMs: 60_000,
      maxRequests: 1
    });

    const req = createMockRequest();

    limiter(req, createMockResponse());

    const res = createMockResponse();

    limiter(req, res);

    assert.ok(res.headers["Retry-After"]);
    assert.equal(res.statusCode, 429);
  });

  it("ignores spoofed X-Forwarded-For headers by default", () => {
    const limiter = createRateLimiter({
      windowMs: 60_000,
      maxRequests: 1
    });

    const clientA = createMockRequest("192.168.1.10", {
      "x-forwarded-for": "10.0.0.1"
    });

    const clientB = createMockRequest("192.168.1.10", {
      "x-forwarded-for": "10.0.0.2"
    });

    assert.equal(limiter(clientA, createMockResponse()), true);

    // Both requests have the same direct connection IP.
    // Changing X-Forwarded-For must not bypass the limit.
    assert.equal(limiter(clientB, createMockResponse()), false);
  });

  it("uses forwarded client IPs only when the proxy is trusted", () => {
    const limiter = createRateLimiter({
      windowMs: 60_000,
      maxRequests: 1,
      trustedProxies: ["10.0.0.10"]
    });

    const clientA = createMockRequest("10.0.0.10", {
      "x-forwarded-for": "192.168.1.100"
    });

    const clientB = createMockRequest("10.0.0.10", {
      "x-forwarded-for": "192.168.1.200"
    });

    assert.equal(limiter(clientA, createMockResponse()), true);
    assert.equal(limiter(clientB, createMockResponse()), true);
  });

  it("uses the rightmost untrusted IP from a trusted proxy chain", () => {
    const limiter = createRateLimiter({
      windowMs: 60_000,
      maxRequests: 1,
      trustedProxies: [
        "10.0.0.10",
        "10.0.0.20",
        "10.0.0.30",
        "10.0.0.31"
      ]
    });

    // Client 203.0.113.50 is behind trusted proxies.
    const clientARequest1 = createMockRequest("10.0.0.10", {
      "x-forwarded-for": "203.0.113.50, 10.0.0.30, 10.0.0.20"
    });

    // Same client, but the intermediate trusted proxy differs.
    const clientARequest2 = createMockRequest("10.0.0.10", {
      "x-forwarded-for": "203.0.113.50, 10.0.0.31, 10.0.0.20"
    });

    // Different original client.
    const clientBRequest = createMockRequest("10.0.0.10", {
      "x-forwarded-for": "203.0.113.51, 10.0.0.30, 10.0.0.20"
    });

    // First request from client A is allowed.
    assert.equal(
      limiter(clientARequest1, createMockResponse()),
      true
    );

    // Client A is identified correctly despite the changed proxy chain.
    assert.equal(
      limiter(clientARequest2, createMockResponse()),
      false
    );

    // Client B is independently tracked.
    assert.equal(
      limiter(clientBRequest, createMockResponse()),
      true
    );
  });

  it("enforces the maximum number of stored clients", () => {
    const limiter = createRateLimiter({
      windowMs: 60_000,
      maxRequests: 1,
      maxClients: 1
    });

    const clientA = createMockRequest("192.168.1.1");
    const clientB = createMockRequest("192.168.1.2");

    assert.equal(limiter(clientA, createMockResponse()), true);
    assert.equal(limiter(clientB, createMockResponse()), true);

    // Client A was evicted to make room for client B.
    // A new request from A starts a fresh counter.
    assert.equal(limiter(clientA, createMockResponse()), true);
  });

  it("removes expired clients from the storage map", async () => {
    const limiter = createRateLimiter({
      windowMs: 10,
      maxRequests: 1,
      maxClients: 1
    });

    const clientA = createMockRequest("192.168.1.1");
    const clientB = createMockRequest("192.168.1.2");

    assert.equal(limiter(clientA, createMockResponse()), true);

    await new Promise((resolve) => setTimeout(resolve, 20));

    // Expired client A should be cleaned up.
    assert.equal(limiter(clientB, createMockResponse()), true);
  });

  it("keeps separate limiter instances isolated", () => {
    const limiterA = createRateLimiter({
      windowMs: 60_000,
      maxRequests: 1
    });

    const limiterB = createRateLimiter({
      windowMs: 60_000,
      maxRequests: 1
    });

    const request = createMockRequest("192.168.1.50");

    assert.equal(limiterA(request, createMockResponse()), true);
    assert.equal(limiterA(request, createMockResponse()), false);

    // Limiter B should have its own independent counter.
    assert.equal(limiterB(request, createMockResponse()), true);
  });

  it("rejects invalid window configuration", () => {
    assert.throws(
      () => createRateLimiter({ windowMs: 0 }),
      /windowMs must be a positive number/
    );

    assert.throws(
      () => createRateLimiter({ windowMs: -100 }),
      /windowMs must be a positive number/
    );
  });

  it("rejects invalid request limits", () => {
    assert.throws(
      () => createRateLimiter({ maxRequests: 0 }),
      /maxRequests must be a positive integer/
    );

    assert.throws(
      () => createRateLimiter({ maxRequests: 1.5 }),
      /maxRequests must be a positive integer/
    );
  });

  it("rejects invalid maximum client configuration", () => {
    assert.throws(
      () => createRateLimiter({ maxClients: 0 }),
      /maxClients must be a positive integer/
    );
  });

  it("rejects invalid trusted proxy configuration", () => {
    assert.throws(
      () => createRateLimiter({ trustedProxies: "10.0.0.1" }),
      /trustedProxies must be an array/
    );
  });

  it("rejects trusted proxy configuration containing non-string values", () => {
    assert.throws(
      () =>
        createRateLimiter({
          trustedProxies: ["10.0.0.1", 123]
        }),
      /trustedProxies must contain only strings/
    );
  });
});