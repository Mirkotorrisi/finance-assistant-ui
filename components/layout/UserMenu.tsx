'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { LogOut, UserRound } from 'lucide-react'
import { useAuth } from '@/components/layout/AuthGate'
import { initials } from '@/lib/auth'
import { useTranslation } from '@/lib/i18n'
import { cn } from '@/lib/utils'

/** Avatar in the top bar: who is logged in, a link to the account page and "sign out". Only with auth on. */
export function UserMenu() {
  const { t } = useTranslation()
  const { mode, user, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', esc)
    }
  }, [open])

  if (mode !== 'on' || !user) return null

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t('auth.menu.open')}
        className="press flex h-8 w-8 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
      >
        {initials(user)}
      </button>
      {open && (
        <div
          role="menu"
          className={cn('enter absolute right-0 z-50 mt-2 w-60 overflow-hidden rounded-lg border border-border bg-popover text-popover-foreground shadow-lg')}
        >
          <div className="border-b border-border px-3 py-2.5">
            <p className="truncate text-sm font-medium">{user.display_name || user.email}</p>
            {user.display_name && <p className="truncate text-xs text-muted-foreground">{user.email}</p>}
            {user.is_admin && <p className="eyebrow mt-1">{t('auth.menu.admin')}</p>}
          </div>
          <div className="p-1">
            <Link
              href="/account"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex h-9 items-center gap-2 rounded-md px-2 text-sm hover:bg-accent"
            >
              <UserRound className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
              {t('auth.menu.account')}
            </Link>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                void logout()
              }}
              className="flex h-9 w-full items-center gap-2 rounded-md px-2 text-sm hover:bg-accent"
            >
              <LogOut className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
              {t('auth.menu.logout')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
