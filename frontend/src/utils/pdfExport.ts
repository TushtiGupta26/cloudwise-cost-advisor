import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { EstimateResult } from '../types';

function pdfMoney(value: number): string {
  return `Rs. ${value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

/**
 * Bonus feature: Client-side PDF scenario report export.
 * Uses jsPDF + jspdf-autotable so it works instantaneously with zero server disk writes.
 */
export function exportScenarioPdf(estimate: EstimateResult, scenarioTitle = 'CloudWise Scenario Report') {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const { recommendation, costs, workload, elasticity, mixedPlanDetails, breakEven, systemParams } =
    estimate;

  // Header bar
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setTextColor(56, 189, 248);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('CloudWise — Cost & Service Model Report', 14, 13);
  doc.setTextColor(226, 232, 240);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`${scenarioTitle}  |  ABES Cloud Rate Card (Simulated)  |  ${new Date().toLocaleDateString('en-IN')}`, 14, 21);

  let y = 36;

  // Recommendation summary
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('1. Recommended Architecture', 14, y);
  y += 4;

  autoTable(doc, {
    startY: y,
    theme: 'grid',
    headStyles: { fillColor: [2, 132, 199] },
    styles: { fontSize: 9, cellPadding: 3 },
    head: [['Decision', 'Choice', 'Rule', 'Reasoning']],
    body: [
      ['Service Model', recommendation.serviceModel, recommendation.serviceRuleId, recommendation.serviceReason],
      ['Deployment Model', recommendation.deploymentModel, recommendation.deploymentRuleId, recommendation.deploymentReason],
    ],
    columnStyles: {
      0: { cellWidth: 30, fontStyle: 'bold' },
      1: { cellWidth: 24, fontStyle: 'bold' },
      2: { cellWidth: 14 },
      3: { cellWidth: 'auto' },
    },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 8;

  // Workload summary
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('2. Workload Inputs & System Parameters', 14, y);
  y += 4;

  autoTable(doc, {
    startY: y,
    theme: 'striped',
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [51, 65, 85] },
    head: [['Metric', 'Value', 'System Parameter', 'Value']],
    body: [
      ['Users', String(workload.users), 'Target Utilisation', `${Math.round(systemParams.targetUtilisation * 100)}%`],
      ['Peak / Avg Traffic', `${recommendation.metrics.peakRps} / ${recommendation.metrics.avgRps} req/s`, 'Minimum Instances', String(systemParams.minInstances)],
      ['Storage / Data-out', `${workload.storageGb} GB / ${workload.dataOutGb} GB`, 'Scale-up Delay', `${systemParams.scaleUpDelayHours} hour`],
      [
        'Flags',
        `OS: ${workload.osControlNeeded ? 'Yes' : 'No'}, Campus: ${workload.dataOnCampus ? 'Yes' : 'No'}, Spike: +${workload.spikePercent || 0}%`,
        'Billing Month',
        `${systemParams.daysPerMonth} days (${systemParams.hoursPerMonth} hrs)`,
      ],
    ],
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 8;

  // Monthly Cost Comparison
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('3. Monthly Cost Comparison (30-Day Month)', 14, y);
  y += 4;

  autoTable(doc, {
    startY: y,
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [15, 23, 42] },
    head: [['Option', 'Compute', 'Storage', 'Transfer Out', 'Total / Month']],
    body: costs.primaryComparison.map((row) => [
      row.name + (row.id === costs.cheapestOverall.id ? ' (Cheapest)' : ''),
      pdfMoney(row.computeCost),
      row.bundledStorageAndTransfer ? 'Bundled (Rs. 0)' : pdfMoney(row.storageCost),
      row.bundledStorageAndTransfer ? 'Bundled (Rs. 0)' : pdfMoney(row.transferCost),
      pdfMoney(row.totalCost),
    ]),
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 8;

  // Elasticity + Mixed Plan + Break-even Highlights
  const sim = elasticity.simulations[elasticity.defaultOptionId];
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('4. Elasticity, Mixed Plan & Break-Even Highlights', 14, y);
  y += 4;

  autoTable(doc, {
    startY: y,
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [2, 132, 199] },
    head: [['Analysis', 'Key Result']],
    body: [
      [
        `Elasticity (${sim.optionName})`,
        `Peak ${sim.peakInstances} inst | Over-provisioning waste avoided: ${sim.overProvisioningWastePct}% | Saved vs fixed peak: ${pdfMoney(sim.monthlySavedByScaling)}/mo | SLA breach hours: ${sim.breachCount}`,
      ],
      [
        'Optimal Mixed Plan',
        `${mixedPlanDetails.best.vmName}: ${mixedPlanDetails.best.reservedInstances} reserved + up to ${mixedPlanDetails.best.maxOnDemandInstances} on-demand = ${pdfMoney(mixedPlanDetails.best.totalCost)}/mo (saves ${pdfMoney(mixedPlanDetails.best.savingsVsPureOnDemand)} vs pure on-demand)`,
      ],
      [
        'On-Premise Break-Even',
        `${breakEven.serversNeeded} server(s) upfront ${pdfMoney(breakEven.upfrontCost)} + ${pdfMoney(breakEven.onPremMonthlyRecurring)}/mo recurring. vs Best On-Demand: ${breakEven.summaries[0]?.statusText}. vs Mixed: ${breakEven.summaries[2]?.statusText}.`,
      ],
    ],
    columnStyles: { 0: { cellWidth: 50, fontStyle: 'bold' } },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 8;

  if (sim.breachHours.length > 0 && y < 245) {
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('5. SLA Breach Hours (1-Hour Scale-Up Delay)', 14, y);
    y += 4;

    autoTable(doc, {
      startY: y,
      theme: 'striped',
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [225, 29, 72] },
      head: [['Hour', 'Traffic (req/s)', 'Needed', 'Active', 'Actual Util %']],
      body: sim.breachHours.slice(0, 12).map((b) => [
        b.label,
        String(b.rps),
        String(b.neededInstances),
        String(b.activeInstances),
        `${b.actualUtilisationPct}%${b.isHardOverload ? ' (OVERLOAD)' : ''}`,
      ]),
    });
  }

  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('All prices are simulated using the fictional ABES Cloud rate card. No real charges apply.', 14, 289);

  const safeName = scenarioTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'cloudwise-report';
  doc.save(`${safeName}.pdf`);
}
