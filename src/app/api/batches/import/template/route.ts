import { NextResponse } from 'next/server';

const CSV_TEMPLATE = [
  'batchCode,title,profileKey,totalUnits,taguiboClayPct,calapaganClayPct,fineSandPct,waterPct,kilnPeakTempC,firingDurationHours,clayBasePct,portlandCementPct,volcanicAshPozzolanPct,coconutFiberPct,curingDurationDays,status,notes',
  'RT-2025-101,Pujada Bay ACRPF Terracotta Kiln Lot A,TERRACOTTA_KILN,29,67.0,3.9,3.9,25.2,1040,13,,,,,,VALIDATED_READY,Migrated from Oct 2025 ACRPF Reyes kiln logbook',
  'RT-2023-102,Pujada Bay Historical Stabilized Archive B,STABILIZED_CLAY,16,,,,,,,60,18,10,6,24,FULLY_DEPLOYED,Migrated from 2023 capstone reference logbook p. 14',
].join('\n');

export async function GET() {
  return new NextResponse(CSV_TEMPLATE, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition':
        'attachment; filename="ReefTrack-ACRPF-Logbook-Import-Template.csv"',
    },
  });
}
