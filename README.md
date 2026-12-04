# Schwab MCP Server

A Model Context Protocol (MCP) server that enables AI assistants like Claude to
securely interact with Charles Schwab accounts and market data through the
official Schwab API.

## What You Can Do

Ask Claude to:

- "Show me my Schwab account balances and positions"
- "Get real-time quotes for AAPL, GOOGL, and MSFT"
- "What are today's market movers in the $SPX?"
- "Show me the options chain for TSLA with Greeks"
- "Get my transactions from the last 30 days"
- "Search for ETFs related to technology"
- "Check if the markets are open"

## Unofficial MCP Server

This is an unofficial, community-developed TypeScript MCP server for Charles
Schwab. It has not been approved, endorsed, or certified by Charles Schwab. It
is provided as-is, and its functionality may be incomplete or unstable. Use at
your own risk, especially when dealing with financial data or transactions.

## Overview

This MCP server acts as a bridge between AI assistants and the Schwab API,
providing:

- **Secure OAuth Authentication**: Implements Schwab's OAuth 2.0 flow with PKCE
  for secure authentication
- **Comprehensive Trading Tools**: Access to accounts, orders, quotes, and
  transactions
- **Market Data Tools**: Real-time quotes, price history, market hours, movers,
  and options chains
- **Account Privacy**: Built-in account identifier scrubbing to protect
  sensitive information
- **Enterprise-Ready**: Deployed on Cloudflare Workers with a stateless `/mcp`
  Streamable HTTP transport

## Features

### Trading Tools

- **Account Management**
  - `getAccounts`: Retrieve all account information with positions and balances
  - `getAccount`: Retrieve a single account by its encrypted account number;
    pass `fields: "positions"` to include holdings
  - `getAccountNumbers`: Get list of account identifiers
- **Order Management**
  - `getOrder`: Get order by ID
  - `getOrders`: Fetch orders with filtering by status, time range, and symbol
  - `getOrdersByAccountNumber`: Get orders by account number
  - `cancelOrder`: Cancel an order (Experimental)
  - `placeOrder`: Place an order (Experimental)
  - `replaceOrder`: Replace an order (Experimental)
- **Market Quotes**
  - `getQuotes`: Get real-time quotes for multiple symbols
  - `getQuoteBySymbolId`: Get detailed quote for a single symbol
- **Transaction History**
  - `getTransactions`: Retrieve transaction history across all accounts with
    date filtering
- **User Preferences**
  - `getUserPreference`: Retrieve user trading preferences and settings

### Market Data Tools

- **Instrument Search**
  - `searchInstruments`: Search for securities by symbol with
    fundamental/reference data
- **Price History**
  - `getPriceHistory`: Get historical price data with customizable periods and
    frequencies
- **Market Hours**
  - `getMarketHours`: Check market operating hours by date
  - `getMarketHoursByMarketId`: Get specific market information
- **Market Movers**
  - `getMovers`: Find top market movers by index ($SPX, $COMPX, $DJI)
- **Options Chains**
  - `getOptionChain`: Retrieve full options chain data with Greeks
  - `getOptionExpirationChain`: Get option expiration dates

## Prerequisites

1. **Schwab Developer Account**: Register at
   [Schwab Developer Portal](https://developer.schwab.com)
2. **Cloudflare Account**: For deployment
3. **Node.js**: Version 22.x or higher
4. **Wrangler CLI**: Installed via npm (included in dev dependencies)

## Getting Started

### Quick Setup

```bash
git clone <repository-url>
cd schwab-mcp
npm install

# Authenticate with Cloudflare (first time only)
npx wrangler login

# Create KV namespace for OAuth token storage
npx wrangler kv namespace create "OAUTH_KV"
# Note the ID from the output - you'll need it for configuration

# Set up your personal configuration
cp wrangler.example.jsonc wrangler.jsonc
# Edit wrangler.jsonc to:
# 1. Replace YOUR_KV_NAMESPACE_ID_HERE with the ID from above
# 2. Change the name to something unique (e.g., "schwab-mcp-yourname")

# Set your secrets
npx wrangler secret put SCHWAB_CLIENT_ID      # Your Schwab App Key
npx wrangler secret put SCHWAB_CLIENT_SECRET  # Your Schwab App Secret
npx wrangler secret put SCHWAB_REDIRECT_URI   # https://your-worker-name.workers.dev/callback
npx wrangler secret put COOKIE_ENCRYPTION_KEY # Generate with: openssl rand -hex 32
npx wrangler secret put ALLOWED_SCHWAB_ACCOUNTS # Comma-separated SHA-256 hex of your account numbers
# Logins are rejected until ALLOWED_SCHWAB_ACCOUNTS is set. A rejected login logs
# the account hashes, so you can sign in once and copy them from `npx wrangler tail`.

# Deploy
npm run deploy
```

### Configuration Notes

- `wrangler.example.jsonc` - Template configuration (committed)
- `wrangler.jsonc` - Your personal config (git-ignored, created from template)
- `.dev.vars` - Local development secrets (git-ignored, optional)

Since `wrangler.jsonc` is git-ignored, you can safely develop and test with your
personal configuration without exposing secrets.

### Detailed Configuration

#### 1. Create a Schwab App

1. Log in to the [Schwab Developer Portal](https://developer.schwab.com)
2. Create a new app with:
   - **App Name**: Your MCP server name
   - **Callback URL**:
     `https://schwab-mcp.<your-subdomain>.workers.dev/callback`
   - **App Type**: Personal or third-party based on your use case
3. Note your **App Key** (Client ID) and generate an **App Secret**

#### 2. Set Environment Variables

The same secrets from Quick Setup need to be set (see above).

#### 3. Restrict Sign-In to Your Accounts

Anyone who can reach your worker URL can start the Schwab sign-in flow, so the
server only completes a login when at least one of the signed-in user's Schwab
accounts appears in `ALLOWED_SCHWAB_ACCOUNTS`. The value is a comma-separated
list of SHA-256 hex digests of full account numbers, so the account numbers
themselves are never stored in configuration.

Compute a hash locally:

```bash
printf '%s' 12345678 | shasum -a 256   # replace with your full account number
```

Alternatively, sign in once with the secret unset; the rejected login logs the
hashes, which you can copy from `npx wrangler tail`. Hashes are matched
case-insensitively. Then set the secret:

```bash
npx wrangler secret put ALLOWED_SCHWAB_ACCOUNTS  # e.g. hash1,hash2
```

### GitHub Actions Deployment

For automated deployments, add these GitHub repository secrets:

1. **`CLOUDFLARE_API_TOKEN`**: Your Cloudflare API token
2. **`OAUTH_KV_ID`**: Your KV namespace ID

The workflow handles validation and deployment when pushing to `main`.
Cloudflare secrets must still be set via `wrangler secret`.

### Testing with Inspector

Test your deployment using the MCP Inspector:

```bash
npx @modelcontextprotocol/inspector@latest
```

Enter `https://schwab-mcp.<your-subdomain>.workers.dev/mcp` and connect. You'll
be prompted to authenticate with Schwab.

## Usage

### Connecting Claude

#### Option 1: Custom Connector (Recommended)

Add the server to your Claude account as a custom connector. No local software
is needed, and the connector is available in Claude Desktop, claude.ai, and the
mobile apps.

1. In Claude, go to **Customize > Connectors**
2. Click **+ Add**, then **Add custom connector**
3. Enter the MCP Server URL:
   `https://schwab-mcp.<your-subdomain>.workers.dev/mcp`
4. Name the connector "Schwab"
5. Under **Sign-in method**, choose **OAuth**, then **Automatic registration
   (DCR)**
6. Click **Add**, then **Connect** to start the Schwab sign-in flow

Custom connectors are available on all Claude plans (Free plans are limited to
one). On Team and Enterprise plans, an owner must first add the connector under
**Organization settings > Connectors**. Claude reaches the connector from
Anthropic's servers rather than your computer, so the URL must be publicly
reachable; a `localhost` development server will not work here.

#### Option 2: Claude Desktop Configuration File

`claude_desktop_config.json` only supports local servers that Claude Desktop
launches itself, so a remote URL cannot be added there directly. Use
[`mcp-remote`](https://www.npmjs.com/package/mcp-remote) to bridge to the
server. This is useful for testing a local development server.

Open the file from **Settings > Developer > Edit Config** and add:

```json
{
	"mcpServers": {
		"schwab": {
			"command": "npx",
			"args": [
				"-y",
				"mcp-remote",
				"https://schwab-mcp.<your-subdomain>.workers.dev/mcp"
			]
		}
	}
}
```

Restart Claude Desktop. When you first use a Schwab tool, a browser window will
open for authentication.

#### Other MCP Clients

Most other clients connect to remote servers directly from a URL, with no bridge
needed, and handle the Schwab sign-in themselves.

**Cursor** (`~/.cursor/mcp.json`, or `.cursor/mcp.json` in a project):

```json
{
	"mcpServers": {
		"schwab": {
			"url": "https://schwab-mcp.<your-subdomain>.workers.dev/mcp"
		}
	}
}
```

**Claude Code**:

```bash
claude mcp add --transport http schwab https://schwab-mcp.<your-subdomain>.workers.dev/mcp
```

**VS Code** (`.vscode/mcp.json`):

```json
{
	"servers": {
		"schwab": {
			"type": "http",
			"url": "https://schwab-mcp.<your-subdomain>.workers.dev/mcp"
		}
	}
}
```

### Example Commands

Once connected, you can ask Claude to:

- "Show me my Schwab account balances"
- "Get a quote for AAPL"
- "What are today's market movers in the $SPX?"
- "Show me the options chain for TSLA"
- "Get my recent transactions from the last week"

### Local Development

For local development, create a `.dev.vars` file (automatically ignored by git):

```env
SCHWAB_CLIENT_ID=your_development_app_key
SCHWAB_CLIENT_SECRET=your_development_app_secret
SCHWAB_REDIRECT_URI=http://localhost:8788/callback
COOKIE_ENCRYPTION_KEY=your_random_key_here
ALLOWED_SCHWAB_ACCOUNTS=sha256_of_account_number
LOG_LEVEL=DEBUG  # Optional: Enable debug logging
```

Run locally:

```bash
npm run dev
# Server will be available at http://localhost:8788
```

Connect to `http://localhost:8788/mcp` using the MCP Inspector for testing.

## Architecture

### Technology Stack

- **Runtime**: Cloudflare Workers (stateless Streamable HTTP on `/mcp`)
- **Authentication**: OAuth 2.0 with PKCE via
  `@cloudflare/workers-oauth-provider`
- **API Client**: `@sudowealth/schwab-api` for type-safe Schwab API access
- **MCP Framework**: `@modelcontextprotocol/sdk` with `agents`
  `createMcpHandler`
- **State Management**: KV storage for Schwab OAuth tokens

### Security Features

1. **OAuth 2.0 with PKCE**: Secure authentication flow preventing authorization
   code interception
2. **Account Allowlist**: Sign-in is rejected unless one of the user's Schwab
   accounts matches a hash in `ALLOWED_SCHWAB_ACCOUNTS`; a rejected login never
   touches the stored token
3. **Enhanced Token Management**:
   - A single shared Schwab token in KV, used by every connected MCP client.
     Schwab keeps only one valid refresh token per app and account, so
     per-client tokens would invalidate each other
   - Automatic access token refresh (5 minutes before expiration)
   - 31-day token persistence with TTL
4. **Session Expiry Handling**: Schwab refresh tokens expire 7 days after
   sign-in. When Schwab rejects the refresh token, the server revokes the MCP
   client's grant and returns `401`, so the client starts a fresh sign-in
   instead of retrying a dead session. Transient failures (network errors,
   `429`, `5xx`) do not trigger this
5. **Account Scrubbing**: Sensitive account identifiers are automatically
   replaced with display names
6. **State Security**: HMAC-SHA256 signatures for state parameter integrity
7. **Cookie Encryption**: Client approval state encrypted with AES-256
8. **Secret Redaction**: Automatic masking of sensitive data in logs

## Development

### Available Scripts

```bash
npm run dev          # Start development server on port 8788
npm run deploy       # Deploy to Cloudflare Workers
npm run typecheck    # Run TypeScript type checking
npm run lint         # Run ESLint with automatic fixes
npm run format       # Format code with Prettier
npm run validate     # Run typecheck and lint together
```

### Debugging

The server includes comprehensive logging with configurable levels:

- **Development**: Terminal output with colored logs
- **Production**: Cloudflare dashboard → Workers → Logs
- **Log Levels**: DEBUG, INFO, WARN, ERROR (set via LOG_LEVEL env var)

Enable debug logging to see detailed OAuth flow and API interactions:

```bash
# For local development
echo "LOG_LEVEL=DEBUG" >> .dev.vars

# For production
npx wrangler secret put LOG_LEVEL --secret="DEBUG"
```

### Error Handling

The server implements robust error handling with specific error types:

- **Authentication Errors (401)**: Prompt for re-authentication
- **Client Errors (400)**: Invalid parameters, missing data
- **Server Errors (500)**: API failures, configuration issues
- **Network Errors (503)**: Automatic retry with backoff
- All errors include request IDs for Schwab API troubleshooting

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

MIT

## Troubleshooting

### Common Issues

1. **"KV namespace not found" error**

   - Ensure you created the KV namespace and updated `wrangler.jsonc`
   - Run `npx wrangler kv namespace list` to verify

2. **Authentication failures**

   - Verify your redirect URI matches exactly in Schwab app settings
   - Check that all secrets are set correctly with `npx wrangler secret list`
   - Enable debug logging to see detailed OAuth flow

3. **"This Schwab account is not authorized to use this server" (403)**

   - `ALLOWED_SCHWAB_ACCOUNTS` is unset or none of your account hashes match
   - Run `npx wrangler tail`, sign in again, and copy the logged `accountHashes`
     into the secret

4. **"Schwab session expired. Sign in again." (401)**

   - Expected about every 7 days; Schwab refresh tokens cannot be renewed
   - Reconnect the MCP client to sign in to Schwab again

5. **Token refresh issues**
   - The server automatically refreshes access tokens 5 minutes before
     expiration
   - All clients share one token stored under the `token:shared` key. Tokens
     saved by older versions under per-client keys are not read, so sign in once
     after upgrading
   - Check KV namespace for stored tokens:
     `npx wrangler kv key list --namespace-id=<your-id>`

## Recent Updates

- **Account allowlist**: Sign-in is limited to accounts listed (as SHA-256
  hashes) in `ALLOWED_SCHWAB_ACCOUNTS`.
- **Shared Schwab token**: All MCP clients use one stored token, so signing in
  from a second client no longer invalidates the first.
- **Expired session recovery**: When the 7-day Schwab session ends, the MCP
  grant is revoked so clients are prompted to sign in again.
- **`getAccount` positions**: The `fields` option is now sent to Schwab, so
  `fields: "positions"` returns holdings.
- **Stateless `/mcp` transport**: Streamable HTTP via `agents` — no Durable
  Object sessions (legacy `/sse` removed to stop idle DO compute billing).
- **Enhanced Token Management**: Centralized KV token store prevents token
  divergence
- **Improved Security**: HMAC-SHA256 state validation and automatic secret
  redaction
- **Better Error Handling**: Structured error types with Schwab API error
  mapping
- **Configurable Logging**: Debug mode for troubleshooting OAuth and API issues

## Acknowledgments

- Built with [Cloudflare Workers](https://workers.cloudflare.com/)
- Uses [Model Context Protocol](https://modelcontextprotocol.io/)
- Powered by
  [@sudowealth/schwab-api](https://www.npmjs.com/package/@sudowealth/schwab-api)
