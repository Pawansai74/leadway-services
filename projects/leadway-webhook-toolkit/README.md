# Leadway Webhook Toolkit

A lightweight Node.js webhook processing toolkit developed as part of the Leadway Services engineering initiative.

The toolkit provides a foundation for receiving, validating, normalizing and processing webhook events.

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

## Requirements

- Node.js 24+
- npm

## Installation

Clone the repository:

\`\`\`bash
git clone https://github.com/Pawansai74/leadway-services.git
\`\`\`

Navigate to the toolkit directory:

\`\`\`bash
cd leadway-services/projects/leadway-webhook-toolkit
\`\`\`

## Run the Toolkit

Start the server:

\`\`\`bash
npm start
\`\`\`

The server runs on port 3000 by default.

You can customize the port:

\`\`\`bash
PORT=8080 npm start
\`\`\`

## API Endpoints

### Health Check

\`\`\`
GET /health
\`\`\`

### Webhook Information

\`\`\`
GET /webhooks
\`\`\`

### Receive Webhook

\`\`\`
POST /webhooks
Content-Type: application/json
\`\`\`

Example payload:

\`\`\`json
{
  "event": "lead.created",
  "data": {
    "leadId": "LD-1001",
    "name": "Example Lead"
  }
}
\`\`\`

Optional source header:

\`\`\`
x-webhook-source: leadway-crm
\`\`\`

## Testing

Run the complete test suite:

\`\`\`bash
npm test
\`\`\`

The test suite currently includes utility, validation, service and integration tests.

## Project Structure

\`\`\`
leadway-webhook-toolkit/
├── src/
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
\`\`\`

## Development

This project is actively being developed and improved.

Planned improvements include:

- Webhook signature verification
- Retry handling
- Event persistence
- Structured logging
- Rate limiting
- API documentation
- Additional integrations

## License

MIT