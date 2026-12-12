# APPALE · Schede Palestra (iPhone-First PWA)

Web app mobile-first progettata per seguire le schede di allenamento in palestra con una sola mano su iPhone, pronta per il deploy statico su **Cloudflare Pages**.

## Architettura

La codebase separa nettamente **dati/logica** da **interfaccia (UI)** e centralizza il design system tramite variabili CSS:

- **Tema & Design System (`src/styles/theme.css`, `src/index.css`)**: tutte le superfici, i colori, i bordi, le ombreggiature e i raggi sono definiti come CSS Custom Properties (`--theme-*`) e mappati in Tailwind CSS v4 (`@theme`). Per cambiare completamente il look grafico dell'app basta modificare `src/styles/theme.css` senza toccare logica o componenti.
- **Tipi & Schede test (`src/types/workout.ts`, `src/data/testPlans.ts`)**: modello dati e 3 schede dimostrative con esercizi a serie e temporizzati. Una nuova installazione parte vuota; le schede test si aggiungono dalle impostazioni senza sostituire i dati esistenti.
- **Logica & Storage (`src/utils/`, `src/hooks/`)**:
  - `src/hooks/useWorkoutStore.ts`: gestione schede, esercizi, sessione attiva, storico e salvataggio automatico in `localStorage`.
  - `src/hooks/useRestTimer.ts`: timer di recupero basato su differenza di timestamp (`Date.now()`) contro `endTime` persistito, resiliente allo standby dello schermo, con audio Web Audio API e vibrazione.
  - `src/hooks/useWakeLock.ts`: supporto alla **Screen Wake Lock API** con ri-acquisizione automatica al ritorno in primo piano (`visibilitychange`).
  - `src/utils/storage.ts`: lettura/scrittura sicura in `localStorage`, export e validazione import JSON.
- **UI (`src/components/`)**: componenti puramente presentazionali (`HomeView`, `WorkoutView`, `ExerciseCard`, `RestTimerBar`, `ManagePlansView`, `ExerciseFormSheet`, `BackupView`, `MobileShell`, `ConfirmDialog`).

## Comandi locali

```bash
npm install
npm run dev      # server di sviluppo
npm run build    # build statica in dist/
npm run lint     # controllo statico oxlint
```

## Deploy su Cloudflare Pages

1. Collega il repository a Cloudflare Pages (oppure carica direttamente la cartella `dist/`).
2. Imposta:
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
3. Il file `public/_redirects` gestisce il fallback SPA verso `index.html`.
