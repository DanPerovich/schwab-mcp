import {
	createApiClient,
	sanitizeKeyForLog,
	SchwabAuthError,
	type SchwabApiClient,
	type EnhancedTokenManager,
	type SchwabApiLogger,
	type TokenData,
} from '@sudowealth/schwab-api'
import { type ValidatedEnv } from '../../types/env'
import { initializeSchwabAuthClient } from '../auth'
import { getConfig } from '../config'
import { ENVIRONMENTS, LOGGER_CONTEXTS } from '../shared/constants'
import { makeKvTokenStore, SHARED_TOKEN_IDS } from '../shared/kvTokenStore'
import { logger, buildLogger, type PinoLogLevel } from '../shared/log'
import { logOnlyInDevelopment } from '../shared/secureLogger'
import { type McpAuthProps } from './types'

export type SchwabRuntime = {
	client: SchwabApiClient
	tokenManager: EnhancedTokenManager
	validatedConfig: ValidatedEnv
	props: McpAuthProps
	/** False when the Schwab refresh token is missing or rejected */
	schwabSessionActive: boolean
}

/**
 * Build a Schwab API client + token manager from Worker env and OAuth props.
 * Safe to call per-request on the stateless /mcp path.
 */
export async function createSchwabRuntime(
	env: Env,
	props: McpAuthProps,
	logContext: string = LOGGER_CONTEXTS.MCP_STATELESS,
): Promise<SchwabRuntime> {
	const mcpLogger = logger.child(logContext)
	const validatedConfig = getConfig(env)

	const logLevel = validatedConfig.LOG_LEVEL as PinoLogLevel
	Object.assign(logger, buildLogger(logLevel))

	const redirectUri = validatedConfig.SCHWAB_REDIRECT_URI
	const kvToken = makeKvTokenStore(validatedConfig.OAUTH_KV)

	const resolvedProps: McpAuthProps = {
		...props,
		clientId: props.clientId ?? validatedConfig.SCHWAB_CLIENT_ID,
	}

	const tokenKey = sanitizeKeyForLog(kvToken.kvKey(SHARED_TOKEN_IDS))

	logOnlyInDevelopment(mcpLogger, 'debug', 'Token identifiers', {
		hasSchwabUserId: !!resolvedProps.schwabUserId,
		hasClientId: !!resolvedProps.clientId,
		expectedKeyPrefix: tokenKey,
	})

	const saveTokenForETM = async (tokenSet: TokenData) => {
		await kvToken.save(SHARED_TOKEN_IDS, tokenSet)
		mcpLogger.debug('ETM: Token save to KV complete', { keyPrefix: tokenKey })
	}

	const loadTokenForETM = async (): Promise<TokenData | null> => {
		mcpLogger.debug('ETM: Attempting to load token', {
			expectedKeyPrefix: tokenKey,
		})
		const tokenData = await kvToken.load(SHARED_TOKEN_IDS)
		mcpLogger.debug('ETM: Token load from KV complete', { keyPrefix: tokenKey })
		return tokenData
	}

	const tokenManager = initializeSchwabAuthClient(
		validatedConfig,
		redirectUri,
		loadTokenForETM,
		saveTokenForETM,
	)

	const mcpApiLogger: SchwabApiLogger = {
		debug: (message: string, ...args: any[]) =>
			mcpLogger.debug(message, args.length > 0 ? args[0] : undefined),
		info: (message: string, ...args: any[]) =>
			mcpLogger.info(message, args.length > 0 ? args[0] : undefined),
		warn: (message: string, ...args: any[]) =>
			mcpLogger.warn(message, args.length > 0 ? args[0] : undefined),
		error: (message: string, ...args: any[]) =>
			mcpLogger.error(message, args.length > 0 ? args[0] : undefined),
	}

	const schwabSessionActive = await hasUsableSchwabSession(
		tokenManager,
		loadTokenForETM,
	)
	mcpLogger.debug('Schwab session check complete', { schwabSessionActive })

	const client = createApiClient({
		config: {
			environment: ENVIRONMENTS.PRODUCTION,
			logger: mcpApiLogger,
			enableLogging: true,
			logLevel:
				validatedConfig.ENVIRONMENT === 'production' ? 'error' : 'debug',
		},
		auth: tokenManager,
	})

	return {
		client,
		tokenManager,
		validatedConfig,
		props: resolvedProps,
		schwabSessionActive,
	}
}

/**
 * Schwab refresh tokens expire 7 days after login and cannot be renewed, so
 * a rejected refresh means the user must sign in to Schwab again. Transient
 * failures (network, 5xx, 429) are not treated as an expired session.
 */
async function hasUsableSchwabSession(
	tokenManager: EnhancedTokenManager,
	loadToken: () => Promise<TokenData | null>,
): Promise<boolean> {
	if (await tokenManager.getTokenData()) return true

	const stored = await loadToken()
	if (!stored?.refreshToken) return false

	try {
		await tokenManager.refreshIfNeeded({
			refreshToken: stored.refreshToken,
			force: true,
		})
		return true
	} catch (error) {
		const rejected =
			error instanceof SchwabAuthError &&
			(error.status === 400 || error.status === 401)
		if (rejected) {
			logger.warn('Schwab rejected the refresh token', {
				status: error.status,
				code: error.code,
				message: error.message,
			})
		}
		return !rejected
	}
}
