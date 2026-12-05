import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

/**
 * Optional Meta Page Send API endpoint.
 * Requires META_PAGE_ACCESS_TOKEN (and a recipient PSID that has messaged your Page within 24h).
 * See docs/03-messenger-integration.md for full setup instructions.
 */
export async function POST(request: NextRequest) {
  try {
    const pageAccessToken = process.env.META_PAGE_ACCESS_TOKEN?.trim();
    if (!pageAccessToken) {
      return NextResponse.json(
        {
          error:
            "META_PAGE_ACCESS_TOKEN is not configured. Use the built-in Share to Messenger button or follow docs/03-messenger-integration.md to enable automated Page Send API delivery.",
        },
        { status: 501 }
      );
    }

    const body = (await request.json()) as {
      recipientPsid?: string;
      title?: string;
      summary?: string;
      pdfUrl?: string;
    };

    const recipientId =
      body.recipientPsid?.trim() || process.env.META_DEFAULT_RECIPIENT_PSID?.trim();

    if (!recipientId) {
      return NextResponse.json(
        {
          error:
            "Missing recipientPsid. Provide a Messenger PSID or set META_DEFAULT_RECIPIENT_PSID.",
        },
        { status: 400 }
      );
    }

    const textLines = [
      `Meeting Minutes: ${body.title || "Untitled Meeting"}`,
      "",
      body.summary ? body.summary.slice(0, 1200) : "Your meeting minutes are ready.",
      body.pdfUrl ? `\nPDF Link: ${body.pdfUrl}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const res = await fetch(
      `https://graph.facebook.com/v21.0/me/messages?access_token=${encodeURIComponent(pageAccessToken)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipient: { id: recipientId },
          messaging_type: "RESPONSE",
          message: { text: textLines },
        }),
      }
    );

    const data = await res.json();
    if (!res.ok) {
      return NextResponse.json(
        { error: data?.error?.message || "Meta Send API returned an error.", details: data },
        { status: res.status }
      );
    }

    return NextResponse.json({ ok: true, result: data });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to send message via Meta API.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
