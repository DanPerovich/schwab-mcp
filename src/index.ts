import OAuthProvider from '@cloudflare/workers-oauth-provider'
import { SchwabHandler } from './auth'
import { statelessMcpHandler } from './mcp'
import { API_ENDPOINTS } from './shared/constants'

export default new OAuthProvider({
	apiRoute: API_ENDPOINTS.MCP,
	apiHandler: statelessMcpHandler as any,
	defaultHandler: SchwabHandler as any,
	authorizeEndpoint: API_ENDPOINTS.AUTHORIZE,
	tokenEndpoint: API_ENDPOINTS.TOKEN,
	clientRegistrationEndpoint: API_ENDPOINTS.REGISTER,
})
