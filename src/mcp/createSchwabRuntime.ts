import {
	createApiClient,
	sanitizeKeyForLog,
	type SchwabApiClient,
	type EnhancedTokenManager,
	type SchwabApiLogger,
	type TokenData,
} from '@sudowealth/schwab-api'
import { type ValidatedEnv } from '../../types/env'
import { initializeSchwabAuthClient } from '../auth'
import { getConfig } from '../config'
import { ENVIRONMENTS, LOGGER_CONTEXTS } from '../shared/constants'
import { makeKvTokenStore, type TokenIdentifiers } from '../shared/kvTokenStore'
import { logger, buildLogger, type PinoLogLevel } from '../shared/log'
import { logOnlyInDevelopment } from '../shared/secureLogger'
import { type McpAuthProps } from './types'

export type SchwabRuntime = {
	client: SchwabApiClient
	tokenManager: EnhancedTokenManager
	validatedConfig: ValidatedEnv
	props: McpAuthProps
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

	const getTokenIds = (): TokenIdentifiers => ({
		schwabUserId: resolvedProps.schwabUserId,
		clientId: resolvedProps.clientId,
	})

	logOnlyInDevelopment(mcpLogger, 'debug', 'Token identifiers', {
		hasSchwabUserId: !!resolvedProps.schwabUserId,
		hasClientId: !!resolvedProps.clientId,
		expectedKeyPrefix: sanitizeKeyForLog(kvToken.kvKey(getTokenIds())),
	})

	const saveTokenForETM = async (tokenSet: TokenData) => {
		await kvToken.save(getTokenIds(), tokenSet)
		mcpLogger.debug('ETM: Token save to KV complete', {
			keyPrefix: sanitizeKeyForLog(kvToken.kvKey(getTokenIds())),
		})
	}

	const loadTokenForETM = async (): Promise<TokenData | null> => {
		const tokenIds = getTokenIds()
		mcpLogger.debug('ETM: Attempting to load token', {
			hasSchwabUserId: !!tokenIds.schwabUserId,
			hasClientId: !!tokenIds.clientId,
			expectedKeyPrefix: sanitizeKeyForLog(kvToken.kvKey(tokenIds)),
		})

		const tokenData = await kvToken.load(tokenIds)
		mcpLogger.debug('ETM: Token load from KV complete', {
			keyPrefix: sanitizeKeyForLog(kvToken.kvKey(tokenIds)),
		})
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

	const etmInitSuccess = tokenManager.initialize()
	mcpLogger.debug('ETM initialization complete', { success: etmInitSuccess })

	if (resolvedProps.schwabUserId && resolvedProps.clientId) {
		await kvToken.migrateIfNeeded(
			{ clientId: resolvedProps.clientId },
			{ schwabUserId: resolvedProps.schwabUserId },
		)
	}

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
	}
}
