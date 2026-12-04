/**
 * Application Constants
 */
export const APP_NAME = 'Schwab MCP' as const
export const APP_SERVER_NAME = 'Schwab MCP Server' as const

/**
 * Cookie Constants
 */
export const COOKIE_NAMES = {
	APPROVED_CLIENTS: 'mcp-approved-clients',
} as const

/**
 * HTTP Header Constants
 */
export const HTTP_HEADERS = {
	COOKIE: 'Cookie',
	SET_COOKIE: 'Set-Cookie',
} as const

/**
 * Logger Context Names
 */
export const LOGGER_CONTEXTS = {
	MCP_STATELESS: 'mcp-stateless',
	OAUTH_HANDLER: 'oauth-handler',
	COOKIES: 'cookies',
	AUTH_CLIENT: 'auth-client',
	STATE_UTILS: 'state-utils',
	KV_TOKEN_STORE: 'kv-token-store',
} as const

/**
 * API Endpoints
 */
export const API_ENDPOINTS = {
	/** Streamable HTTP MCP endpoint (stateless Worker) */
	MCP: '/mcp',
	AUTHORIZE: '/authorize',
	TOKEN: '/token',
	CALLBACK: '/callback',
	REGISTER: '/register',
} as const

/**
 * Tool Names
 */
export const TOOL_NAMES = {
	STATUS: 'status',
} as const

/**
 * Environment Constants
 */
export const ENVIRONMENTS = {
	PRODUCTION: 'PRODUCTION',
} as const

/**
 * Content Types
 */
export const CONTENT_TYPES = {
	TEXT: 'text',
} as const

/**
 * KV Token Store Constants
 */
export const TOKEN_KEY_PREFIX = 'token:' as const
/**
 * Schwab keeps only one valid refresh token per app and account, so every MCP
 * client must share a single token rather than storing one per login.
 */
export const SHARED_TOKEN_ID = 'shared' as const
export const TTL_31_DAYS = 31 * 24 * 60 * 60
