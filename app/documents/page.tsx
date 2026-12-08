'use client'

import { Suspense } from 'react'
import { DocumentsView } from '@/components/documents/DocumentsView'
import { PageBody, PageHeader } from '@/components/layout/PageHeader'
import { useTranslation } from '@/lib/i18n'

export default function DocumentsPage() {
  const { t } = useTranslation()
  return (
    <div className="min-h-[calc(100vh-4rem)]">
      <PageHeader title={t('documents.title')} subtitle={t('documents.subtitle')} className="max-w-5xl" />
      <PageBody className="max-w-5xl">
        <Suspense fallback={null}>
          <DocumentsView />
        </Suspense>
      </PageBody>
    </div>
  )
}
