# 04 — Vercel Deployment Guide

Miss Minutes is pre-configured for **Vercel** with `vercel.json` setting `maxDuration: 60` on the AI API routes (`/api/transcribe` and `/api/format-minutes`).

---

## Step 1: Push Your Repository to GitHub

```bash
git init
git add .
git commit -m "Initial commit: Miss Minutes"
git branch -M main
git remote add origin https://github.com/<your-username>/miss-minutes.git
git push -u origin main
```

---

## Step 2: Import into Vercel

1. Go to [vercel.com/new](https://vercel.com/new).
2. Import your `miss-minutes` GitHub repository.
3. Framework Preset: **Next.js** (auto-detected).
4. Open **Environment Variables** and add your values from `.env.local`:

| Variable | Required? | Production Value |
|---|---|---|
| `GEMINI_API_KEY` | **Yes** | Your Google AI Studio API key |
| `GEMINI_MODEL` | Recommended | `gemini-3.5-flash-lite` (or `gemini-3.5-flash`) |
| `AUTH_SECRET` | For Google Drive | Random 32-byte base64 secret |
| `AUTH_URL` | For Google Drive | `https://your-app.vercel.app` |
| `GOOGLE_CLIENT_ID` | For Google Drive | From Google Cloud Console |
| `GOOGLE_CLIENT_SECRET` | For Google Drive | From Google Cloud Console |
| `GOOGLE_DRIVE_FOLDER_NAME` | Optional | `Miss Minutes` |
| `NEXT_PUBLIC_FACEBOOK_APP_ID` | Optional | Your Meta App ID |
| `META_PAGE_ACCESS_TOKEN` | Optional | Your Facebook Page token |
| `META_DEFAULT_RECIPIENT_PSID` | Optional | Default Messenger recipient PSID |

5. Click **Deploy**.

---

## Step 3: Update Google OAuth Redirect URIs for Production

Once Vercel assigns your production URL (e.g. `https://miss-minutes.vercel.app`):

1. Return to **Google Cloud Console → APIs & Services → Credentials → Your OAuth 2.0 Client ID**.
2. Add your production URL to **Authorized JavaScript origins**:
   - `https://miss-minutes.vercel.app`
3. Add your production callback URL to **Authorized redirect URIs**:
   - `https://miss-minutes.vercel.app/api/auth/callback/google`
4. Click **Save** (changes can take 1–5 minutes to propagate).

---

## Important Notes on Vercel Limits

- **Audio Request Size**: Vercel Serverless Functions enforce a **4.5 MB** request body limit. Miss Minutes records at `32 kbps` Opus (`audio/webm;codecs=opus`), which is ~240 KB per minute (~18 minutes fits within 4.5 MB). For 1+ hour recordings on Vercel, consider recording in segments or uploading directly via the Gemini Files API in a future enhancement.
- **Function Timeout**: `vercel.json` requests `maxDuration: 60` seconds for `/api/transcribe` and `/api/format-minutes`. On Vercel Hobby, max duration is up to 60s (Pro allows up to 300s).
- **HTTPS Requirement**: Browser microphone access (`navigator.mediaDevices.getUserMedia`) requires HTTPS in production — Vercel provides automatic HTTPS out of the box.
