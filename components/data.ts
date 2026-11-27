export type CivicReport = {
  id: string;
  dbId?: string;
  title: string;
  area: string;
  category: string;
  status: string;
  supports: number;
  updated: string;
  description: string;
};

export const demoReports: CivicReport[] = [
  { id: "CV-DEMO-241", title: "Streetlight out near Lakeview bus stop", area: "Lakeview · Ward 08", category: "Street lighting", status: "Under Review", supports: 38, updated: "2 hours ago", description: "The streetlight beside the bus stop has been out for several nights, making the crossing difficult to see after dark." },
  { id: "CV-DEMO-239", title: "Water pooling near the school crossing", area: "Green Park · Ward 04", category: "Roads & footpaths", status: "Assigned", supports: 26, updated: "Yesterday", description: "Rainwater collects at the pedestrian crossing outside the school entrance. The drain may be blocked." },
  { id: "CV-DEMO-231", title: "Overflowing public bin at Central Park", area: "Central Park · Ward 11", category: "Waste & cleanliness", status: "In Progress", supports: 21, updated: "2 days ago", description: "The public bin near the north entrance has been full for a few days. Litter is beginning to spread onto the path." },
];

export const demoProjects = [
  { name: "Footpath renewal — Market Street", area: "Market Street · Ward 02", progress: 68, source: "Source not verified", date: "Updated 12 Nov 2026" },
  { name: "Community park accessibility upgrades", area: "Riverside · Ward 06", progress: 35, source: "Source not verified", date: "Updated 08 Nov 2026" },
  { name: "Storm drain improvement, Phase 1", area: "Green Park · Ward 04", progress: 100, source: "Source not verified", date: "Updated 02 Nov 2026" },
];

export const statusSteps = ["Submitted", "Under Review", "Verified", "Assigned", "Work Initiated", "In Progress", "Resolved", "Closed"];
