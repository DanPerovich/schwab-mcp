import { type OAuthHelpers } from '@cloudflare/workers-oauth-provider'
import { createMcpHandler } from 'agents/mcp'
import { API_ENDPOINTS, LOGGER_CONTEXTS } from '../shared/constants'
import { logger } from '../shared/log'
import { createSchwabRuntime } from './createSchwabRuntime'
import { createStatelessMcpServer } from './createStatelessServer'
import { type McpAuthProps } from './types'

type ExecutionContextWithProps = ExecutionContext & {
	props?: McpAuthProps
}

type EnvWithOAuth = Env & { OAUTH_PROVIDER: OAuthHelpers }

/**
 * Stateless Streamable HTTP MCP handler (no Durable Object session).
 * Preferred endpoint: /mcp — avoids DO compute-duration billing for idle SSE.
 */
export const statelessMcpHandler = {
	async fetch(
		request: Request,
		env: EnvWithOAuth,
		ctx: ExecutionContextWithProps,
	): Promise<Response> {
		const props: McpAuthProps = ctx.props ?? {}
		const runtime = await createSchwabRuntime(
			env,
			props,
			LOGGER_CONTEXTS.MCP_STATELESS,
		)

		if (!runtime.schwabSessionActive) {
			return requireReauthorization(env, runtime.props)
		}

		const server = createStatelessMcpServer(runtime)
		return createMcpHandler(server, { route: API_ENDPOINTS.MCP })(
			request,
			env,
			ctx,
		)
	},
}

/**
 * The MCP grant outlives the Schwab session, so it must be revoked; otherwise
 * the client would just refresh its MCP token and keep hitting a dead session
 * instead of starting a new authorization flow.
 */
async function requireReauthorization(
	env: EnvWithOAuth,
	props: McpAuthProps,
): Promise<Response> {
	const userId = props.schwabUserId
	logger
		.child(LOGGER_CONTEXTS.MCP_STATELESS)
		.warn('Schwab session expired; revoking MCP grants to force sign-in', {
			hasSchwabUserId: !!userId,
		})

	if (userId) {
		const { items } = await env.OAUTH_PROVIDER.listUserGrants(userId)
		await Promise.all(
			items.map((grant) => env.OAUTH_PROVIDER.revokeGrant(grant.id, userId)),
		)
	}

	const description = 'Schwab session expired. Sign in again.'
	return new Response(
		JSON.stringify({ error: 'invalid_token', error_description: description }),
		{
			status: 401,
			headers: {
				'Content-Type': 'application/json',
				'WWW-Authenticate': `Bearer realm="OAuth", error="invalid_token", error_description="${description}"`,
			},
		},
	)
}
