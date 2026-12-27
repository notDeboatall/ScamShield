# ScamShield Frontend

Next.js 16 (App Router, TypeScript), Tailwind 4, `jsQR`, and Vitest frontend for ScamShield — a calm, plain-language checker for UPI requests, QR codes, web links, and messages in English, Hindi, and Odia.

## Setup & run

Requires Node.js 20+ and the FastAPI backend running locally.

```powershell
# 1. Start the backend (from repo root)
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000

# 2. Start the frontend (new terminal, from repo root)
cd frontend
npm ci
npm run dev      # http://127.0.0.1:3000
```

Production build:

```powershell
cd frontend
npm run typecheck
npm run test
npm run build
npm run start    # http://127.0.0.1:3000
```

## Backend URL configuration

By default, browser requests use relative `/api/v1/...` paths proxied by Next.js (`next.config.ts`) to `http://127.0.0.1:8000/api/v1/...`. This avoids CORS issues and works behind a single port-forward or tunnel.

To override the backend target, copy `.env.example` to `.env.local`:

- `BACKEND_INTERNAL_URL`: server-side proxy target used by `next.config.ts` (default `http://127.0.0.1:8000`).
- `NEXT_PUBLIC_API_BASE_URL`: optional direct browser API base URL (leave empty to keep using the Next.js `/api/v1` proxy).

## Folder layout

```text
frontend/
  next.config.ts        # Next.js config + /api/v1 proxy rewrite to backend
  src/
    app/
      globals.css       # Design tokens mapped to Tailwind 4 + base/gauge/motion CSS
      layout.tsx        # Locally bundled Inter, Noto Sans Devanagari, Noto Sans Oriya fonts
      page.tsx          # Main app shell: Check, Loading, Result, History, Helpline
    components/
      CameraModal.tsx       # Client-side camera QR scanner (getUserMedia + jsQR)
      Header.tsx            # Logo, History/Check toggle, EN/HI/OR language selector
      Helpline.tsx          # Always-visible 1930 button (desktop dialog / mobile tel:1930 bar)
      HighlightedInput.tsx  # Plain-text input viewer with Unicode highlights & UPI flow
      HistoryView.tsx       # Paginated /api/v1/history view (scores/flags only, no raw text)
      Icons.tsx             # Inline SVG icons (no emoji)
      LoadingView.tsx       # Result-shaped skeleton with 3 step indicators
      ResultView.tsx        # 7-block verdict layout (no duplicate advice column)
      VerdictMeter.tsx      # Semicircle SVG risk meter with spring fill & reduced-motion support
    lib/
      api.ts            # Typed fetch wrapper & ApiError mapping (offline/422/429/500)
      i18n.ts           # EN/HI/OR copy + all 24 backend flag codes (HI/OR marked unreviewed)
      input.ts          # input_type detection, phone-only guard, UPI parser, code-point highlighter
      qr.ts             # Browser-only jsQR decoder (upload, drag-drop, paste, camera)
      types.ts          # OpenAPI-aligned TypeScript types
```

## What works

- Paste a message, link, or `upi://` request; auto-detects `upi_qr` / `url` / `text`.
- QR upload, drag-drop, clipboard paste, and camera modal (`jsQR` runs purely in the browser; images are never uploaded).
- Lone phone numbers are blocked with a clear notice and link to Chakshu (`sancharsaathi.gov.in`) instead of looking low risk.
- Exact 7-block result view with Unicode code-point highlight spans (`Array.from`), UPI `You -> amount -> payee` flow, `COMBO_HIGH_RISK` rendered in warning groups without highlights, and unknown flag codes falling back to backend titles.
- English, Hindi, and Odia across the interface, warnings, `History`, errors, and `Technical details` (re-fetches `/api/v1/analyze` on language change with out-of-order response protection).
- Offline, rate-limit (429), validation (422), server error (500), unreadable QR, >2,000-char QR, camera-denied, and empty-history states.
- Always-visible `Call 1930` help (desktop modal with copy, `cybercrime.gov.in`, and `sancharsaathi.gov.in`; mobile bottom bar with `tel:1930`).
- Never labels low-risk results as "Safe"; `0`–`29` with no flags says "No warning signs found, not a guarantee", and with minor flags says "Low risk — minor signs".

## What is untested / known limits

- **QR image upload/drag-drop/paste & hardware camera (`getUserMedia`):** implemented, not yet verified with a real camera or QR PNG file in Chrome.
- **Native Hindi/Odia review:** translations are marked unreviewed in the UI and need native-speaker verification.
- **Live Gemini AI explanations:** optional HI/OR toggle is wired, tested with mocks only (no live API key).
- **Duplicate History entry on language switch:** because `POST /api/v1/analyze` always records a scan (no read-only re-explain endpoint exists on the backend yet), switching languages while viewing a result adds another History row.
- **Minor UI notes:** Chromium falls back to English month/meridiem for `or-IN` History timestamps; sample preset labels come in English from `/api/v1/samples`; no `/favicon.ico` file is included yet.
