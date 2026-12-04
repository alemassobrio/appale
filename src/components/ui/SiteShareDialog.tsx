import { createPortal } from 'react-dom'
import { Copy, Share2, X } from 'lucide-react'
import { usePopupTransition } from '../../hooks/usePopupTransition'

interface SiteShareDialogProps {
  siteUrl: string
  onClose: () => void
  onCopied: () => void
  onCopyError: () => void
}

export function SiteShareDialog({
  siteUrl,
  onClose,
  onCopied,
  onCopyError,
}: SiteShareDialogProps) {
  const { isClosing, close } = usePopupTransition(onClose)

  const copySiteUrl = async () => {
    let copied = false

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(siteUrl)
        copied = true
      }
    } catch {
      copied = false
    }

    if (!copied) {
      const textArea = document.createElement('textarea')
      textArea.value = siteUrl
      textArea.style.position = 'fixed'
      textArea.style.opacity = '0'
      document.body.appendChild(textArea)
      textArea.select()
      try {
        copied = document.execCommand('copy')
      } catch {
        copied = false
      } finally {
        document.body.removeChild(textArea)
      }
    }

    if (copied) {
      close(() => {
        onClose()
        onCopied()
      })
    } else {
      onCopyError()
    }
  }

  return createPortal(
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center bg-overlay p-4 backdrop-blur-xs sm:items-center ${
        isClosing ? 'popup-backdrop-exit' : 'popup-backdrop-enter'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="site-share-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) close()
      }}
    >
      <div
        className={`w-full max-w-md rounded-[var(--theme-radius-xl)] border border-border-default bg-surface p-5 shadow-[var(--theme-shadow-floating)] safe-bottom-card ${
          isClosing ? 'popup-panel-exit' : 'popup-panel-enter'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3
              id="site-share-title"
              className="text-lg font-semibold text-text-primary"
            >
              Condividi APPALE
            </h3>
            <p className="mt-1 text-sm text-text-secondary">
              Copia o condividi il link del sito.
            </p>
          </div>
          <button
            type="button"
            onClick={() => close()}
            aria-label="Chiudi"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-interactive text-text-secondary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <input
          type="text"
          readOnly
          value={siteUrl}
          tabIndex={-1}
          aria-label="Link del sito"
          className="mt-4 min-h-12 w-full cursor-default select-all rounded-[var(--theme-radius-md)] border-0 bg-elevated/60 px-3.5 text-sm text-text-secondary outline-none"
        />

        <div className="mt-4 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => void copySiteUrl()}
            className="flex min-h-12 items-center justify-center gap-2 rounded-[var(--theme-radius-md)] border border-border-default bg-interactive px-4 text-sm font-semibold text-text-primary"
          >
            <Copy className="h-4 w-4" />
            Copia link
          </button>
          {typeof navigator.share === 'function' ? (
            <button
              type="button"
              onClick={() => {
                void navigator.share({ title: 'APPALE', url: siteUrl }).then(
                  () => close(),
                  () => undefined,
                )
              }}
              className="flex min-h-12 items-center justify-center gap-2 rounded-[var(--theme-radius-md)] bg-accent px-4 text-sm font-bold text-text-on-accent"
            >
              <Share2 className="h-4 w-4" />
              Condividi
            </button>
          ) : (
            <button
              type="button"
              onClick={() => close()}
              className="min-h-12 rounded-[var(--theme-radius-md)] bg-accent px-4 text-sm font-bold text-text-on-accent"
            >
              Chiudi
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}
