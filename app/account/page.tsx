'use client'

import { useState } from 'react'
import { Loader2, LogOut } from 'lucide-react'
import { InvitesCard, UsersCard } from '@/components/account/AdminCards'
import { PasswordForm } from '@/components/account/PasswordForm'
import { TokensCard } from '@/components/account/TokensCard'
import { useAuth } from '@/components/layout/AuthGate'
import { PageBody, PageHeader } from '@/components/layout/PageHeader'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useTranslation } from '@/lib/i18n'
import { authService } from '@/lib/services/auth.service'

export default function AccountPage() {
  const { t } = useTranslation()
  const { mode, user, logout } = useAuth()
  const [busy, setBusy] = useState(false)

  const logoutAll = async () => {
    setBusy(true)
    try {
      await authService.logoutAll()
    } finally {
      await logout()
    }
  }

  if (mode !== 'on' || !user) {
    return (
      <div className="min-h-[calc(100vh-4rem)]">
        <PageHeader title={t('account.title')} className="max-w-3xl" />
        <PageBody className="max-w-3xl">
          <p className="text-sm text-muted-foreground">{t('account.authOff')}</p>
        </PageBody>
      </div>
    )
  }

  return (
    <div className="min-h-[calc(100vh-4rem)]">
      <PageHeader title={t('account.title')} subtitle={t('account.subtitle')} className="max-w-3xl" />
      <PageBody className="max-w-3xl space-y-6">
        <Card className="lift">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {user.display_name || user.email}
              {user.is_admin && <Badge>{t('auth.menu.admin')}</Badge>}
            </CardTitle>
            <CardDescription>{user.email}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">{t('account.logoutAllHint')}</p>
            <Button variant="outline" onClick={logoutAll} disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
              {t('account.logoutAll')}
            </Button>
          </CardContent>
        </Card>
        <PasswordForm />
        <TokensCard />
        {user.is_admin && (
          <>
            <InvitesCard />
            <UsersCard />
          </>
        )}
      </PageBody>
    </div>
  )
}
