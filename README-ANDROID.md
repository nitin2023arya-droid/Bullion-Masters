# Billion Ledger – Android APK (GitHub Actions)

## 1. Add these files to your repository

Copy everything in this folder into the **root of your GitHub repo** (the folder that already contains `index.html`, `css/` and `js/`). Your other files stay as they are.

| File | What it is |
|---|---|
| `js/native.js` | **new** – Android bridge: share sheet for files, hardware Back button |
| `js/pdfCanvas.js` | **new** – builds the statement PDF on Android (no library needed) |
| `js/pdf.js` | **changed** – browser keeps `window.print()`, Android uses the PDF builder |
| `js/exportImport.js` | **changed** – export uses the Android share sheet |
| `js/app.js` | **changed** – one extra line: `App.Native.init()` |
| `index.html` | **changed** – loads the 2 new scripts, `viewport-fit=cover` removed |
| `package.json`, `capacitor.config.json`, `scripts/copy-web.js` | Capacitor setup |
| `.github/workflows/build-android-apk.yml` | builds the APK |
| `.github/workflows/create-signing-key.yml` | one-time helper for step 3 |
| `.gitignore` | merge with yours if you already have one |

Your `css/layout.css`, `css/forms.css` and `css/print.css` were not uploaded and are **not touched**.

## 2. Build the APK

1. Push to `main` (or `master`). The build starts by itself. You can also start it by hand: **Actions → Build Android APK → Run workflow**.
2. When the run turns green (about 5–8 minutes), open it and download **BillionLedger-apk** from *Artifacts*. Unzip it and copy the `.apk` to the phone.
3. On the phone open the `.apk` and allow "Install unknown apps" for the app you opened it from.

## 3. Do this once, before you enter real data: signing key

Android only installs an update over an existing app if both APKs are signed with the **same key**. Without your own key, every build uses a different temporary key, so each update would require **uninstalling first, which deletes all customer data** on the phone.

1. **Actions → Create signing key (run once) → Run workflow.**
2. Open the finished run → download the **signing-secrets** artifact → open `signing-secrets.txt`. It has three lines.
3. In the repo: **Settings → Secrets and variables → Actions → New repository secret**. Create three secrets with exactly these names and the values from the file:
   `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`
4. Save `signing-secrets.txt` somewhere safe (password manager). If the key is lost, updates can no longer be installed over the old app.
5. Run **Build Android APK** again. The summary now says "signed with your key", and from then on every build updates in place and keeps the data.

Use a **private** repository for this: artifacts of public repositories can be downloaded by anyone.

## 4. Move your existing data into the app

The app on the phone starts empty – its storage is separate from Chrome's.

1. In Chrome (where your data is now) tap **⭳ Export** and send the `.json` file to the phone (WhatsApp / email / Drive).
2. In the Android app tap **⭱ Import** and pick that file.

The same two buttons are your backup routine from now on: **⭳ Export** opens the Android share sheet, so you can save the backup to Drive, send it by WhatsApp or email it to yourself.

## What changes on Android

- **PDF**: the ⤴ button builds the statement as an A4 PDF and opens the share sheet (WhatsApp, Drive, print...). The pages are images, so text in the PDF cannot be selected, but the ₹ sign and Hindi/Gujarati names are always correct. In Chrome nothing changes – it still uses print.
- **Back button**: closes an open form first, then goes from a customer back to the list, and exits from the list.
- **App ID** is `com.billion.ledger` (`capacitor.config.json`). Don't change it after installing: Android treats a different ID as a different app with empty data.

## If something looks off on the first install

- **App bar hidden under the clock / status bar**: tell me which phone and Android version.
- **Build fails**: open the failed step in the Actions log and send me the last 30 lines.
