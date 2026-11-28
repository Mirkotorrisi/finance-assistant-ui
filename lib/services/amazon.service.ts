import { GATEWAY_BASE_URL as LLM_API_BASE_URL } from '@/lib/gateway-url'
import { scopeHeaders } from '@/lib/workspace'
import type { AmazonJobStatus, AmazonUploadJobResponse } from '@/lib/types/amazon'

export const amazonService = {
  async upload(file: File): Promise<AmazonUploadJobResponse> {
    const formData = new FormData()
    formData.append('file', file)

    const res = await fetch(`${LLM_API_BASE_URL}/amazon/upload`, {
      method: 'POST',
      headers: scopeHeaders(),
      body: formData,
    })

    if (!res.ok) {
      const body = await res.json().catch(() => null)
      throw new Error(body?.detail ?? `Upload failed (HTTP ${res.status})`)
    }

    return res.json()
  },

  async getJobStatus(jobId: string): Promise<AmazonJobStatus> {
    const res = await fetch(`${LLM_API_BASE_URL}/amazon/jobs/${jobId}`)
    if (!res.ok) {
      throw new Error(`Failed to fetch job status (HTTP ${res.status})`)
    }
    return res.json()
  },
}
