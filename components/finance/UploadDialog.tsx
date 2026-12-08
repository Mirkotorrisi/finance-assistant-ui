'use client'

/**
 * One upload for everything. The gateway reads the file and decides: a bank statement is imported as transactions
 * (it asks for the account first), anything else is read by the model and filed under Documents. The dialog is
 * the same in the top bar and behind the paperclip of the chat; the chat passes `onComplete` to tell the assistant
 * what arrived.
 */

import { type ReactNode, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { AlertCircle, CheckCircle, FileText, Paperclip, Upload } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { useTranslation } from '@/lib/i18n'
import { accountsService } from '@/lib/services/accounts.service'
import { readUploadJob, startUpload, type TreatAs } from '@/lib/services/uploads.service'
import { isDocumentResult, isStatementResult, kindLabel, uploadProgress } from '@/lib/documents'
import type { Account } from '@/lib/types/account'
import type { UploadJob } from '@/lib/types/documents'
import { getLastAccountId, setLastAccountId } from '@/lib/workspace'

type UploadState = 'idle' | 'uploading' | 'processing' | 'needs_account' | 'success' | 'error'

const NEW_ACCOUNT = 'new'
const ACCEPT = '.pdf,.csv,.xls,.xlsx,.txt,.md,.docx,.html'

interface UploadDialogProps {
  /** Replaces the default top-bar button. */
  trigger?: ReactNode
  /** Controlled mode (the chat opens it from the paperclip). */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** Called once a job finished (statement imported or document filed). */
  onComplete?: (job: UploadJob) => void
}

export function UploadDialog({ trigger, open: controlledOpen, onOpenChange, onComplete }: UploadDialogProps) {
  const { t } = useTranslation()
  const [internalOpen, setInternalOpen] = useState(false)
  const open = controlledOpen ?? internalOpen
  const setOpen = (next: boolean) => {
    setInternalOpen(next)
    onOpenChange?.(next)
  }

  const [state, setState] = useState<UploadState>('idle')
  const [file, setFile] = useState<File | null>(null)
  const [job, setJob] = useState<UploadJob | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const [accounts, setAccounts] = useState<Account[]>([])
  const [accountId, setAccountId] = useState<string>('')
  const [newAccountName, setNewAccountName] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => () => stopPolling(), [])

  // the accounts are needed only when a statement shows up; load them then, preselecting the one used last
  useEffect(() => {
    if (state !== 'needs_account') return
    let cancelled = false
    accountsService
      .list()
      .then((list) => {
        if (cancelled) return
        setAccounts(list)
        const last = getLastAccountId()
        const preferred = list.find((a) => a.id === last) ?? (list.length === 1 ? list[0] : undefined)
        setAccountId(preferred ? String(preferred.id) : list.length === 0 ? NEW_ACCOUNT : '')
      })
      .catch(() => {
        if (!cancelled) setAccountId(NEW_ACCOUNT)
      })
    return () => {
      cancelled = true
    }
  }, [state])

  function stopPolling() {
    if (pollRef.current) {
      clearInterval(pollRef.current)
      pollRef.current = null
    }
  }

  function startPolling(jobId: string) {
    stopPolling()
    pollRef.current = setInterval(async () => {
      try {
        const next = await readUploadJob(jobId)
        if (!next) return
        setJob(next)
        if (next.status === 'complete') {
          stopPolling()
          setState('success')
          window.dispatchEvent(new Event(next.mode === 'statement' ? 'transactions-updated' : 'documents-updated'))
          onComplete?.(next)
        } else if (next.status === 'needs_account') {
          stopPolling()
          setState('needs_account')
        } else if (next.status === 'error') {
          stopPolling()
          setError(next.error ?? t('upload.processingFailed'))
          setState('error')
        }
      } catch {
        // network hiccup: keep polling
      }
    }, 1200)
  }

  async function resolveAccountId(): Promise<number | null> {
    if (accountId === NEW_ACCOUNT) {
      const name = newAccountName.trim()
      if (!name) return null
      const created = await accountsService.create({ name, account_type: 'checking' })
      setAccounts((prev) => [...prev, created])
      setAccountId(String(created.id))
      setNewAccountName('')
      return created.id
    }
    return accountId ? Number(accountId) : null
  }

  async function submit(treatAs: TreatAs, withAccount = false) {
    if (!file) return
    setError(null)
    setState('uploading')
    try {
      let resolved: number | undefined
      if (withAccount) {
        const id = await resolveAccountId()
        if (id === null) throw new Error(t('upload.noAccountSelected'))
        setLastAccountId(id)
        resolved = id
      }
      const jobId = await startUpload(file, { accountId: resolved, treatAs })
      setJob({ status: 'processing', mode: null, step: 'queued' })
      setState('processing')
      startPolling(jobId)
    } catch (err) {
      setError(err instanceof Error ? err.message : t('upload.uploadFailed'))
      setState('error')
    }
  }

  function pick(selected: File | null) {
    setFile(selected)
    setState('idle')
    setJob(null)
    setError(null)
  }

  function reset() {
    stopPolling()
    pick(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  function handleOpenChange(next: boolean) {
    setOpen(next)
    if (!next) reset()
  }

  const busy = state === 'uploading' || state === 'processing'
  const progress = uploadProgress(job, state === 'uploading')
  const stepLabel = job?.step ? t(`upload.steps.${job.step}`) || t('upload.processing') : t('upload.uploading')
  const result = job?.result
  const documentResult = state === 'success' && isDocumentResult(result) ? result : null
  const statementResult = state === 'success' && isStatementResult(result) ? result : null

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {controlledOpen === undefined && (
        <DialogTrigger asChild>
          {trigger ?? (
            <Button size="sm" className="gap-2" aria-label={t('upload.button')}>
              <Upload className="h-4 w-4" />
              <span className="hidden md:inline">{t('upload.button')}</span>
            </Button>
          )}
        </DialogTrigger>
      )}

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('upload.title')}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">{t('upload.description')}</p>

          {/* Drop zone / file picker */}
          <button
            type="button"
            className={`w-full rounded-lg border-2 border-dashed p-8 text-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${dragging ? 'border-primary bg-primary/5' : 'hover:border-primary'}`}
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault()
              if (!busy) setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragging(false)
              if (busy) return
              const dropped = e.dataTransfer.files?.[0]
              if (dropped) pick(dropped)
            }}
            disabled={busy}
          >
            <FileText className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
            {file ? (
              <>
                <p className="text-sm font-medium">{file.name}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {(file.size / 1024).toFixed(0)} {t('upload.clickToChange')}
                </p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">{t('upload.selectFile')}</p>
            )}
            <input ref={inputRef} type="file" accept={ACCEPT} className="hidden" onChange={(e) => pick(e.target.files?.[0] ?? null)} />
          </button>

          {/* Progress */}
          {busy && (
            <div className="space-y-2">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>{stepLabel}</span>
                {job?.step === 'parsing' && (job.total_chunks ?? 0) > 0 && (
                  <span>
                    {job.completed_chunks}/{job.total_chunks} {t('upload.chunk')}
                  </span>
                )}
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                <div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${progress}%` }} />
              </div>
            </div>
          )}

          {/* A statement: pick the account, or insist it is a document */}
          {state === 'needs_account' && (
            <div className="space-y-3 rounded-lg border border-info/30 bg-info/10 p-4">
              <div>
                <p className="font-medium text-info">{t('upload.needsAccount')}</p>
                {job?.detected?.reason && (
                  <p className="mt-0.5 text-xs text-muted-foreground">{t('upload.detectedAs', { what: job.detected.title ?? job.detected.reason })}</p>
                )}
                <p className="mt-1 text-sm text-muted-foreground">{t('upload.needsAccountHelp')}</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="upload-account">{t('upload.account')}</Label>
                <Select id="upload-account" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                  <option value="" disabled>
                    {t('upload.noAccountSelected')}
                  </option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                  <option value={NEW_ACCOUNT}>{t('upload.newAccount')}</option>
                </Select>
                {accountId === NEW_ACCOUNT && (
                  <Input value={newAccountName} onChange={(e) => setNewAccountName(e.target.value)} placeholder={t('upload.newAccountName')} />
                )}
                <p className="text-xs text-muted-foreground">{t('upload.accountHelp')}</p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                  className="flex-1"
                  onClick={() => submit('statement', true)}
                  disabled={!accountId || (accountId === NEW_ACCOUNT && !newAccountName.trim())}
                >
                  {t('upload.importStatement')}
                </Button>
                <Button variant="outline" className="flex-1" onClick={() => submit('document')}>
                  {t('upload.saveAsDocument')}
                </Button>
              </div>
            </div>
          )}

          {/* Statement imported */}
          {statementResult && (
            <div className="rounded-lg border border-positive/25 bg-positive/10 p-4">
              <div className="mb-2 flex items-center gap-2">
                <CheckCircle className="h-4 w-4 shrink-0 text-positive" />
                <span className="font-medium text-positive">
                  {statementResult.status === 'partial'
                    ? t('upload.partialImport', { pages: (statementResult.failed_chunks ?? []).join(', ') })
                    : t('upload.importSuccess')}
                </span>
              </div>
              <ul className="ml-6 list-disc space-y-0.5 text-sm text-positive">
                <li>{t('upload.transactionsFound', { n: statementResult.transactions_processed })}</li>
                <li>{t('upload.transactionsAdded', { n: statementResult.transactions_added })}</li>
                {statementResult.transactions_skipped > 0 && <li>{t('upload.duplicatesSkipped', { n: statementResult.transactions_skipped })}</li>}
                {(statementResult.transfers_detected ?? 0) > 0 && <li>{t('upload.transfersDetected', { n: statementResult.transfers_detected ?? 0 })}</li>}
                {statementResult.duplicate_file && <li>{t('upload.duplicateFile')}</li>}
                {(statementResult.needs_review ?? 0) > 0 && (
                  <li>
                    {t('upload.needsReview', { n: statementResult.needs_review ?? 0 })}{' '}
                    <Link href="/review" className="font-medium underline" onClick={() => setOpen(false)}>
                      {t('upload.goToReview')}
                    </Link>
                  </li>
                )}
              </ul>
            </div>
          )}

          {/* Document filed */}
          {documentResult && (
            <div className="rounded-lg border border-positive/25 bg-positive/10 p-4">
              <div className="mb-2 flex items-center gap-2">
                <CheckCircle className="h-4 w-4 shrink-0 text-positive" />
                <span className="font-medium text-positive">{t('upload.documentSaved')}</span>
                <Badge variant="secondary" className="ml-auto">
                  {kindLabel(documentResult.document.kind)}
                </Badge>
              </div>
              <p className="text-sm font-medium">{documentResult.document.title}</p>
              {documentResult.document.summary && <p className="mt-1 text-sm text-muted-foreground">{documentResult.document.summary}</p>}
              {documentResult.duplicate && <p className="mt-2 text-xs text-muted-foreground">{t('upload.documentDuplicate')}</p>}
              {documentResult.document.status === 'failed' && <p className="mt-2 text-xs text-warning">{t('upload.documentUnread')}</p>}
              {documentResult.linked_transactions > 0 && (
                <p className="mt-2 text-xs text-muted-foreground">{t('upload.linkedTransactions', { n: documentResult.linked_transactions })}</p>
              )}
              <Link href={`/documents?doc=${documentResult.document.id}`} className="mt-2 inline-block text-sm font-medium underline" onClick={() => setOpen(false)}>
                {t('upload.openDocument')}
              </Link>
            </div>
          )}

          {/* Error */}
          {state === 'error' && error && (
            <div className="flex items-start gap-2 rounded-lg border border-destructive/25 bg-destructive/10 p-4">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
              <p className="text-sm text-destructive">{error}</p>
            </div>
          )}

          {/* Actions */}
          {state !== 'needs_account' && (
            <div className="flex gap-2">
              {state === 'success' ? (
                <>
                  <Button variant="outline" className="flex-1" onClick={reset}>
                    {t('upload.uploadAnother')}
                  </Button>
                  <Button className="flex-1" onClick={() => handleOpenChange(false)}>
                    {t('common.done')}
                  </Button>
                </>
              ) : (
                <>
                  <Button variant="outline" className="flex-1" onClick={() => handleOpenChange(false)} disabled={busy}>
                    {t('upload.cancel')}
                  </Button>
                  <Button className="flex-1" onClick={() => submit('auto')} disabled={!file || busy}>
                    {busy ? t('upload.processing') : t('upload.upload')}
                  </Button>
                </>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

/** The paperclip of the chat composer: opens the same dialog. */
export function AttachButton({ onComplete, disabled }: { onComplete?: (job: UploadJob) => void; disabled?: boolean }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="h-12 w-12 shrink-0 rounded-xl"
        aria-label={t('upload.attach')}
        title={t('upload.attach')}
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        <Paperclip className="h-4 w-4" />
      </Button>
      <UploadDialog open={open} onOpenChange={setOpen} onComplete={onComplete} />
    </>
  )
}
