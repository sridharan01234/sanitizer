# Sanitize Logs

A web application and library for safely sharing logs by removing sensitive data before sending them to AI or support.

## Features

- **Redaction**: Automatically removes Emails, IPs, UUIDs, Auth Tokens, Secrets, and more.
- **Hashing**: Optional deterministic hashing of sensitive values (e.g., `<redacted:email:hash:abc123>`).
- **Compression**: Compresses consecutive identical lines.
- **Truncation**: Truncates very long lines and stack traces.
- **Metadata Report**: Generates a summary of redactions with examples.
- **Privacy**: Runs locally or self-hosted. No data leaves your machine unless you share the output.

## Project Structure

This is a monorepo managed with `npm workspaces`:

- `packages/core`: The shared sanitization engine (TypeScript library).
- `apps/api`: Backend REST API (Node.js/Express).
- `apps/web`: Frontend Web App (Next.js).

## Getting Started

### Prerequisites

- Node.js (v18+)
- npm (v9+)

### Installation

1. Clone the repository.
2. Install dependencies:
   ```bash
   npm install
   ```

### Running Locally

1. Build the core library:
   ```bash
   npm run build -w packages/core
   ```

2. Start the Backend API (port 4000):
   ```bash
   npm run dev -w apps/api
   ```

3. Start the Frontend Web App (port 3000):
   ```bash
   npm run dev -w apps/web
   ```

4. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Usage

1. Paste your logs into the input pane or upload a file.
2. Configure options (Hash Mode, Report, etc.).
3. Click **Sanitize**.
4. Copy or Download the sanitized output.

## API Endpoint

**POST** `/api/sanitize-logs`

Request:
```json
{
  "content": "Log data...",
  "options": {
    "hash": true,
    "report": true
  }
}
```

Response:
```json
{
  "sanitized": "Sanitized log data...",
  "metadata": { ... }
}
```

## License

MIT
