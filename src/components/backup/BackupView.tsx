import { useRef, useState, type ChangeEvent } from 'react'
import {
  CheckCircle2,
  Download,
  Info,
  Play,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sun,
  Upload,
  Vibrate,
  Volume2,
  VolumeX,
  AlertCircle,
} from 'lucide-react'
import type { AppBackupPayload } from '../../types/workout'
import { ConfirmDialog } from '../ui/ConfirmDialog'

interface BackupViewProps {
  plansCount: number
  historyCount: number
  wakeLockSupported: boolean
  wakeLockEnabled: boolean
  wakeLockActive: boolean
  onToggleWakeLock: () => void
  soundEnabled: boolean
  hapticsEnabled: boolean
  vibrationSupported: boolean
  onToggleSound: () => void
  onTestTimerEnd: () => void
  onTestSideChange: () => void
  onToggleHaptics: () => void
  onExportBackup: () => AppBackupPayload
  onImportBackup: (jsonText: string) => AppBackupPayload
  onAddTestPlans: () => number
  onDeleteAllData: () => void
}

export function BackupView({
  plansCount,
  historyCount,
  wakeLockSupported,
  wakeLockEnabled,
  wakeLockActive,
  onToggleWakeLock,
  soundEnabled,
  hapticsEnabled,
  vibrationSupported,
  onToggleSound,
  onTestTimerEnd,
  onTestSideChange,
  onToggleHaptics,
  onExportBackup,
  onImportBackup,
  onAddTestPlans,
  onDeleteAllData,
}: BackupViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)
  const [pendingImportJson, setPendingImportJson] = useState<string | null>(null)
  const [confirmResetMode, setConfirmResetMode] = useState<
    'test-plans' | 'delete-all' | null
  >(null)

  const handleDownloadBackup = () => {
    const payload = onExportBackup()
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const today = new Date().toISOString().slice(0, 10)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `appale-backup-${today}.json`
    document.body.appendChild(anchor)
    anchor.click()
    document.body.removeChild(anchor)
    URL.revokeObjectURL(url)

    setStatusMessage({
      type: 'success',
      text: `Backup esportato (${payload.plans.length} schede, ${payload.history.length} sessioni).`,
    })
  }

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    try {
      const text = await file.text()
      setPendingImportJson(text)
    } catch {
      setStatusMessage({
        type: 'error',
        text: 'Impossibile leggere il file selezionato.',
      })
    }
  }

  const confirmImport = () => {
    if (!pendingImportJson) return
    try {
      const imported = onImportBackup(pendingImportJson)
      setStatusMessage({
        type: 'success',
        text: `Ripristinati ${imported.plans.length} schede e ${imported.history.length} allenamenti.`,
      })
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Errore durante l’importazione del backup.',
      })
    } finally {
      setPendingImportJson(null)
    }
  }

  return (
    <div className="space-y-4">
      <section
        role="note"
        className="flex items-start gap-3 rounded-[var(--theme-radius-lg)] border border-info/30 bg-info-soft p-4"
      >
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-info" />
        <div>
          <h2 className="text-sm font-semibold text-text-primary">
            Compatibilità dei dati
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-text-secondary">
            Gli aggiornamenti convertono i dati salvati senza sovrascrivere le
            schede o lo storico esistenti. Una nuova installazione parte vuota;
            le schede test si aggiungono solo su richiesta. Se noti dati
            mancanti, evita di cancellare i dati del browser o di ripristinare
            l’app: conserva eventuali backup e chiedi assistenza.
          </p>
        </div>
      </section>

      {/* Feedback Banner */}
      {statusMessage ? (
        <div
          className={`flex items-start gap-2.5 rounded-[var(--theme-radius-lg)] border p-3.5 text-xs font-medium ${
            statusMessage.type === 'success'
              ? 'border-accent-border bg-accent-soft text-accent'
              : 'border-danger/40 bg-danger-soft text-danger'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      ) : null}

      {/* Local Storage Summary */}
      <section className="rounded-[var(--theme-radius-lg)] border border-border-default bg-surface p-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent-soft text-accent">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-text-primary">
              Salvataggio Offline-First
            </h2>
            <p className="text-xs text-text-secondary">
              Tutti i dati vengono salvati automaticamente sul tuo dispositivo.
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-[var(--theme-radius-md)] bg-elevated p-3">
            <span className="block text-[11px] uppercase tracking-wider text-text-muted">
              Schede salvate
            </span>
            <span className="mt-0.5 block text-xl font-bold text-text-primary tabular-nums">
              {plansCount}
            </span>
          </div>
          <div className="rounded-[var(--theme-radius-md)] bg-elevated p-3">
            <span className="block text-[11px] uppercase tracking-wider text-text-muted">
              Sessioni nello storico
            </span>
            <span className="mt-0.5 block text-xl font-bold text-text-primary tabular-nums">
              {historyCount}
            </span>
          </div>
        </div>
      </section>

      {/* Export / Import JSON */}
      <section className="space-y-3 rounded-[var(--theme-radius-lg)] border border-border-default bg-surface p-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-text-secondary">
          Backup JSON
        </h2>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-[var(--theme-radius-md)] bg-accent px-4 py-3 text-sm font-bold text-text-on-accent active:scale-[0.99]"
        >
          <Download className="h-4 w-4" />
          Importa backup (.json)
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          onChange={handleFileChange}
          className="hidden"
        />
        <button
          type="button"
          onClick={handleDownloadBackup}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-[var(--theme-radius-md)] border border-border-default bg-interactive px-4 py-3 text-sm font-semibold text-text-primary active:scale-[0.99]"
        >
          <Upload className="h-4 w-4" />
          Esporta backup: schede e storico (.json)
        </button>
      </section>

      {/* Feedback Audio & Vibrazione */}
      <section className="space-y-3 rounded-[var(--theme-radius-lg)] border border-border-default bg-surface p-4">
        <div className="flex items-center gap-2">
          <Volume2 className="h-4 w-4 text-accent" />
          <h2 className="text-sm font-semibold uppercase tracking-wider text-text-secondary">
            Audio e vibrazione
          </h2>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-[var(--theme-radius-md)] bg-elevated p-3">
          <div>
            <p className="flex items-center gap-1.5 text-sm font-semibold text-text-primary">
              {soundEnabled ? (
                <Volume2 className="h-4 w-4 text-accent" />
              ) : (
                <VolumeX className="h-4 w-4 text-text-muted" />
              )}
              Audio app
            </p>
            <p className="mt-0.5 text-xs text-text-secondary">
              Segnali di timer, esercizi e feedback dei tasti.
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleSound}
            aria-pressed={soundEnabled}
            className={`min-h-10 rounded-full px-3.5 text-xs font-bold ${
              soundEnabled
                ? 'bg-accent text-text-on-accent'
                : 'bg-interactive text-text-secondary'
            }`}
          >
            {soundEnabled ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            data-feedback="none"
            onClick={onTestTimerEnd}
            disabled={!soundEnabled}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-[var(--theme-radius-md)] border border-border-default bg-interactive px-2 text-xs font-semibold text-text-primary active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5 shrink-0" />
            Prova timer-end.mp3
          </button>
          <button
            type="button"
            data-feedback="none"
            onClick={onTestSideChange}
            disabled={!soundEnabled}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-[var(--theme-radius-md)] border border-border-default bg-interactive px-2 text-xs font-semibold text-text-primary active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5 shrink-0" />
            Prova side-change.mp3
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-[var(--theme-radius-md)] bg-elevated p-3">
          <div>
            <p className="flex items-center gap-1.5 text-sm font-semibold text-text-primary">
              <Vibrate className="h-4 w-4 text-accent" />
              Vibrazione tasti
            </p>
            <p className="mt-0.5 text-xs text-text-secondary">
              {vibrationSupported
                ? 'Vibrazione breve alla pressione di ogni tasto.'
                : 'Dispositivo/browser senza API vibrazione web (su iOS usa il feedback sonoro).'}
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleHaptics}
            aria-pressed={hapticsEnabled}
            className={`min-h-10 rounded-full px-3.5 text-xs font-bold ${
              hapticsEnabled
                ? 'bg-accent text-text-on-accent'
                : 'bg-interactive text-text-secondary'
            }`}
          >
            {hapticsEnabled ? 'ON' : 'OFF'}
          </button>
        </div>
      </section>

      {/* iPhone PWA & Wake Lock */}
      <section className="space-y-3 rounded-[var(--theme-radius-lg)] border border-border-default bg-surface p-4">
        <div className="flex items-center gap-2">
          <Smartphone className="h-4 w-4 text-info" />
          <h2 className="text-sm font-semibold uppercase tracking-wider text-text-secondary">
            Ottimizzazione iPhone
          </h2>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-[var(--theme-radius-md)] bg-elevated p-3">
          <div>
            <p className="flex items-center gap-1.5 text-sm font-semibold text-text-primary">
              <Sun className="h-4 w-4 text-accent" />
              Schermo sempre acceso
            </p>
            <p className="mt-0.5 text-xs text-text-secondary">
              {!wakeLockSupported
                ? 'Non supportato da questo browser.'
                : wakeLockEnabled
                  ? wakeLockActive
                    ? 'Attivo (Screen Wake Lock).'
                    : 'Abilitato durante l’uso.'
                  : 'Disattivato.'}
            </p>
          </div>

          {wakeLockSupported ? (
            <button
              type="button"
              onClick={onToggleWakeLock}
              className={`min-h-10 rounded-full px-3.5 text-xs font-bold ${
                wakeLockEnabled
                  ? 'bg-accent text-text-on-accent'
                  : 'bg-interactive text-text-secondary'
              }`}
            >
              {wakeLockEnabled ? 'ON' : 'OFF'}
            </button>
          ) : null}
        </div>

        <p className="text-xs leading-relaxed text-text-secondary">
          Per usarla come app a schermo intero su iPhone: apri in{' '}
          <strong className="text-text-primary">Safari</strong>, tocca{' '}
          <strong className="text-text-primary">Condividi</strong> e poi{' '}
          <strong className="text-text-primary">Aggiungi alla schermata Home</strong>.
        </p>
      </section>

      {/* Reset Defaults */}
      <section className="space-y-2.5 rounded-[var(--theme-radius-lg)] border border-border-default bg-surface p-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-text-secondary">
          Ripristino
        </h2>
        <div className="grid grid-cols-1 gap-2">
          <button
            type="button"
            onClick={() => setConfirmResetMode('test-plans')}
            className="flex min-h-11 items-center justify-center gap-2 rounded-[var(--theme-radius-md)] border border-border-default bg-interactive px-4 text-xs font-semibold text-text-primary"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Ripristina schede test
          </button>
          <button
            type="button"
            onClick={() => setConfirmResetMode('delete-all')}
            className="flex min-h-11 items-center justify-center gap-2 rounded-[var(--theme-radius-md)] border border-border-subtle bg-surface px-4 text-xs font-semibold text-danger hover:bg-danger-soft"
          >
            Elimina tutto (schede e storico)
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(pendingImportJson)}
        title="Importare il backup?"
        description="Le schede e lo storico attuali verranno sostituiti con quelli contenuti nel file JSON selezionato."
        confirmLabel="Importa e sostituisci"
        variant="accent"
        onCancel={() => setPendingImportJson(null)}
        onConfirm={confirmImport}
      />

      <ConfirmDialog
        open={Boolean(confirmResetMode)}
        title={
          confirmResetMode === 'delete-all'
            ? 'Eliminare tutti i dati dell’app?'
            : 'Aggiungere le schede test?'
        }
        description={
          confirmResetMode === 'delete-all'
            ? 'Verranno eliminate tutte le schede, lo storico e l’allenamento attivo. Timer e preferenze torneranno ai valori iniziali. Questa operazione non si può annullare.'
            : 'Le tre schede di test verranno aggiunte alle schede esistenti. Le schede e lo storico attuali resteranno invariati; quelle di test già presenti non verranno duplicate.'
        }
        confirmLabel={
          confirmResetMode === 'delete-all' ? 'Elimina tutto' : 'Aggiungi schede'
        }
        variant={confirmResetMode === 'delete-all' ? 'danger' : 'accent'}
        onCancel={() => setConfirmResetMode(null)}
        onConfirm={() => {
          const deleteAll = confirmResetMode === 'delete-all'
          let addedTestPlans = 0
          if (deleteAll) {
            onDeleteAllData()
          } else {
            addedTestPlans = onAddTestPlans()
          }
          setConfirmResetMode(null)
          setStatusMessage({
            type: 'success',
            text: deleteAll
              ? 'Tutti i dati dell’app sono stati eliminati.'
              : addedTestPlans > 0
                ? `Aggiunte ${addedTestPlans} schede test.`
                : 'Le schede test sono già presenti: non sono state duplicate.',
          })
        }}
      />
    </div>
  )
}
