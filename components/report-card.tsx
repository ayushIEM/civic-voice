"use client";

import Link from "next/link";
import { useState } from "react";
import type { CivicReport } from "@/components/data";
import { getSupabase } from "@/lib/supabase";
import { Toast } from "@/components/site";

export function ReportCard({ report, isDemo = true }: { report: CivicReport; isDemo?: boolean }) {
  const [supports, setSupports] = useState(report.supports);
  const [supported, setSupported] = useState(false);
  const [message, setMessage] = useState("");

  async function support() {
    if (supported) { setMessage("You’ve already supported this report."); return; }
    if (isDemo) { setMessage("Demonstration report — sign-in and voting require connected Supabase."); return; }
    const supabase = getSupabase();
    if (!supabase) { setMessage("Connect Supabase to support reports."); return; }
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) { setMessage("Sign in to support a report."); return; }
    if (!report.dbId) { setMessage("This report cannot be changed from the current view."); return; }
    const { error } = await supabase.from("complaint_votes").insert({ complaint_id: report.dbId, user_id: user.id });
    if (error) { setMessage(error.code === "23505" ? "You’ve already supported this report." : error.message); return; }
    setSupported(true);
    setSupports((value) => value + 1);
    setMessage("Thanks for adding your support.");
  }

  return <article className="report-card">
    <div className="card-meta"><span className="category-chip">{report.category}</span><span className="status-chip">{report.status}</span></div>
    <h3><Link href={`/reports/${encodeURIComponent(report.id)}`}>{report.title}</Link></h3>
    <p>{report.description}</p>
    <div className="location-meta">⌖ {report.area} <span>·</span> {report.updated}</div>
    <div className="card-bottom"><span>{isDemo && <DemoTag />}{report.id}</span><button className={supported ? "support-button supported" : "support-button"} onClick={support} aria-label={`Support report, ${supports} supports`}>♡ {supports}</button></div>
    <Toast message={message} onClose={() => setMessage("")} />
  </article>;
}

function DemoTag() { return <span className="demo-inline">DEMO</span>; }
