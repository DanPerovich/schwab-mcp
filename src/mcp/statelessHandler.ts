import { createMcpHandler } from 'agents/mcp'
import { API_ENDPOINTS } from '../shared/constants'
import { createStatelessMcpServer } from './createStatelessServer'
import { type McpAuthProps } from './types'

type ExecutionContextWithProps = ExecutionContext & {
	props?: McpAuthProps
}

/**
 * Stateless Streamable HTTP MCP handler (no Durable Object session).
 * Preferred endpoint: /mcp — avoids DO compute-duration billing for idle SSE.
 */
export const statelessMcpHandler = {
	async fetch(
		request: Request,
		env: Env,
		ctx: ExecutionContextWithProps,
	): Promise<Response> {
		const props: McpAuthProps = ctx.props ?? {}
		const server = await createStatelessMcpServer(env, props)
		return createMcpHandler(server, { route: API_ENDPOINTS.MCP })(
			request,
			env,
			ctx,
		)
	},
}
