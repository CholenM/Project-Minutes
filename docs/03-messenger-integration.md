# 03 — Facebook Messenger Integration

Miss Minutes supports **three ways** to send meeting minutes and PDFs to Messenger, ranging from zero-setup sharing to optional automated bot delivery.

---

## Option A: Built-in Zero-Setup Sharing (Recommended)

Works immediately with **no Meta App Review required**:

1. **Direct PDF Share (Web Share API)**
   - Click **Export & Send to Messenger → Share PDF File Directly**.
   - On mobile (Android/iOS) and supported desktop browsers, this opens the native OS share sheet with the generated `.pdf` already attached so you can pick **Messenger** and choose any person or group chat.
2. **Messenger + Google Drive PDF Link**
   - Make sure **Shareable Drive link (for Messenger)** is checked in the Export bar.
   - Click **Export & Send to Messenger → Open Messenger + Share Google Drive PDF Link**.
   - Miss Minutes uploads the PDF to Google Drive (setting "Anyone with the link can view"), copies the formatted summary + Drive PDF link to your clipboard, and opens Messenger.
3. **Copy Messenger-Formatted Summary**
   - Copies a clean, emoji-structured summary with Decisions, Action Items, and the Drive PDF link ready to paste into any chat.

---

## Option B: Desktop Facebook Send Dialog (Optional)

If you want the **Open Messenger** button on desktop browsers to open Facebook's official Send Dialog directly:

1. Create a free app at [Meta for Developers](https://developers.facebook.com/apps/).
2. Copy your **App ID**.
3. Add it to `.env.local`:
   ```env
   NEXT_PUBLIC_FACEBOOK_APP_ID=your_facebook_app_id
   ```

---

## Option C: Automated Meta Page Send API (Optional)

If you want a button inside Miss Minutes that programmatically sends minutes to a Messenger subscriber via a Facebook Page bot:

> **Important Meta Policy Note:** Meta's Messenger Send API only allows a Facebook Page to send messages to users who have messaged that Page within the last **24 hours** (the standard messaging window). You must also have a Facebook Page connected to your Meta App.

### Setup Steps
1. Go to [Meta for Developers](https://developers.facebook.com/apps/) and create a **Business** app.
2. Add the **Messenger** product to your app.
3. Under **Messenger → API Setup**, link your **Facebook Page** and click **Generate Token**.
4. Copy the **Page Access Token**.
5. Find the recipient's **PSID** (Page-Scoped User ID) from a webhook event when they message your Page.
6. Add these environment variables to `.env.local` (and Vercel):
   ```env
   META_PAGE_ACCESS_TOKEN=your_page_access_token
   META_DEFAULT_RECIPIENT_PSID=optional_default_recipient_psid
   ```
7. Restart the app. The **Automated Meta Page Send API** section will automatically appear inside the **Export & Send to Messenger** modal!
