# 02 — Google Drive & OAuth Setup

Miss Minutes can use **Google Drive as its cloud storage** — no external database (like Supabase) is required. When signed in with Google:

- The app automatically creates a `Miss Minutes` folder in your Google Drive.
- Every saved meeting uploads:
  - A formatted **`.pdf`** file
  - A structured **`.minutes.json`** record (used to populate the **Meeting Archive** sidebar)
- The app requests only the least-privilege `https://www.googleapis.com/auth/drive.file` scope, meaning it can **only** see and manage files that Miss Minutes itself creates.

> **Note:** Google Drive is optional. Without it, Miss Minutes automatically saves your meeting archive to browser `localStorage` and still exports PDFs locally.

---

## Step 1: Create a Google Cloud Project & Enable Drive API

1. Open the [Google Cloud Console](https://console.cloud.google.com/).
2. Create a new project (e.g. `Miss Minutes`) or select an existing one.
3. Go to **APIs & Services → Library**.
4. Search for **Google Drive API** and click **Enable**.

---

## Step 2: Configure the OAuth Consent Screen

1. Go to **APIs & Services → OAuth consent screen** (or **Google Auth Platform → Branding / Audience**).
2. Choose **External** (or **Internal** if you use Google Workspace for a single organization).
3. Fill in:
   - **App name**: `Miss Minutes`
   - **User support email**: your email
   - **Developer contact email**: your email
4. Under **Scopes / Data Access**, add:
   - `openid`
   - `email`
   - `profile`
   - `https://www.googleapis.com/auth/drive.file`
5. Under **Test users** (while in Testing mode), add your own Gmail address and any teammates who will test the app.

---

## Step 3: Create OAuth 2.0 Credentials

1. Go to **APIs & Services → Credentials → + Create Credentials → OAuth client ID**.
2. Application type: **Web application**.
3. Name: `Miss Minutes Web`.
4. Add **Authorized JavaScript origins**:
   - `http://localhost:3000`
   - `https://your-app.vercel.app` *(add once deployed to Vercel)*
5. Add **Authorized redirect URIs**:
   - `http://localhost:3000/api/auth/callback/google`
   - `https://your-app.vercel.app/api/auth/callback/google` *(add once deployed to Vercel)*
6. Click **Create** and copy the **Client ID** and **Client Secret**.

---

## Step 4: Generate `AUTH_SECRET` and Update `.env.local`

Generate a random secret using Node.js:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Add all Google Drive variables to `.env.local`:

```env
AUTH_SECRET=paste_your_generated_secret_here
AUTH_URL=http://localhost:3000
GOOGLE_CLIENT_ID=your_google_client_id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_DRIVE_FOLDER_NAME=Miss Minutes
```

Restart `npm run dev`, then click **Connect Google Drive** in the top-right header!
