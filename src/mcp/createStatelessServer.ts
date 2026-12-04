import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { APP_NAME } from '../shared/constants'
import { type SchwabRuntime } from './createSchwabRuntime'
import { registerSchwabTools } from './registerTools'

/**
 * Build a fresh McpServer for one Streamable HTTP request.
 * createMcpHandler requires a new server instance per request.
 */
export function createStatelessMcpServer(runtime: SchwabRuntime): McpServer {
	const server = new McpServer({
		name: APP_NAME,
		version: '0.1.0',
	})

	registerSchwabTools(server, runtime)
	return server
}
