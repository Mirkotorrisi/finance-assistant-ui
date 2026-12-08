'use client'

import { Suspense, useEffect, useRef, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, frozenLeft, frozenRight, phoneHidden, tableBleed } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { AlertCircle, CheckCircle, FileText, PackageSearch } from 'lucide-react'
import { amazonService } from '@/lib/services/amazon.service'
import { categoryColor } from '@/lib/chart-colors'
import { formatCurrency, formatDateShort } from '@/lib/format'
import type { AmazonJobStatus, AmazonUploadResult } from '@/lib/types/amazon'
import { PageBody, PageHeader } from '@/components/layout/PageHeader'
import { AmazonOrdersView } from '@/components/amazon/AmazonOrdersView'
import { useTranslation } from '@/lib/i18n'
import { cn } from '@/lib/utils'

type UploadState = 'idle' | 'uploading' | 'processing' | 'success' | 'error'

const STEP_PROGRESS: Record<string, number> = {
  queued: 5,
  parsing_csv: 20,
  matching: 45,
  categorizing: 75,
  saving: 90,
}

export default function AmazonImportPage() {
  const { t } = useTranslation()
  const [state, setState] = useState<UploadState>('idle')
  const [file, setFile] = useState<File | null>(null)
  const [result, setResult] = useState<AmazonUploadResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [jobStatus, setJobStatus] = useState<AmazonJobStatus | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    return () => {
      if (pollRef.current) clearInterval(pollRef.current)
    }
  }, [])

  function stopPolling() {
    if (pollRef.current) {
      clearInterval(pollRef.current)
      pollRef.current = null
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = e.target.files?.[0] ?? null
    setFile(selected)
    setState('idle')
    setResult(null)
    setError(null)
    setJobStatus(null)
  }

  function startPolling(jobId: string) {
    pollRef.current = setInterval(async () => {
      try {
        const job = await amazonService.getJobStatus(jobId)
        setJobStatus(job)

        if (job.status === 'complete') {
          stopPolling()
          setResult(job.result ?? null)
          setState('success')
          window.dispatchEvent(new Event('transactions-updated'))
        } else if (job.status === 'error') {
          stopPolling()
          setError(job.error ?? t('amazonImport.processingFailed'))
          setState('error')
        }
      } catch {
        // network hiccup — keep polling
      }
    }, 1500)
  }

  async function handleUpload() {
    if (!file) return
    setState('uploading')
    setError(null)
    setJobStatus(null)

    try {
      const { job_id } = await amazonService.upload(file)
      setState('processing')
      startPolling(job_id)
    } catch (err) {
      setError(err instanceof Error ? err.message : t('amazonImport.uploadFailed'))
      setState('error')
    }
  }

  function handleReset() {
    stopPolling()
    setFile(null)
    setState('idle')
    setResult(null)
    setError(null)
    setJobStatus(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  const progressPercent = jobStatus?.step ? STEP_PROGRESS[jobStatus.step] ?? 0 : 0
  const stepLabel = jobStatus?.step
    ? (t(`amazonImport.steps.${jobStatus.step}`) || t('amazonImport.processing'))
    : t('amazonImport.uploading')
  const isProcessing = state === 'uploading' || state === 'processing'

  return (
    <div className="min-h-[calc(100vh-4rem)]">
      <PageHeader title={t('amazonImport.title')} subtitle={t('amazonImport.subtitle')} className="max-w-3xl" />

      <PageBody className="max-w-3xl space-y-6">
        <Suspense fallback={null}>
          <AmazonOrdersView />
        </Suspense>

        <div className="border-t border-border/60 pt-6">
          <h2 className="text-lg font-semibold tracking-tight">{t('amazonImport.csvTitle')}</h2>
        </div>

        <Card>
          <CardContent className="pt-6 space-y-4">
            <p className="text-sm text-muted-foreground">{t('amazonImport.description')}</p>

            <button
              type="button"
              className="w-full border-2 border-dashed rounded-lg p-8 text-center hover:border-primary transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              onClick={() => inputRef.current?.click()}
              disabled={isProcessing}
            >
              <FileText className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
              {file ? (
                <>
                  <p className="text-sm font-medium">{file.name}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {(file.size / 1024).toFixed(0)} {t('amazonImport.clickToChange')}
                  </p>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">{t('amazonImport.selectFile')}</p>
              )}
              <input
                ref={inputRef}
                type="file"
                accept=".csv"
                className="hidden"
                onChange={handleFileChange}
              />
            </button>

            {isProcessing && (
              <div className="space-y-2">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{stepLabel}</span>
                </div>
                <div className="h-2 w-full rounded-full bg-secondary overflow-hidden">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-500"
                    style={{ width: state === 'uploading' ? '8%' : `${progressPercent}%` }}
                  />
                </div>
              </div>
            )}

            {state === 'success' && result && (
              <div className="rounded-lg bg-positive/10 border border-positive/25 p-4">
                <div className="flex items-center gap-2 mb-2">
                  <CheckCircle className="h-4 w-4 text-positive shrink-0" />
                  <span className="font-medium text-positive">{t('amazonImport.resultTitle')}</span>
                </div>
                <ul className="text-sm text-positive space-y-0.5 ml-6 list-disc">
                  <li>{t('amazonImport.ordersParsed', { n: result.orders_parsed })}</li>
                  <li>{t('amazonImport.ordersMatched', { n: result.orders_matched })}</li>
                  <li>{t('amazonImport.transactionsUpdated', { n: result.transactions_updated })}</li>
                </ul>
              </div>
            )}

            {state === 'error' && error && (
              <div className="rounded-lg bg-destructive/10 border border-destructive/25 p-4 flex items-start gap-2">
                <AlertCircle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
                <p className="text-sm text-destructive">{error}</p>
              </div>
            )}

            <div className="flex gap-2">
              {state === 'success' ? (
                <Button variant="outline" className="flex-1" onClick={handleReset}>
                  {t('amazonImport.uploadAnother')}
                </Button>
              ) : (
                <Button className="flex-1" onClick={handleUpload} disabled={!file || isProcessing}>
                  {isProcessing ? t('amazonImport.processing') : t('amazonImport.upload')}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {result && result.updated_transactions.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>{t('amazonImport.updatedTableTitle')}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className={tableBleed}>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className={frozenLeft}>{t('amazonImport.headers.products')}</TableHead>
                      <TableHead>{t('amazonImport.headers.oldCategory')}</TableHead>
                      <TableHead>{t('amazonImport.headers.newCategory')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {result.updated_transactions.map((tx) => (
                      <TableRow key={tx.transaction_id}>
                        <TableCell className={cn(frozenLeft, 'max-w-[42vw] truncate sm:max-w-xs')} title={tx.products.join(', ')}>
                          {tx.products.join(', ')}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            style={{
                              color: categoryColor(tx.old_category),
                              borderColor: `color-mix(in oklch, ${categoryColor(tx.old_category)} 35%, transparent)`,
                              background: `color-mix(in oklch, ${categoryColor(tx.old_category)} 10%, var(--background))`,
                            }}
                          >
                            {tx.old_category}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            style={{
                              color: categoryColor(tx.new_category),
                              borderColor: `color-mix(in oklch, ${categoryColor(tx.new_category)} 35%, transparent)`,
                              background: `color-mix(in oklch, ${categoryColor(tx.new_category)} 10%, var(--background))`,
                            }}
                          >
                            {tx.new_category}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        )}

        {result && result.unmatched_orders.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <PackageSearch className="h-4 w-4 text-muted-foreground" />
                {t('amazonImport.unmatchedTableTitle')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className={tableBleed}>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className={phoneHidden}>{t('amazonImport.headers.date')}</TableHead>
                      <TableHead className={frozenLeft}>{t('amazonImport.headers.products')}</TableHead>
                      <TableHead className={cn(frozenRight, 'text-right')}>{t('amazonImport.headers.amount')}</TableHead>
                      <TableHead>{t('amazonImport.headers.reason')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {result.unmatched_orders.map((order) => (
                      <TableRow key={order.order_id}>
                        <TableCell className={cn(phoneHidden, 'num whitespace-nowrap')}>{formatDateShort(order.order_date)}</TableCell>
                        <TableCell className={cn(frozenLeft, 'max-w-[42vw] sm:max-w-xs')}>
                          <span className="block truncate" title={order.products.join(', ')}>{order.products.join(', ')}</span>
                          <span className="num mt-0.5 block text-[11px] leading-none text-muted-foreground sm:hidden">{formatDateShort(order.order_date)}</span>
                        </TableCell>
                        <TableCell className={cn(frozenRight, 'num whitespace-nowrap text-right font-medium')}>
                          {formatCurrency(order.total_amount)}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {t(`amazonImport.reasons.${order.reason}`)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        )}
      </PageBody>
    </div>
  )
}
