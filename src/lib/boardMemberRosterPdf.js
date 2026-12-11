import { jsPDF } from "jspdf";
import { format } from "date-fns";
import { getPdfLogo } from "@/components/board/pdfLogo";
import { rosterDetails } from "@/lib/boardMemberRoster";

const NAVY = [30, 47, 77];
const GOLD = [200, 155, 10];
const MUTED = [95, 99, 115];
const INK = [20, 23, 35];
const RULE = [226, 229, 236];

/**
 * The board member roster — one letterhead page (or more) listing every board
 * member with their role, occupation, contact details, term and committee.
 */
export async function buildBoardMemberRosterPdf({
  members,
  orgName = "Candora Society of Edmonton",
  logoUrl,
  includeBoardSince = true,
  includeTerm = true,
}) {
  const detailsFor = (member) => rosterDetails(member, { includeBoardSince, includeTerm });
  const doc = new jsPDF({ unit: "pt", format: "letter", compress: true });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const M = 54;
  const contentW = pageW - M * 2;
  const bottom = pageH - 58;
  let y = 0;

  // ── Letterhead band ──
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageW, 64, "F");
  let x = 40;
  const logo = await getPdfLogo(logoUrl);
  if (logo) {
    try {
      // The logo is transparent, so it sits straight on the navy band.
      const logoH = 40;
      const logoW = Math.round((logo.width / logo.height) * logoH);
      doc.addImage(logo.dataUrl, "PNG", 40, 12, logoW, logoH);
      x = 40 + logoW + 14;
    } catch {
      x = 40;
    }
  }
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text(orgName, x, 28);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...GOLD);
  doc.text("Board Member Roster", x, 44);
  doc.setFontSize(9);
  doc.setTextColor(225, 228, 236);
  doc.text(format(new Date(), "MMMM d, yyyy"), pageW - 40, 28, { align: "right" });
  doc.text(`${members.length} ${members.length === 1 ? "member" : "members"}`, pageW - 40, 44, { align: "right" });

  y = 92;

  const newPage = () => {
    doc.addPage();
    y = M;
  };

  // One label column for the whole roster: every label sits in the same cell
  // and every value starts on the same x, so members read as a table instead of
  // each block setting its own column.
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  const labelW = Math.min(
    contentW * 0.38,
    Math.max(
      92,
      ...members.flatMap((member) =>
        detailsFor(member).map(([key]) => doc.getTextWidth(key.toUpperCase()) + 16)
      )
    )
  );
  const valueW = contentW - labelW - 8;
  const LINE = 12.5;
  const HEAD_H = 20;
  const rowH = (lines) => (lines.length - 1) * LINE + 17;

  const groups = [
    { label: "Active Members", data: members.filter((m) => m.status === "active") },
    { label: "Past / Inactive Members", data: members.filter((m) => m.status !== "active") },
  ];

  groups.forEach(({ label, data }) => {
    if (!data.length) return;
    if (y + 70 > bottom) newPage();

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(...NAVY);
    doc.text(label.toUpperCase(), M, y);
    y += 5;
    doc.setDrawColor(...GOLD);
    doc.setLineWidth(1);
    doc.line(M, y, M + doc.getTextWidth(label.toUpperCase()) + 4, y);
    doc.setDrawColor(...RULE);
    doc.setLineWidth(0.6);
    doc.line(M, y, pageW - M, y);
    y += 20;

    data.forEach((member) => {
      const name = member.full_name || "Unnamed member";
      const role = (member.role || "").toUpperCase();
      const rows = detailsFor(member).map(([key, value]) => [
        key,
        doc.splitTextToSize(String(value), valueW),
      ]);

      // The member's name is the table's header row; it repeats if the member's
      // details run onto the next page.
      const drawHead = () => {
        doc.setFillColor(243, 245, 250);
        doc.rect(M, y, contentW, HEAD_H, "F");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(11);
        doc.setTextColor(...INK);
        doc.text(name, M + 8, y + 14);
        doc.setFontSize(8.5);
        doc.setTextColor(...GOLD);
        doc.text(role, pageW - M - 8, y + 14, { align: "right" });
        y += HEAD_H;
      };

      // Never leave a name row stranded without any of its details.
      if (y + HEAD_H + rowH(rows[0]?.[1] || [""]) > bottom) newPage();
      drawHead();

      rows.forEach(([key, lines], index) => {
        const h = rowH(lines);
        if (y + h > bottom) {
          newPage();
          drawHead();
        }
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(...MUTED);
        doc.text(key.toUpperCase(), M + 8, y + 11);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9.5);
        doc.setTextColor(...INK);
        lines.forEach((line, i) => doc.text(line, M + labelW, y + 11 + i * LINE));
        if (index < rows.length - 1) {
          doc.setDrawColor(...RULE);
          doc.setLineWidth(0.4);
          doc.line(M + 8, y + h - 1, pageW - M - 8, y + h - 1);
        }
        y += h;
      });

      y += 16;
    });

    y += 10;
  });

  doc.save(`Candora Board Members ${format(new Date(), "yyyy-MM-dd")}.pdf`);
}