/**
 * Health service – the API's /health endpoint, reached as /api/health through the proxy (next.config.mjs).
 */

import { get } from './http'

export interface HealthResponse {
  status: string
}

export const healthService = {
  /** GET /api/health (proxied to the API's /health) */
  check(): Promise<HealthResponse> {
    return get<HealthResponse>('/api/health')
  },
}
