import { type McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { APP_SERVER_NAME, CONTENT_TYPES, TOOL_NAMES } from '../shared/constants'
import { createTool, toolError, toolSuccess } from '../shared/toolBuilder'
import { allToolSpecs, type ToolSpec } from '../tools'
import { type SchwabRuntime } from './createSchwabRuntime'

/** Register status + Schwab tool specs on an MCP server. */
export function registerSchwabTools(
	server: McpServer,
	runtime: SchwabRuntime,
): void {
	server.tool(
		TOOL_NAMES.STATUS,
		'Check Schwab MCP server status',
		{},
		async () => ({
			content: [
				{
					type: CONTENT_TYPES.TEXT,
					text: `${APP_SERVER_NAME} is running. Use tool discovery to see all available tools.`,
				},
			],
		}),
	)

	allToolSpecs.forEach((spec: ToolSpec<any>) => {
		createTool(runtime.client, server, {
			name: spec.name,
			description: spec.description,
			schema: spec.schema,
			handler: async (params, c) => {
				try {
					const data = await spec.call(c, params, {
						getAccessToken: () => runtime.tokenManager.getAccessToken(),
					})
					return toolSuccess({
						data,
						source: spec.name,
						message: `Successfully executed ${spec.name}`,
					})
				} catch (error) {
					return toolError(error, { source: spec.name })
				}
			},
		})
	})
}
