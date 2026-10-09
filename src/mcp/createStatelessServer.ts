import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { APP_NAME, LOGGER_CONTEXTS } from '../shared/constants'
import { createSchwabRuntime } from './createSchwabRuntime'
import { registerSchwabTools } from './registerTools'
import { type McpAuthProps } from './types'

/**
 * Build a fresh McpServer for one Streamable HTTP request.
 * createMcpHandler requires a new server instance per request.
 */
export async function createStatelessMcpServer(
	env: Env,
	props: McpAuthProps,
): Promise<McpServer> {
	const server = new McpServer({
		name: APP_NAME,
		version: '0.1.0',
	})

	const runtime = await createSchwabRuntime(
		env,
		props,
		LOGGER_CONTEXTS.MCP_STATELESS,
	)
	registerSchwabTools(server, runtime)
	return server
}
