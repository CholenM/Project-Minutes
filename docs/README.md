# Miss Minutes — Documentation & Setup Guide

**Miss Minutes** is an automated meeting minutes web application built with **Next.js (App Router + TypeScript)** and deployed on **Vercel**.

## How the Workflow Works

1. **Click Start**: Records meeting audio in the browser (`audio/webm;codecs=opus` at 24 kbps) with a live waveform visualizer. You can also upload an existing audio file or paste a transcript.
2. **Click End**: Sends the audio to `/api/process-meeting` (`GEMINI_MODEL`) in **one single multimodal API call** (using inline audio ≤ 15 MB or the Gemini Files API for larger files up to 100 MB) to understand English/Tagalog/Bisaya code-switching and return structured JSON minutes + cleaned transcript.
3. **Review & Edit**: Inspect or edit any field inline, switch between Formatted Minutes / Cleaned Transcript / Raw STT, or click **Re-format with LLM** with a different template style.
4. **Export & Share**:
   - **Export PDF**: Instant client-side multi-page PDF download (`jsPDF`).
   - **Save to Google Drive**: Uploads both the `.pdf` and `.minutes.json` archive record to a `Miss Minutes` folder in your Google Drive (zero separate database required).
   - **Send to Messenger**: Share the PDF directly via Web Share API, open Messenger with a shareable Google Drive PDF link + formatted summary, or optionally send via Meta's Page Send API.

---

## Quick Start (Local Development)

### Prerequisites
- **Node.js 20+** (recommended: Node 22 or 24)
- A **Google AI Studio** API key (required for AI transcription & formatting)
- *(Optional)* A **Google Cloud OAuth Client** (for Google Drive storage & sync)

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local`:
```bash
cp .env.example .env.local
```
At minimum, set `GEMINI_API_KEY` inside `.env.local` to run the full recording → STT → LLM formatting → PDF export workflow.

### 3. Run the Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Detailed Setup Guides

| Guide | What It Covers |
|---|---|
| [01 — Google AI Studio Setup](./01-google-ai-studio-setup.md) | Getting `GEMINI_API_KEY` and configuring Stage 1 STT (`GEMINI_STT_MODEL`) & Stage 2 Formatter (`GEMINI_FORMATTER_MODEL`) |
| [02 — Google Drive & OAuth Setup](./02-google-drive-oauth-setup.md) | Setting up Google Cloud Console, Drive API, OAuth Consent Screen, and `AUTH_SECRET` |
| [03 — Messenger Integration](./03-messenger-integration.md) | Using built-in Messenger sharing (zero review) + optional Meta Page Send API setup |
| [04 — Vercel Deployment](./04-vercel-deployment.md) | Deploying to Vercel, setting production env vars, OAuth callback URLs, and serverless limits |
