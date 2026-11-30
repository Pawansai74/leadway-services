# Leadway Webhook Toolkit

A lightweight Node.js webhook processing toolkit developed as part of the Leadway Services engineering initiative.

The toolkit provides a foundation for receiving, validating, normalizing, securing and processing webhook events.

## Features

- HTTP webhook endpoint
- JSON payload validation
- Event name normalization
- Unique webhook ID generation
- Webhook metadata generation
- Source validation
- Payload size protection
- Standardized API responses
- Health check endpoint
- Integration testing
- Automated testing with Node.js test runner
- GitHub Actions CI workflow
- Rate limiting
- Rate-limit response headers
- HMAC-SHA256 webhook signature verification
- Timing-safe signature comparison

## Requirements

- Node.js 24+
- npm

## Installation

Clone the repository:

```bash
git clone https://github.com/Pawansai74/leadway-services.git
```

Navigate to the toolkit directory:

```bash
cd leadway-services/projects/leadway-webhook-toolkit
```

Install dependencies:

```bash
npm install
```

## Run the Toolkit

Start the server:

```bash
npm start
```

The server runs on port 3000 by default.

You can customize the port:

```bash
PORT=8080 npm start
```

## API Endpoints

### Health Check

```http
GET /health
```

### Webhook Information

```http
GET /webhooks
```

### Receive Webhook

```http
POST /webhooks
Content-Type: application/json
```

Example payload:

```json
{
  "event": "lead.created",
  "data": {
    "leadId": "LD-1001",
    "name": "Example Lead"
  }
}
```

Optional source header:

```http
x-webhook-source: leadway-crm
```

Example request:

```bash
curl -X POST http://localhost:3000/webhooks \
  -H "Content-Type: application/json" \
  -H "x-webhook-source: leadway-crm" \
  -d '{
    "event": "lead.created",
    "data": {
      "leadId": "LD-1001",
      "name": "Example Lead"
    }
  }'
```

## Rate Limiting

The webhook endpoint includes rate limiting to protect against excessive requests.

### Default Configuration

- Maximum requests: 60
- Time window: 60 seconds
- Rate limits tracked per client IP
- Rate-limit response headers included
- HTTP 429 returned when the limit is exceeded

### Configuration

Configure the maximum number of requests:

```bash
WEBHOOK_RATE_LIMIT_MAX_REQUESTS=100 npm start
```

This example configures the server to allow up to 100 requests per client during the configured rate-limit window.

### Rate-Limit Headers

The server includes rate-limit information in response headers:

| Header | Description |
|---|---|
| `X-RateLimit-Limit` | Maximum requests allowed |
| `X-RateLimit-Remaining` | Remaining requests in the current window |
| `X-RateLimit-Reset` | Time when the rate-limit window resets |
| `Retry-After` | Time the client should wait before retrying |

### Rate-Limit Response

When the request limit is exceeded, the server responds with:

```http
HTTP/1.1 429 Too Many Requests
```

Example response:

```json
{
  "success": false,
  "error": "Too many requests"
}
```

### Rate-Limiting Notes

The current implementation uses in-memory storage.

- Rate-limit data resets when the server restarts.
- Each application instance maintains its own rate-limit data.
- The implementation is suitable for development and single-instance deployments.
- Distributed deployments should use a shared storage solution such as Redis.

## Webhook Signature Verification

The toolkit supports HMAC-SHA256 signature verification to authenticate webhook requests.

When a webhook secret is configured, incoming requests must provide a valid signature.

### Configure the Webhook Secret

Set the `WEBHOOK_SECRET` environment variable:

```bash
WEBHOOK_SECRET=your-secret-key npm start
```

### Signature Header

Webhook requests must include the following header:

```http
X-Webhook-Signature: sha256=<signature>
```

The signature is generated using HMAC-SHA256 against the raw request body.

### Signature Generation Example

Example using Node.js:

```javascript
const crypto = require("crypto");

const secret = "your-secret-key";

const payload = JSON.stringify({
  event: "lead.created",
  data: {
    leadId: "LD-1001",
    name: "Example Lead"
  }
});

const signature = crypto
  .createHmac("sha256", secret)
  .update(payload)
  .digest("hex");

console.log(`sha256=${signature}`);
```

### Authenticated Webhook Request

```bash
curl -X POST http://localhost:3000/webhooks \
  -H "Content-Type: application/json" \
  -H "X-Webhook-Signature: sha256=YOUR_SIGNATURE" \
  -d '{"event":"lead.created","data":{"leadId":"LD-1001","name":"Example Lead"}}'
```

The signature must match the exact raw request body used to generate it.

Changes to the payload, including formatting or whitespace, can cause signature verification to fail.

### Signature Verification Behavior

| Scenario | Behavior |
|---|---|
| Valid signature | Request accepted |
| Invalid signature | HTTP 401 Unauthorized |
| Missing signature when secret is configured | HTTP 401 Unauthorized |
| Tampered payload | HTTP 401 Unauthorized |
| Webhook secret not configured | Signature verification disabled |

### Security Recommendations

- Configure `WEBHOOK_SECRET` in production.
- Never expose webhook secrets in frontend code.
- Store secrets in environment variables or a secure secret manager.
- Use HTTPS in production.
- Rotate webhook secrets periodically.
- Avoid logging sensitive webhook payloads.

## Testing

Run the complete test suite:

```bash
npm test
```

The test suite currently includes:

- Rate limiter tests
- Rate-limit header tests
- Client IP handling tests
- Trusted proxy tests
- Rate-limit storage tests
- Webhook signature generation tests
- Webhook signature verification tests
- Invalid signature tests
- Tampered payload tests
- Missing signature tests
- Utility tests
- Validation tests
- Service tests
- Integration tests

## Project Structure

```text
leadway-webhook-toolkit/
├── src/
│   ├── middleware/
│   │   ├── rateLimiter.js
│   │   └── rateLimiter.test.js
│   ├── security/
│   │   ├── webhook.signature.js
│   │   └── webhook.signature.test.js
│   ├── routes/
│   │   └── webhook.routes.js
│   ├── utils/
│   │   ├── webhook.utils.js
│   │   └── webhook.validator.js
│   ├── index.js
│   ├── server.js
│   ├── webhook.service.js
│   └── webhook.service.test.js
├── test/
│   └── webhook.integration.test.js
├── package.json
└── README.md
```

## Environment Variables

| Variable | Description | Default |
|---|---|---|
| `PORT` | Server port | `3000` |
| `WEBHOOK_SECRET` | Secret used for HMAC signature verification | Not configured |
| `WEBHOOK_RATE_LIMIT_MAX_REQUESTS` | Maximum requests allowed during the rate-limit window | `60` |

## Development

This project is actively being developed and improved.

Planned improvements include:

- Retry handling
- Event persistence
- Structured logging
- Distributed rate limiting
- API documentation
- Additional integrations
- Monitoring and alerting

## Security Considerations

The toolkit currently includes:

- Request rate limiting
- HMAC-SHA256 signature verification
- Timing-safe signature comparison
- Raw request body signature verification
- Rejection of invalid webhook signatures

Additional security controls may be required depending on the deployment environment and workload.

## Contributing

Contributions are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Make your changes.
4. Add or update tests.
5. Run the test suite.
6. Submit a Pull Request.

## License

MIT