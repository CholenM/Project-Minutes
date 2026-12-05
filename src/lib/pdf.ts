import { jsPDF } from "jspdf";
import type { MeetingMinutes } from "./types";

function formatDuration(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

/**
 * Normalize characters that jsPDF's built-in Helvetica (WinAnsiEncoding)
 * cannot render cleanly so output never contains garbled glyphs.
 */
function sanitizePdfText(text: string): string {
  return (text || "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\u2192/g, "->")
    .replace(/\u2190/g, "<-")
    .replace(/[\u2713\u2714]/g, "[x]")
    .replace(/\u00A0/g, " ")
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, "")
    .trim();
}

export function buildMeetingPdf(meeting: MeetingMinutes): jsPDF {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  const bottomLimit = pageHeight - 18;
  const bodyLineHeight = 4.8;
  let y = 0;

  const ensureSpace = (neededMm: number): boolean => {
    if (y + neededMm > bottomLimit) {
      doc.addPage();
      y = 18;
      return true;
    }
    return false;
  };

  // --- Header Banner ---
  doc.setFillColor(24, 24, 27); // zinc-900
  doc.rect(0, 0, pageWidth, 34, "F");

  // Amber accent bar
  doc.setFillColor(245, 158, 11); // amber-500
  doc.rect(0, 34, pageWidth, 1.8, "F");

  doc.setTextColor(245, 158, 11);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("PROJECT MINUTES  |  MEETING MINUTES", margin, 11);

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16.5);
  const titleLines = doc.splitTextToSize(
    sanitizePdfText(meeting.title || "Untitled Meeting"),
    contentWidth
  );
  doc.text(titleLines.slice(0, 2), margin, 20);

  doc.setTextColor(212, 212, 216);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  const metaText = [
    `Date: ${sanitizePdfText(meeting.date)}`,
    meeting.durationSeconds ? `Duration: ${formatDuration(meeting.durationSeconds)}` : null,
    `Style: ${sanitizePdfText(meeting.templateStyle).toUpperCase()}`,
  ]
    .filter(Boolean)
    .join("   |   ");
  doc.text(metaText, margin, 30);

  y = 44;

  // --- Attendees bar (if present) ---
  if (meeting.attendees.length > 0) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(82, 82, 91);
    doc.text("ATTENDEES", margin, y);
    y += 4.5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(24, 24, 27);
    const attLines = doc.splitTextToSize(
      sanitizePdfText(meeting.attendees.join(", ")),
      contentWidth
    );
    for (const line of attLines) {
      ensureSpace(bodyLineHeight);
      doc.text(line, margin, y);
      y += bodyLineHeight;
    }
    y += 4;
  }

  const drawSectionHeading = (label: string) => {
    ensureSpace(16);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(180, 83, 9); // amber-700
    doc.text(label, margin, y);
    y += 2.2;
    doc.setDrawColor(228, 228, 231);
    doc.setLineWidth(0.35);
    doc.line(margin, y, pageWidth - margin, y);
    y += 6;
  };

  /**
   * Renders a hanging-indented bullet item with a crisp vector dot.
   */
  const drawBulletItem = (
    rawText: string,
    opts: { indent?: number; dotColor?: [number, number, number] } = {}
  ) => {
    const indent = opts.indent ?? 0;
    const dotColor = opts.dotColor ?? [217, 119, 6]; // amber-600
    const textX = margin + indent + 5.5;
    const maxWidth = contentWidth - indent - 5.5;
    const clean = sanitizePdfText(rawText);
    if (!clean) return;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(39, 39, 42);
    const lines = doc.splitTextToSize(clean, maxWidth) as string[];

    ensureSpace(bodyLineHeight + 1);
    // Vector bullet aligned to first line's visual center
    doc.setFillColor(dotColor[0], dotColor[1], dotColor[2]);
    doc.circle(margin + indent + 1.8, y - 1.2, 0.9, "F");

    lines.forEach((line, idx) => {
      if (idx > 0) {
        ensureSpace(bodyLineHeight);
      }
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(39, 39, 42);
      doc.text(line, textX, y);
      y += bodyLineHeight;
    });
    y += 1.8;
  };

  /**
   * Renders a hanging-indented numbered item (e.g., 1., 2., 3.).
   */
  const drawNumberedItem = (index: number, rawText: string) => {
    const labelWidth = 6.5;
    const textX = margin + labelWidth;
    const maxWidth = contentWidth - labelWidth;
    const clean = sanitizePdfText(rawText);
    if (!clean) return;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    const lines = doc.splitTextToSize(clean, maxWidth) as string[];

    ensureSpace(bodyLineHeight + 1);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(180, 83, 9);
    doc.text(`${index}.`, margin + 0.5, y);

    lines.forEach((line, idx) => {
      if (idx > 0) {
        ensureSpace(bodyLineHeight);
      }
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(39, 39, 42);
      doc.text(line, textX, y);
      y += bodyLineHeight;
    });
    y += 1.8;
  };

  // --- 1. Executive Summary ---
  drawSectionHeading("Executive Summary");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(39, 39, 42);
  const summaryLines = doc.splitTextToSize(
    sanitizePdfText(meeting.executiveSummary || "No summary provided."),
    contentWidth
  ) as string[];
  for (const line of summaryLines) {
    ensureSpace(bodyLineHeight);
    doc.text(line, margin, y);
    y += bodyLineHeight;
  }
  y += 5;

  // --- 2. Key Discussion Points ---
  if (meeting.discussionPoints.length > 0) {
    drawSectionHeading("Key Discussion Points");
    for (const point of meeting.discussionPoints) {
      ensureSpace(12);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(24, 24, 27);
      const topicLines = doc.splitTextToSize(
        sanitizePdfText(point.topic),
        contentWidth
      ) as string[];
      for (const line of topicLines) {
        ensureSpace(5);
        doc.text(line, margin, y);
        y += 5;
      }

      if (point.summary) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9.5);
        doc.setTextColor(63, 63, 70);
        const descLines = doc.splitTextToSize(
          sanitizePdfText(point.summary),
          contentWidth
        ) as string[];
        for (const line of descLines) {
          ensureSpace(bodyLineHeight);
          doc.text(line, margin, y);
          y += bodyLineHeight;
        }
        y += 1;
      }

      for (const detail of point.keyDetails) {
        drawBulletItem(detail, { indent: 2, dotColor: [113, 113, 122] });
      }
      y += 2.5;
    }
    y += 2;
  }

  // --- 3. Decisions Made ---
  if (meeting.decisions.length > 0) {
    drawSectionHeading("Decisions Made");
    for (const decision of meeting.decisions) {
      drawBulletItem(decision, { dotColor: [16, 185, 129] }); // emerald-500
    }
    y += 3;
  }

  // --- 4. Action Items Table ---
  if (meeting.actionItems.length > 0) {
    drawSectionHeading("Action Items");

    const colTask = contentWidth * 0.48;
    const colOwner = contentWidth * 0.21;
    const colDue = contentWidth * 0.17;
    const colStatus = contentWidth - colTask - colOwner - colDue;

    const xTask = margin;
    const xOwner = xTask + colTask;
    const xDue = xOwner + colOwner;
    const xStatus = xDue + colDue;
    const cellPadX = 2.5;
    const rowLineHeight = 4.4;
    const headerHeight = 7.5;

    const drawTableHeader = () => {
      doc.setFillColor(244, 244, 245); // zinc-100
      doc.setDrawColor(212, 212, 216); // zinc-300
      doc.setLineWidth(0.25);
      doc.rect(margin, y, contentWidth, headerHeight, "FD");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(63, 63, 70);
      const textY = y + 5;
      doc.text("TASK", xTask + cellPadX, textY);
      doc.text("OWNER", xOwner + cellPadX, textY);
      doc.text("DUE DATE", xDue + cellPadX, textY);
      doc.text("STATUS", xStatus + cellPadX, textY);
      y += headerHeight;
    };

    ensureSpace(headerHeight + 12);
    drawTableHeader();

    meeting.actionItems.forEach((item, idx) => {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);

      const taskLines = doc.splitTextToSize(
        sanitizePdfText(item.task || "-"),
        colTask - cellPadX * 2
      ) as string[];
      const ownerLines = doc.splitTextToSize(
        sanitizePdfText(item.owner || "Unassigned"),
        colOwner - cellPadX * 2
      ) as string[];
      const dueLines = doc.splitTextToSize(
        sanitizePdfText(item.dueDate || "TBD"),
        colDue - cellPadX * 2
      ) as string[];
      const statusLabel = item.status === "done" ? "Done" : "Open";

      const maxLines = Math.max(taskLines.length, ownerLines.length, dueLines.length, 1);
      const rowHeight = maxLines * rowLineHeight + 5;

      const brokePage = ensureSpace(rowHeight);
      if (brokePage) {
        drawTableHeader();
      }

      // Subtle alternating row shading + clean border
      if (idx % 2 === 1) {
        doc.setFillColor(250, 250, 250);
        doc.rect(margin, y, contentWidth, rowHeight, "F");
      }
      doc.setDrawColor(228, 228, 231);
      doc.setLineWidth(0.2);
      doc.line(margin, y + rowHeight, pageWidth - margin, y + rowHeight);

      const startTextY = y + 5;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(24, 24, 27);
      taskLines.forEach((line, i) => {
        doc.text(line, xTask + cellPadX, startTextY + i * rowLineHeight);
      });

      doc.setTextColor(63, 63, 70);
      ownerLines.forEach((line, i) => {
        doc.text(line, xOwner + cellPadX, startTextY + i * rowLineHeight);
      });

      dueLines.forEach((line, i) => {
        doc.text(line, xDue + cellPadX, startTextY + i * rowLineHeight);
      });

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      if (item.status === "done") {
        doc.setTextColor(5, 150, 105); // emerald-600
      } else {
        doc.setTextColor(180, 83, 9); // amber-700
      }
      doc.text(statusLabel, xStatus + cellPadX, startTextY);

      y += rowHeight;
    });

    y += 6;
  }

  // --- 5. Next Steps ---
  if (meeting.nextSteps.length > 0) {
    drawSectionHeading("Next Steps");
    meeting.nextSteps.forEach((step, idx) => {
      drawNumberedItem(idx + 1, step);
    });
    y += 3;
  }

  // --- Page numbers footer ---
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(161, 161, 170);
    doc.text("Generated by Project Minutes", margin, pageHeight - 8);
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, pageHeight - 8, {
      align: "right",
    });
  }

  return doc;
}

export function getMeetingPdfFileName(meeting: MeetingMinutes): string {
  const safe = (meeting.title || "meeting-minutes")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  return `${meeting.date || "minutes"}-${safe || "meeting"}.pdf`;
}

export function generateMeetingPdfBlob(meeting: MeetingMinutes): Blob {
  const doc = buildMeetingPdf(meeting);
  return doc.output("blob");
}

export async function generateMeetingPdfBase64(
  meeting: MeetingMinutes
): Promise<string> {
  const doc = buildMeetingPdf(meeting);
  const dataUri = doc.output("datauristring");
  const idx = dataUri.indexOf(",");
  return idx >= 0 ? dataUri.slice(idx + 1) : dataUri;
}

export function downloadMeetingPdf(meeting: MeetingMinutes): void {
  const doc = buildMeetingPdf(meeting);
  doc.save(getMeetingPdfFileName(meeting));
}
