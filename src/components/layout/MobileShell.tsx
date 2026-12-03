import { useState } from 'react'
import type { ReactNode } from 'react'
import {
  ChevronLeft,
  Dumbbell,
  Home,
  Settings,
  SlidersHorizontal,
} from 'lucide-react'
import type { AppTab } from '../../types/workout'

interface MobileShellProps {
  activeTab: AppTab
  onSelectTab: (tab: AppTab) => void
  onBackHome: () => void
  hasActiveWorkout: boolean
  headerTitle: string
  headerSubtitle?: string
  headerRight?: ReactNode
  floatingBottom?: ReactNode
  children: ReactNode
}

const NAV_ITEMS: Array<{
  id: AppTab
  label: string
  icon: typeof Dumbbell
}> = [
  { id: 'manage', label: 'Schede', icon: SlidersHorizontal },
  { id: 'backup', label: 'Impostazioni', icon: Settings },
]

export function MobileShell({
  activeTab,
  onSelectTab,
  onBackHome,
  hasActiveWorkout,
  headerTitle,
  headerSubtitle,
  headerRight,
  floatingBottom,
  children,
}: MobileShellProps) {
  const [flash, setFlash] = useState<{ tab: AppTab; sequence: number } | null>(
    null,
  )
  const navItems = [
    activeTab === 'workout'
      ? { id: 'workout' as const, label: 'Live', icon: Dumbbell }
      : { id: 'home' as const, label: 'Home', icon: Home },
    ...NAV_ITEMS,
  ]

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-app text-text-primary">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-border-subtle bg-app/90 backdrop-blur-md safe-top">
        <div className="flex min-h-14 items-center justify-between gap-3 px-4 py-2">
          <div className="flex min-w-0 items-center gap-2">
            {activeTab === 'workout' ? (
              <button
                type="button"
                onClick={onBackHome}
                aria-label="Torna alla Home"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-interactive hover:text-text-primary active:scale-95"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            ) : null}
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold tracking-tight text-text-primary">
                {headerTitle}
              </h1>
              {headerSubtitle ? (
                <p className="truncate text-xs text-text-secondary">
                  {headerSubtitle}
                </p>
              ) : null}
            </div>
          </div>
          {headerRight ? (
            <div className="flex shrink-0 items-center gap-2">{headerRight}</div>
          ) : null}
        </div>
      </header>

      {/* Main Scrollable Area */}
      <main className="relative z-0 flex-1 px-4 pt-4 pb-36">{children}</main>

      {/* Floating Zone (e.g. Rest Timer Bar above Bottom Nav) */}
      {floatingBottom ? (
        <div className="sticky bottom-[calc(4.25rem+env(safe-area-inset-bottom,0px))] z-30 px-3 pb-2 pointer-events-none">
          <div className="pointer-events-auto">{floatingBottom}</div>
        </div>
      ) : null}

      {/* Bottom Tab Navigation (One-Handed Thumb Zone) */}
      <nav
        aria-label="Navigazione principale"
        className="pointer-events-auto fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-md border-t border-border-subtle bg-surface/95 backdrop-blur-md safe-bottom"
      >
        <div className="grid h-[var(--theme-nav-height)] grid-cols-3 px-2">
          {navItems.map((item) => {
            const Icon = item.icon
            const isSelected = activeTab === item.id
            const showLiveDot = item.id === 'workout' && hasActiveWorkout

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setFlash((current) => ({
                    tab: item.id,
                    sequence: (current?.sequence ?? 0) + 1,
                  }))
                  onSelectTab(item.id)
                }}
                className={`relative flex flex-col items-center justify-center gap-1 rounded-[var(--theme-radius-md)] transition-colors active:scale-95 ${
                  isSelected
                    ? 'text-accent'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <span
                  key={flash?.tab === item.id ? `${item.id}-${flash.sequence}` : item.id}
                  className={`relative flex h-6 w-6 items-center justify-center ${
                    flash?.tab === item.id ? 'nav-icon-flash' : ''
                  }`}
                >
                  <Icon
                    className={`h-5 w-5 ${
                      item.id === 'workout' ? 'live-nav-icon' : ''
                    }`}
                    strokeWidth={isSelected ? 2.4 : 1.9}
                  />
                  {showLiveDot ? (
                    <span
                      className="absolute -top-0.5 -right-1 h-2.5 w-2.5 rounded-full bg-accent ring-2 ring-surface"
                      aria-label="Allenamento attivo"
                    />
                  ) : null}
                </span>
                <span className="text-[11px] font-medium tracking-tight">
                  {item.label}
                </span>
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
