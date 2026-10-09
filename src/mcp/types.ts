/**
 * OAuth props stored in the access token / grant.
 * Used to derive KV token keys. Tokens themselves live in KV.
 */
export type McpAuthProps = {
	/** Schwab user ID when available (preferred for token key) */
	schwabUserId?: string
	/** OAuth client ID (fallback for token key) */
	clientId?: string
}
