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

export function buildMeetingPdf(
  meeting: MeetingMinutes,
  options: { includeTranscript?: boolean } = {}
): jsPDF {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  let y = 0;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 18) {
      doc.addPage();
      y = 18;
    }
  };

  // Header Banner
  doc.setFillColor(24, 24, 27); // zinc-900
  doc.rect(0, 0, pageWidth, 34, "F");

  // Amber accent bar
  doc.setFillColor(245, 158, 11); // amber-500
  doc.rect(0, 34, pageWidth, 1.8, "F");

  doc.setTextColor(245, 158, 11);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("MISS MINUTES  •  AUTOMATED MEETING RECORD", margin, 11);

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  const titleLines = doc.splitTextToSize(meeting.title || "Untitled Meeting", contentWidth);
  doc.text(titleLines.slice(0, 2), margin, 20);

  doc.setTextColor(212, 212, 216);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  const metaText = [
    `Date: ${meeting.date}`,
    meeting.durationSeconds ? `Duration: ${formatDuration(meeting.durationSeconds)}` : null,
    `Style: ${meeting.templateStyle.toUpperCase()}`,
  ]
    .filter(Boolean)
    .join("   |   ");
  doc.text(metaText, margin, 30);

  y = 44;

  // Attendees bar
  if (meeting.attendees.length > 0) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(63, 63, 70);
    doc.text("ATTENDEES", margin, y);
    y += 4.5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(24, 24, 27);
    const attLines = doc.splitTextToSize(meeting.attendees.join(", "), contentWidth);
    doc.text(attLines, margin, y);
    y += attLines.length * 4.5 + 5;
  }

  const drawSectionHeading = (label: string) => {
    ensureSpace(14);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11.5);
    doc.setTextColor(180, 83, 9); // amber-700
    doc.text(label, margin, y);
    y += 2;
    doc.setDrawColor(228, 228, 231);
    doc.setLineWidth(0.3);
    doc.line(margin, y, pageWidth - margin, y);
    y += 5.5;
  };

  // 1. Executive Summary
  drawSectionHeading("Executive Summary");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(39, 39, 42);
  const summaryLines = doc.splitTextToSize(
    meeting.executiveSummary || "No summary provided.",
    contentWidth
  );
  for (const line of summaryLines) {
    ensureSpace(6);
    doc.text(line, margin, y);
    y += 5;
  }
  y += 5;

  // 2. Key Discussion Points
  if (meeting.discussionPoints.length > 0) {
    drawSectionHeading("Key Discussion Points");
    for (const point of meeting.discussionPoints) {
      ensureSpace(14);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.5);
      doc.setTextColor(24, 24, 27);
      const topicLines = doc.splitTextToSize(point.topic, contentWidth);
      doc.text(topicLines, margin, y);
      y += topicLines.length * 5;

      if (point.summary) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9.5);
        doc.setTextColor(63, 63, 70);
        const descLines = doc.splitTextToSize(point.summary, contentWidth);
        for (const line of descLines) {
          ensureSpace(5);
          doc.text(line, margin, y);
          y += 4.6;
        }
      }

      for (const detail of point.keyDetails) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9.5);
        doc.setTextColor(39, 39, 42);
        const bulletLines = doc.splitTextToSize(`•  ${detail}`, contentWidth - 4);
        for (const line of bulletLines) {
          ensureSpace(5);
          doc.text(line, margin + 3, y);
          y += 4.6;
        }
      }
      y += 3.5;
    }
  }

  // 3. Decisions Made
  if (meeting.decisions.length > 0) {
    drawSectionHeading("Decisions Made");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(24, 24, 27);
    for (const decision of meeting.decisions) {
      const lines = doc.splitTextToSize(`✓  ${decision}`, contentWidth - 2);
      for (const line of lines) {
        ensureSpace(5.5);
        doc.text(line, margin + 1, y);
        y += 5;
      }
      y += 1;
    }
    y += 4;
  }

  // 4. Action Items Table
  if (meeting.actionItems.length > 0) {
    drawSectionHeading("Action Items");
    const colTask = contentWidth * 0.54;
    const colOwner = contentWidth * 0.24;
    const colDue = contentWidth * 0.22;

    ensureSpace(10);
    doc.setFillColor(244, 244, 245);
    doc.rect(margin, y - 4, contentWidth, 7, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(63, 63, 70);
    doc.text("Task", margin + 2, y + 0.5);
    doc.text("Owner", margin + colTask + 2, y + 0.5);
    doc.text("Due / Status", margin + colTask + colOwner + 2, y + 0.5);
    y += 6;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.2);
    doc.setTextColor(24, 24, 27);

    for (const item of meeting.actionItems) {
      const taskLines = doc.splitTextToSize(item.task, colTask - 4);
      const ownerLines = doc.splitTextToSize(item.owner || "Unassigned", colOwner - 4);
      const dueText = `${item.dueDate || "TBD"} (${item.status})`;
      const dueLines = doc.splitTextToSize(dueText, colDue - 3);
      const rowHeight = Math.max(taskLines.length, ownerLines.length, dueLines.length) * 4.5 + 3;

      ensureSpace(rowHeight + 2);
      doc.text(taskLines, margin + 2, y);
      doc.text(ownerLines, margin + colTask + 2, y);
      doc.text(dueLines, margin + colTask + colOwner + 2, y);

      y += rowHeight;
      doc.setDrawColor(228, 228, 231);
      doc.line(margin, y - 2, pageWidth - margin, y - 2);
    }
    y += 4;
  }

  // 5. Next Steps
  if (meeting.nextSteps.length > 0) {
    drawSectionHeading("Next Steps");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(39, 39, 42);
    for (const step of meeting.nextSteps) {
      const lines = doc.splitTextToSize(`→  ${step}`, contentWidth - 2);
      for (const line of lines) {
        ensureSpace(5.5);
        doc.text(line, margin + 1, y);
        y += 5;
      }
      y += 1;
    }
    y += 4;
  }

  // 6. Optional Cleaned Transcript Appendix
  if (options.includeTranscript && meeting.cleanedTranscript?.trim()) {
    drawSectionHeading("Appendix: Cleaned Transcript");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.8);
    doc.setTextColor(82, 82, 91);
    const transcriptLines = doc.splitTextToSize(
      meeting.cleanedTranscript.trim(),
      contentWidth
    );
    for (const line of transcriptLines) {
      ensureSpace(4.6);
      doc.text(line, margin, y);
      y += 4.3;
    }
  }

  // Page numbers footer
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(161, 161, 170);
    doc.text(
      `Generated by Miss Minutes  •  Model: ${meeting.model || "gemini-3.5-flash-lite"}`,
      margin,
      pageHeight - 8
    );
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

export function generateMeetingPdfBlob(
  meeting: MeetingMinutes,
  options: { includeTranscript?: boolean } = {}
): Blob {
  const doc = buildMeetingPdf(meeting, options);
  return doc.output("blob");
}

export async function generateMeetingPdfBase64(
  meeting: MeetingMinutes,
  options: { includeTranscript?: boolean } = {}
): Promise<string> {
  const doc = buildMeetingPdf(meeting, options);
  const dataUri = doc.output("datauristring");
  const idx = dataUri.indexOf(",");
  return idx >= 0 ? dataUri.slice(idx + 1) : dataUri;
}

export function downloadMeetingPdf(
  meeting: MeetingMinutes,
  options: { includeTranscript?: boolean } = {}
): void {
  const doc = buildMeetingPdf(meeting, options);
  doc.save(getMeetingPdfFileName(meeting));
}
