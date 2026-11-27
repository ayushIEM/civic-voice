"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { demoProjects, demoReports, type CivicReport } from "@/components/data";
import { ReportCard } from "@/components/report-card";
import { DemoNotice } from "@/components/site";
import { getSupabase } from "@/lib/supabase";

type SectionName = "reports" | "projects" | "announcements" | "volunteer" | "admin";

const copy: Record<SectionName, { eyebrow: string; title: string; intro: string }> = {
  reports: { eyebrow: "COMMUNITY ISSUE BOARD", title: "Local reports", intro: "Search and follow reports shared by neighbours. All listings below are demonstration data." },
  projects: { eyebrow: "COMMUNITY PROJECTS", title: "See what’s taking shape", intro: "Project information must be sourced and verified before it is represented as official." },
  announcements: { eyebrow: "SCHEMES & ANNOUNCEMENTS", title: "Information, with its source", intro: "We never invent official information. These examples intentionally have no claimed authority or source." },
  volunteer: { eyebrow: "COMMUNITY VOLUNTEERING", title: "Give a little time", intro: "All opportunities must be free and explicitly voluntary. Demonstration listing; no application is sent." },
  admin: { eyebrow: "RESTRICTED ACCESS", title: "Administration", intro: "Admin access is limited to authorised, area-scoped staff with MFA. This demo includes no privileged console." },
};

export function SectionPage({ section }: { section: SectionName }) {
  const [allReports, setAllReports] = useState<CivicReport[]>(demoReports);
  const [loadingReports, setLoadingReports] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All categories");
  const [area, setArea] = useState("");
  const [sort, setSort] = useState("Most Supported");
  const definition = copy[section];
  const supabase = getSupabase();
  useEffect(() => {
    let active = true;
    async function loadReports() {
      if (section !== "reports" || !supabase) return;
      setLoadingReports(true);
      const { data, error } = await supabase.rpc("public_complaint_board");
      if (!active) return;
      if (error) {
        setAllReports([]);
      } else {
        const rows = (data || []) as Array<{ id: string; tracking_id: string; title: string; description: string; locality_label: string; status: string; category: string; support_count: number; updated_at: string }>;
        setAllReports(rows.map((row) => ({
          id: row.tracking_id, dbId: row.id, title: row.title, description: row.description,
          area: `${row.locality_label} · approximate`, category: row.category, status: row.status,
          supports: Number(row.support_count), updated: new Date(row.updated_at).toLocaleDateString(),
        })));
      }
      setLoadingReports(false);
    }
    void loadReports();
    return () => { active = false; };
  }, [section, supabase]);
  const reports = useMemo(() => {
    let rows = allReports.filter((item) => `${item.title} ${item.area} ${item.category}`.toLowerCase().includes(query.toLowerCase()));
    if (category !== "All categories") rows = rows.filter((item) => item.category === category);
    if (area) rows = rows.filter((item) => item.area.toLowerCase().includes(area.toLowerCase()));
    if (sort === "Most Supported" || sort === "Area Trending") rows = [...rows].sort((a, b) => b.supports - a.supports);
    if (sort === "Recently Reported") rows = [...rows].reverse();
    if (sort === "Recently Updated") rows = [...rows].sort((a, b) => a.updated.localeCompare(b.updated));
    return rows;
  }, [allReports, query, category, area, sort]);

  return <main className="wrap page-wrap">
    <div className="page-heading"><div><span className="eyebrow">{definition.eyebrow}</span><h1>{definition.title}</h1><p>{definition.intro}</p></div>
      {section === "reports" && <Link className="button button-primary" href="/report">＋ Report a problem</Link>}
    </div>
    {section === "reports" && <>
      <div className="filters"><label>Search reports<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Title, area or keyword" /></label><label>Category<select value={category} onChange={(event) => setCategory(event.target.value)}><option>All categories</option><option>Roads & footpaths</option><option>Street lighting</option><option>Waste & cleanliness</option></select></label><label>Area<input value={area} onChange={(event) => setArea(event.target.value)} placeholder="Any area" /></label></div>
      <div className="sort-tabs" aria-label="Report views">{["Most Supported", "Recently Reported", "Recently Updated", "Area Trending"].map((item) => <button key={item} className={sort === item ? "selected" : ""} onClick={() => setSort(item)}>{item}</button>)}</div>
      {loadingReports ? <div className="empty-panel" role="status">Loading reports…</div> : reports.length ? <div className="report-grid">{reports.map((report) => <ReportCard key={report.id} report={report} isDemo={!report.dbId} />)}</div> : <div className="empty-panel"><h2>No reports found</h2><p>Try changing your search or filters.</p><button className="text-button" onClick={() => { setQuery(""); setArea(""); setCategory("All categories"); }}>Clear filters</button></div>}
      <p className="caption"><DemoNotice /> {!supabase ? "These are sample reports, not official complaints." : "Reports are citizen submissions, not official complaints."}</p>
    </>}
    {section === "projects" && <><div className="project-list">{demoProjects.map((project) => <article className="project-row" key={project.name}><div className="project-art">⌂</div><div className="project-content"><DemoNotice /><h2>{project.name}</h2><p>⌖ {project.area} · {project.date}</p><div className="progress-caption">Illustrative progress <b>{project.progress}%</b></div><div className="progress-track"><span style={{ width: `${project.progress}%` }} /></div><p className="caption">Publishing department and source: {project.source}. Not verified.</p></div><Link className="text-link" href="/projects/details">Details →</Link></article>)}</div></>}
    {section === "announcements" && <div className="notice-list">{["Community information session", "Local services information"].map((title) => <article className="notice-card" key={title}><span className="notice-symbol">↗</span><div><DemoNotice /><h2>{title}</h2><p>Illustrative placeholder only. No official source has been verified for this demonstration.</p><p><b>Publishing authority:</b> Not verified · <b>Source URL:</b> Not provided</p><p>Publication / expiry: Not verified · Last checked: Not verified</p></div></article>)}</div>}
    {section === "volunteer" && <div className="volunteer-card"><div><span className="free-chip">✓ FREE & VOLUNTARY</span><h2>Saturday park clean-up</h2><p>Riverside Park · Saturday, 9:00–11:00 am</p><p>Eligibility: All ages welcome · Skills: None required · Gloves provided</p><DemoNotice /><p className="caption">Demonstration opportunity. No real application will be submitted.</p></div><Link className="button button-primary" href="/auth">Sign in to apply</Link></div>}
    {section === "admin" && <div className="empty-panel admin-panel"><span className="admin-lock">▣</span><h2>Authorised administrators only</h2><p>No public admin interface is enabled in this demonstration. Production admin tooling must require MFA, server-verified roles, and area-scoped permissions.</p><Link className="button button-outline" href="/auth">Sign in</Link></div>}
  </main>;
}

export function DemoHomepage() {
  return <main>
    <section className="hero wrap"><div className="hero-copy"><span className="eyebrow">A BETTER NEIGHBOURHOOD STARTS TOGETHER</span><h1>Your neighbourhood.<br /><span>Your voice.</span></h1><p>See what’s happening nearby, report the things that need attention, and follow progress — all in one community space.</p><div className="hero-buttons"><Link className="button button-primary" href="/report">＋ Report a problem</Link><Link className="button button-outline" href="/reports">Explore local reports →</Link></div><div className="hero-trust"><span className="avatar-dots">J A M +</span><span>Neighbours making their voices count<br /><b>One report at a time</b></span></div></div><div className="hero-art" aria-label="Illustration of neighbours in a community"><div className="sun" /><div className="hills" /><div className="house">⌂</div><div className="tree">♣</div><div className="art-card"><b>✓ Neighbourhood care</b><small>Starts with you</small></div><div className="art-caption">Small actions. Meaningful change.</div></div></section>
    <section className="wrap stat-strip"><div><b>248</b><span>Neighbourhood reports</span></div><div><b>76</b><span>Updates shared</span></div><div><b>12</b><span>Areas represented</span></div><DemoNotice /></section>
    <section className="wrap home-section"><div className="section-title"><div><span className="eyebrow">YOUR COMMUNITY, IN THE LOOP</span><h2>Local reports</h2><p>See what neighbours are noticing and follow progress together.</p></div><Link className="text-link" href="/reports">View all reports →</Link></div><div className="report-grid">{demoReports.map((report) => <ReportCard key={report.id} report={report} />)}</div><p className="caption"><DemoNotice /> Sample reports for product demonstration. Not official complaints.</p></section>
    <section className="how-section"><div className="wrap how-inner"><div><span className="eyebrow">A SIMPLE WAY TO TAKE PART</span><h2>Good things happen when we speak up.</h2><p>Janakalyan helps neighbours share what needs attention and stay informed as their community responds.</p><Link className="text-link" href="/help">How Janakalyan works →</Link></div><div className="steps"><div><b>01</b><span><strong>Notice something?</strong><small>Share a local concern with an approximate location.</small></span></div><div><b>02</b><span><strong>Neighbours join in</strong><small>Support a report and follow its updates.</small></span></div><div><b>03</b><span><strong>Follow the progress</strong><small>See updates. No government response or resolution is promised.</small></span></div></div></div></section>
    <section className="wrap home-section"><div className="section-title"><div><span className="eyebrow">SEE WHAT’S TAKING SHAPE</span><h2>Community projects</h2><p>Public project information shared for community awareness.</p></div><Link className="text-link" href="/projects">Explore projects →</Link></div><div className="project-grid">{demoProjects.map((project) => <article className="project-tile" key={project.name}><div className="project-art">⌂</div><DemoNotice /><h3>{project.name}</h3><p>⌖ {project.area}</p><div className="progress-caption">Illustrative progress <b>{project.progress}%</b></div><div className="progress-track"><span style={{ width: `${project.progress}%` }} /></div><p className="caption">Source not verified · Demonstration data</p></article>)}</div></section>
    <section className="updates-band"><div className="wrap updates-inner"><div><span className="eyebrow">INFORMATION, WITH ITS SOURCE</span><h2>Stay in the know.</h2><p>Official information must link to the publishing authority. Samples are placeholders only.</p><Link className="button button-outline" href="/announcements">Browse announcements →</Link></div><div className="placeholder-notice"><DemoNotice /><h3>Community information session</h3><p>Illustrative placeholder. No official source has been verified.</p><small>Authority: Not verified · Last checked: Not verified</small></div></div></section>
    <section className="wrap volunteer-teaser"><div><span className="eyebrow">GIVE A LITTLE TIME</span><h2>Make a difference, together.</h2><p>Find free, voluntary neighbourhood activities.</p></div><Link className="button button-primary" href="/volunteer">Explore opportunities →</Link></section>
    <section className="dashboard-cta"><div className="wrap"><span className="eyebrow">YOUR JANAKALYAN</span><h2>Your neighbourhood, at a glance.</h2><p>Manage your reports, followed issues, notifications and privacy settings.</p><Link className="button button-primary" href="/dashboard">Open my dashboard →</Link></div></section>
  </main>;
}
