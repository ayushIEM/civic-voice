import Link from "next/link";
import { DemoNotice } from "@/components/site";

export default function ProjectDetailsPage() {
  return <main className="wrap page-wrap">
    <p><Link className="text-link" href="/projects">← All projects</Link></p>
    <div className="page-heading"><div><span className="eyebrow">PROJECT DETAILS</span><h1>Footpath renewal — Market Street</h1><p>Market Street · Ward 02</p></div><DemoNotice /></div>
    <article className="detail-panel"><p>This project is illustrative demonstration content, not verified public information.</p><dl className="detail-list"><div><dt>Publishing department</dt><dd>Not verified</dd></div><div><dt>Source URL</dt><dd>No verified official source provided</dd></div><div><dt>Dates</dt><dd>Not verified</dd></div><div><dt>Progress</dt><dd>Illustrative only · 68%</dd></div></dl><h2>Updates & documents</h2><p>No sourced documents or official updates are available in this demonstration.</p><h2>Community feedback</h2><p>Sign in is required to leave feedback. Ratings are unavailable for this sample project.</p><Link className="button button-outline" href="/auth">Sign in</Link></article>
  </main>;
}
