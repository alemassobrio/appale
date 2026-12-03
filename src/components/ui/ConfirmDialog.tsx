import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { usePopupTransition } from '../../hooks/usePopupTransition'

interface ConfirmDialogProps {
  open: boolean
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  variant?: 'danger' | 'accent'
  placement?: 'bottom' | 'center'
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({
  open,
  ...props
}: ConfirmDialogProps) {
  if (!open) return null
  return <ConfirmDialogContent {...props} />
}

function ConfirmDialogContent({
  title,
  description,
  confirmLabel = 'Conferma',
  cancelLabel = 'Annulla',
  variant = 'accent',
  placement = 'bottom',
  onConfirm,
  onCancel,
}: Omit<ConfirmDialogProps, 'open'>) {
  const { isClosing, close } = usePopupTransition(onCancel)

  const confirmClasses =
    variant === 'danger'
      ? 'bg-danger text-white hover:opacity-90'
      : 'bg-accent text-text-on-accent hover:bg-accent-hover'

  return createPortal(
    <div
      className={`fixed inset-0 z-50 flex justify-center bg-overlay p-4 backdrop-blur-xs ${
        placement === 'center' ? 'items-center' : 'items-end sm:items-center'
      } ${
        isClosing ? 'popup-backdrop-exit' : 'popup-backdrop-enter'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) close()
      }}
    >
      <div
        className={`w-full max-w-md rounded-[var(--theme-radius-xl)] border border-border-default bg-surface p-5 shadow-[var(--theme-shadow-floating)] safe-bottom ${
          isClosing ? 'popup-panel-exit' : 'popup-panel-enter'
        }`}
        style={
          placement === 'center' ? { paddingBottom: '0.75rem' } : undefined
        }
      >
        <div className="flex items-start justify-between gap-3">
          <h3
            id="confirm-dialog-title"
            className="text-lg font-semibold text-text-primary"
          >
            {title}
          </h3>
          <button
            type="button"
            onClick={() => close()}
            aria-label="Chiudi"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-interactive text-text-secondary hover:bg-interactive-hover"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2 text-sm leading-relaxed text-text-secondary">
          {description}
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => close()}
            className="min-h-12 rounded-[var(--theme-radius-md)] border border-border-default bg-interactive px-4 py-3 text-sm font-semibold text-text-primary active:scale-[0.98]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            data-feedback={variant === 'danger' ? 'danger' : 'success'}
            onClick={() => close(onConfirm)}
            className={`min-h-12 rounded-[var(--theme-radius-md)] px-4 py-3 text-sm font-semibold active:scale-[0.98] ${confirmClasses}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
