# 01 — Google AI Studio Setup (Single Multimodal Model)

Miss Minutes uses a **single multimodal Gemini call** (`/api/process-meeting`) via the official `@google/genai` SDK.

Instead of burning extra API quota on separate STT + Formatter calls, one Gemini model listens directly to the meeting audio (including **English, Tagalog, and Bisaya code-switching**) and returns:
- Structured meeting minutes (Executive Summary, Discussion Points, Decisions, Action Items, Next Steps)
- A cleaned, speaker-labeled multilingual transcript

For audio files larger than **15 MB**, the server automatically uses the **Gemini Files API** (supports up to 100 MB in a single request).

---

## Step 1: Create a Google AI Studio API Key

1. Go to [Google AI Studio — API Keys](https://aistudio.google.com/apikey).
2. Click **Create API key**.
3. Copy the generated key.

---

## Step 2: Add Variables to `.env.local`

```env
GEMINI_API_KEY=your_api_key_here

# Single multimodal model for Audio -> Structured Minutes (1 API request per meeting)
GEMINI_MODEL=gemini-3.5-flash-lite
```

> **Note:** You can also change the active model ID on the fly inside the app via **Models & Setup** in the top navigation bar without restarting the server.

---

## Step 3: Verify Configuration

1. Restart your dev server (`npm run dev`).
2. Check the top header bar: the badge should show **AI Studio Ready** in green.
3. Click **Start** to record a test meeting (or click **Upload Audio**), and confirm minutes generate in one call.
