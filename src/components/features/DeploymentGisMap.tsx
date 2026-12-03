'use client';

import dynamic from 'next/dynamic';

export const DeploymentGisMap = dynamic(() => import('./DeploymentGisMapInner'), {
  ssr: false,
  loading: () => (
    <div className="flex h-[440px] w-full items-center justify-center rounded-xl border border-border bg-[#eef5f8] dark:bg-[#0e222f] text-xs font-medium text-muted-foreground">
      Loading Pujada Bay Leaflet GIS Map...
    </div>
  ),
});
