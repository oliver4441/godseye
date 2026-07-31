/* ── KEDIS ExportUtils — shared PDF export helper ──────────────────────────
 *  Global (no imports) — loaded before SchoolList.js / ReportsView.js in
 *  dashboard.html. Uses jsPDF + jspdf-autotable from CDN (window.jspdf).
 * ────────────────────────────────────────────────────────────────────────*/

function exportToPDF({ title, subtitle, headers, rows, filename }) {
  if (typeof window.jspdf === 'undefined' || typeof window.jspdf.jsPDF !== 'function') {
    alert('PDF library failed to load. Check your connection and try again.');
    return;
  }
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });

  // ── Header block ──
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text(title || 'KEDIS Report', 40, 44);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(subtitle || 'Kericho County Education Data & Information System', 40, 60);
  doc.text(
    `Generated ${new Date().toLocaleDateString('en-KE', { day: 'numeric', month: 'long', year: 'numeric' })}`,
    40, 74
  );

  // ── Table (autoTable) with plain-text fallback ──
  if (typeof doc.autoTable === 'function') {
    doc.autoTable({
      head: [headers],
      body: rows,
      startY: 88,
      styles: { fontSize: 8, cellPadding: 4, textColor: [30, 41, 59], lineColor: [203, 213, 225], lineWidth: 0.5 },
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      margin: { left: 40, right: 40 },
      didDrawPage: () => {
        doc.setFontSize(7);
        doc.setTextColor(148, 163, 184);
        doc.text('KEDIS — Ministry of Education, Kericho County', 40, doc.internal.pageSize.getHeight() - 20);
      },
    });
  } else {
    let y = 88;
    rows.forEach(r => {
      if (y > 520) { doc.addPage(); y = 40; }
      doc.setFontSize(8);
      doc.setTextColor(30, 41, 59);
      doc.text(String(r.map(c => c ?? '').join('   |   ')), 40, y);
      y += 14;
    });
  }

  doc.save(`${filename || 'kedis_report'}_${new Date().toISOString().split('T')[0]}.pdf`);
}
