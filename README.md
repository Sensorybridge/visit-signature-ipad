# Visit Sign — iPad Client Signature PWA

Offline-first iPad web app (PWA) for capturing client and parent/guardian signatures for clinical visit records, with Kiosk Hand-Off PIN lock, Apple Pencil support, on-device IndexedDB storage, and one-tap signed PDF export via the iPadOS Share Sheet.

## Key Features
- **iPad Home Screen Fullscreen App (PWA):** Open in Safari on your iPad → tap **Share** → **Add to Home Screen**. Launches full-screen without browser bars and works offline.
- **Smooth Signature Pad:** High-DPI Retina canvas with finger & Apple Pencil pressure support, optional **Pencil Only (palm rejection)** toggle, Undo, and Clear.
- **Kiosk Hand-Off PIN Lock:** Prepare the visit details, tap **Hand iPad to Client (Kiosk Lock)**, and hand the iPad over. The client/guardian only sees their own visit summary and signature screen and cannot view other clients' records until you enter your clinician PIN (default: `1234`, changeable in **Settings**).
- **Offline Storage + One-Tap PDF Export:** Every signed visit saves immediately to IndexedDB on the iPad. Tap **Share / Export PDF** to generate a signed **Visit Verification PDF** and send it via iPadOS Share Sheet to **Files**, **Google Drive**, **AirDrop**, or **SimplePractice**.
- **CSV Billing Log & JSON Backup:** Export filtered visits as a `.csv` log or back up/restore all local records as `.json`.

## Run Locally on Your Mac (and Test on iPad over Wi-Fi)

```bash
npm install
npm run dev
```

Vite starts on port `5175` and prints a `Network` URL (e.g., `http://192.168.x.x:5175`). Open that URL in Safari on your iPad on the same Wi-Fi network.

## Production Build & Hosting (Recommended for iPad Offline Mode)

iPadOS Safari requires **HTTPS** to activate the offline Service Worker and full PWA install. Build the static bundle:

```bash
npm run build
```

Deploy the `dist/` folder to any static HTTPS host (e.g., **Firebase Hosting**, **Cloudflare Pages**, **Netlify**, or **GitHub Pages**), then open the HTTPS URL on your iPad in Safari → **Share** → **Add to Home Screen**.
