/**
 * The gateway's single upload entry point: any file in, a statement import or a stored document out.
 */

import { GATEWAY_BASE_URL } from '@/lib/gateway-url'
import { scopeHeaders } from '@/lib/workspace'
import type { UploadJob } from '@/lib/types/documents'

export type TreatAs = 'auto' | 'statement' | 'document'

export async function startUpload(file: File, options: { accountId?: number; treatAs?: TreatAs } = {}): Promise<string> {
  const form = new FormData()
  form.append('file', file)
  if (options.accountId !== undefined) form.append('account_id', String(options.accountId))
  form.append('treat_as', options.treatAs ?? 'auto')
  const res = await fetch(`${GATEWAY_BASE_URL}/uploads`, { method: 'POST', headers: scopeHeaders(), body: form })
  if (!res.ok) {
    const body = await res.json().catch(() => null)
    throw new Error(body?.detail ?? `Upload failed (HTTP ${res.status})`)
  }
  const { job_id } = await res.json()
  return job_id as string
}

export async function readUploadJob(jobId: string): Promise<UploadJob | null> {
  const res = await fetch(`${GATEWAY_BASE_URL}/uploads/jobs/${jobId}`, { headers: scopeHeaders() })
  if (!res.ok) return null
  return (await res.json()) as UploadJob
}
