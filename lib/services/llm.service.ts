import { GATEWAY_BASE_URL as LLM_BASE_URL } from '@/lib/gateway-url'

export const llmService = {
  async searchTransaction(description: string): Promise<string> {
    const res = await fetch(`${LLM_BASE_URL}/search-transaction`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ description }),
    })
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      throw new Error(
        typeof body?.detail === 'string' ? body.detail : `HTTP ${res.status}`,
      )
    }
    const data = await res.json()
    return data.result as string
  },
}
