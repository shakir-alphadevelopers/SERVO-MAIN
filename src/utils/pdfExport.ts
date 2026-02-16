import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { AdPilotAnalysis } from '@/types';

export async function exportAnalysisToPDF(
  analysisData: AdPilotAnalysis,
  options: {
    includeCharts?: boolean;
    includeRawData?: boolean;
  } = {}
) {
  const pdf = new jsPDF('p', 'mm', 'a4');
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  let yPosition = 20;

  // HEADER
  pdf.setFontSize(24);
  pdf.setFont('helvetica', 'bold');
  pdf.text('AdPilot Analysis Report', pageWidth / 2, yPosition, { align: 'center' });

  yPosition += 10;
  pdf.setFontSize(10);
  pdf.setFont('helvetica', 'normal');
  pdf.text(new Date().toLocaleDateString(), pageWidth / 2, yPosition, { align: 'center' });

  // EXECUTIVE SUMMARY
  yPosition += 15;
  pdf.setFontSize(16);
  pdf.setFont('helvetica', 'bold');
  pdf.text('Executive Summary', 15, yPosition);

  yPosition += 7;
  pdf.setFontSize(11);
  pdf.setFont('helvetica', 'normal');
  const summaryLines = pdf.splitTextToSize(analysisData.executive_verdict.summary, pageWidth - 30);
  pdf.text(summaryLines, 15, yPosition);
  yPosition += summaryLines.length * 5 + 10;

  // SCORE CARD
  pdf.setFillColor(240, 240, 255);
  pdf.roundedRect(15, yPosition, pageWidth - 30, 30, 3, 3, 'F');

  pdf.setFontSize(12);
  pdf.setFont('helvetica', 'bold');
  pdf.text('Integrated Score', 20, yPosition + 10);

  pdf.setFontSize(32);
  const rawScore = analysisData.integrated_score;
  const scoreValue = typeof rawScore === 'number' ? rawScore : rawScore.displayScore;

  const scoreColor: [number, number, number] = scoreValue >= 80 ? [16, 185, 129] :
    scoreValue >= 60 ? [245, 158, 11] : [239, 68, 68];
  pdf.setTextColor(...scoreColor);
  pdf.text(String(scoreValue), pageWidth / 2, yPosition + 22, { align: 'center' });
  pdf.setTextColor(0, 0, 0);

  yPosition += 40;

  // KEY METRICS TABLE
  pdf.setFontSize(14);
  pdf.setFont('helvetica', 'bold');
  pdf.text('Key Metrics', 15, yPosition);
  yPosition += 8;

  const metrics = [
    ['Spend', analysisData.key_metrics.spend],
    ['ROAS', analysisData.key_metrics.roas],
    ['CPA', analysisData.key_metrics.cpa],
    ['Conversions', analysisData.key_metrics.conversions]
  ];

  metrics.forEach(([label, value]) => {
    pdf.setFont('helvetica', 'normal');
    pdf.text(label, 20, yPosition);
    pdf.setFont('helvetica', 'bold');
    pdf.text(String(value), pageWidth - 20, yPosition, { align: 'right' });
    yPosition += 6;
  });

  // NEW PAGE for insights
  pdf.addPage();
  yPosition = 20;

  // STRATEGIC GRID
  pdf.setFontSize(16);
  pdf.setFont('helvetica', 'bold');
  pdf.text('Strategic Insights', 15, yPosition);
  yPosition += 10;

  const categories: { name: string; color: [number, number, number] }[] = [
    { name: 'Performance Drivers', color: [16, 185, 129] },
    { name: 'Watch-outs', color: [245, 158, 11] },
    { name: 'Opportunities', color: [99, 102, 241] }
  ];

  categories.forEach(cat => {
    const insights = analysisData.strategic_grid.filter(i => i.category === cat.name);

    if (insights.length > 0) {
      pdf.setFontSize(12);
      pdf.setTextColor(...cat.color);
      pdf.text(`■ ${cat.name}`, 15, yPosition);
      pdf.setTextColor(0, 0, 0);
      yPosition += 7;

      insights.forEach(insight => {
        pdf.setFontSize(10);
        pdf.setFont('helvetica', 'bold');

        // Check if we need new page
        if (yPosition > pageHeight - 30) {
          pdf.addPage();
          yPosition = 20;
        }

        const titleLines = pdf.splitTextToSize(insight.title, pageWidth - 35);
        pdf.text(titleLines, 20, yPosition);
        yPosition += titleLines.length * 5 + 3;

        pdf.setFont('helvetica', 'normal');
        const recLines = pdf.splitTextToSize(insight.recommendation, pageWidth - 35);
        pdf.text(recLines, 20, yPosition);
        yPosition += recLines.length * 4 + 8;
      });
    }
  });

  // CHARTS (if enabled and available)
  if (options.includeCharts) {
    pdf.addPage();
    yPosition = 20;
    pdf.setFontSize(16);
    pdf.setFont('helvetica', 'bold');
    pdf.text('Performance Charts', 15, yPosition);
    yPosition += 10;

    // Capture chart element and add to PDF
    // Note: Chart needs a class 'performance-chart' to be found
    const chartElement = document.querySelector('.performance-chart');
    if (chartElement) {
      try {
        const canvas = await html2canvas(chartElement as HTMLElement);
        const imgData = canvas.toDataURL('image/png');
        const imgWidth = pageWidth - 30;
        const imgHeight = (canvas.height * imgWidth) / canvas.width;
        pdf.addImage(imgData, 'PNG', 15, yPosition, imgWidth, imgHeight);
      } catch (err) {
        console.warn("Could not calculate chart image", err);
      }
    }
  }

  // FOOTER on all pages
  const pageCount = pdf.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    pdf.setPage(i);
    pdf.setFontSize(8);
    pdf.setTextColor(150, 150, 150);
    pdf.text(
      `Generated by AdPilot • Page ${i} of ${pageCount}`,
      pageWidth / 2,
      pageHeight - 10,
      { align: 'center' }
    );
  }

  // SAVE
  const fileName = `AdPilot_Report_${new Date().toISOString().split('T')[0]}.pdf`;
  pdf.save(fileName);
}
