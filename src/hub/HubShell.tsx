import { WifiOff } from 'lucide-react'
import { useEffect, useState, type CSSProperties } from 'react'
import type { AppTheme } from '../core/types'
import { APP_REGISTRY } from './registry'
import { useOnlineStatus } from './useOnlineStatus'

const STORAGE_KEY = 'marrowlearn:hub:activeApp'

function readInitialAppId(): string {
  const saved = localStorage.getItem(STORAGE_KEY)
  const match = APP_REGISTRY.find((p) => p.manifest.appId === saved)
  return (match ?? APP_REGISTRY[0]).manifest.appId
}

function themeVars(theme: AppTheme): CSSProperties {
  return {
    '--accent': theme.accent,
    '--accent-soft': theme.accentSoft,
    '--accent-text': theme.accentText,
    // Optional tokens fall back to the :root defaults in index.css.
    ...(theme.onAccent && { '--on-accent': theme.onAccent }),
    ...(theme.canvas && { '--canvas': theme.canvas }),
  } as CSSProperties
}

export function HubShell() {
  const [activeId, setActiveId] = useState(readInitialAppId)
  const online = useOnlineStatus()
  const active = APP_REGISTRY.find((p) => p.manifest.appId === activeId) ?? APP_REGISTRY[0]
  const ActiveIcon = active.manifest.icon
  const Wordmark = active.manifest.wordmark

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, activeId)
  }, [activeId])

  function switchTo(id: string) {
    if (id === activeId) return
    navigator.vibrate?.(8)
    setActiveId(id)
  }

  return (
    <div
      className="mx-auto flex h-dvh max-w-md flex-col overflow-hidden bg-(--canvas) transition-colors"
      style={themeVars(active.manifest.theme)}
    >
      {/* Compact header: info only, nothing that needs a thumb stretch */}
      <header className="pt-safe shrink-0">
        <div className="flex h-12 items-center gap-2 px-4">
          <span className="flex size-8 items-center justify-center rounded-xl bg-(--accent-soft) text-(--accent-text)">
            <ActiveIcon className="size-4.5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1 leading-tight">
            <h1 className="truncate text-base font-bold">
              {Wordmark ? (
                <>
                  <span className="sr-only">{active.manifest.name}</span>
                  <span aria-hidden>
                    <Wordmark className="text-lg" />
                  </span>
                </>
              ) : (
                active.manifest.name
              )}
            </h1>
            <p className="truncate text-[11px] text-slate-400">MarrowLearn Hub · {active.manifest.tagline}</p>
          </div>
          {!online && (
            <span className="flex items-center gap-1 rounded-full bg-amber-400/15 px-2.5 py-1 text-xs font-medium text-amber-300">
              <WifiOff className="size-3.5" aria-hidden /> Offline
            </span>
          )}
        </div>
      </header>

      {/* Apps stay mounted so switching is instant and keeps each app's state */}
      <main className="relative min-h-0 flex-1">
        {APP_REGISTRY.map(({ manifest, Screen }) => (
          <section
            key={manifest.appId}
            id={`app-${manifest.appId}`}
            role="tabpanel"
            aria-label={manifest.name}
            hidden={manifest.appId !== activeId}
            className="h-full"
          >
            <Screen active={manifest.appId === activeId} />
          </section>
        ))}
      </main>

      {/* App switcher in the thumb zone */}
      <nav className="pb-safe shrink-0 border-t border-white/10 bg-(--canvas) px-4 pt-2" aria-label="Switch app">
        <div className="flex gap-2 rounded-2xl bg-white/5 p-1" role="tablist">
          {APP_REGISTRY.map(({ manifest }) => {
            const Icon = manifest.icon
            const selected = manifest.appId === activeId
            return (
              <button
                key={manifest.appId}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`app-${manifest.appId}`}
                // Don't keep focus on the tab, so Enter on a hardware keyboard goes to the app (e.g. MentalPulse submit).
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => switchTo(manifest.appId)}
                style={selected ? themeVars(manifest.theme) : undefined}
                className={`flex h-12 flex-1 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors ${
                  selected ? 'bg-(--accent) text-(--on-accent) shadow' : 'text-slate-400 active:bg-white/10'
                }`}
              >
                <Icon className="size-5" aria-hidden />
                {manifest.name}
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
