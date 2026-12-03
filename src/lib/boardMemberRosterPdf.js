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
export async function buildBoardMemberRosterPdf({ members, orgName = "Candora Society of Edmonton", logoUrl }) {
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

  const groups = [
    { label: "Active Members", data: members.filter((m) => m.status === "active") },
    { label: "Past / Inactive Members", data: members.filter((m) => m.status !== "active") },
  ];

  groups.forEach(({ label, data }) => {
    if (!data.length) return;
    if (y + 60 > bottom) newPage();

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

    data.forEach((member, index) => {
      const details = rosterDetails(member);

      // Give the label column the width its longest label actually needs, so a
      // label such as "ON BOARD SINCE" can never run into its value.
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      const labelW = Math.max(
        64,
        ...details.map(([key]) => doc.getTextWidth(key.toUpperCase()) + 12)
      );
      const valueW = contentW - labelW;
      const LINE = 13;
      const ROW_GAP = 5;
      const wrapped = details.map(([key, value]) => [key, doc.splitTextToSize(String(value), valueW)]);
      const detailsH = wrapped.reduce((sum, [, lines]) => sum + lines.length * LINE + ROW_GAP, 0);
      const blockH = 18 + detailsH + 16;

      if (y + blockH > bottom) newPage();

      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(...INK);
      doc.text(member.full_name || "Unnamed member", M, y);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(...GOLD);
      doc.text((member.role || "").toUpperCase(), pageW - M, y, { align: "right" });
      y += 18;

      wrapped.forEach(([key, lines]) => {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(...MUTED);
        doc.text(key.toUpperCase(), M, y);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9.5);
        doc.setTextColor(...INK);
        lines.forEach((line, i) => doc.text(line, M + labelW, y + i * LINE));
        y += lines.length * LINE + ROW_GAP;
      });

      y += 12;
      if (index < data.length - 1) {
        doc.setDrawColor(...RULE);
        doc.setLineWidth(0.5);
        doc.line(M, y, pageW - M, y);
        y += 12;
      }
    });

    y += 18;
  });

  doc.save(`Candora Board Members ${format(new Date(), "yyyy-MM-dd")}.pdf`);
}