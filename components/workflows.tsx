"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { demoReports, statusSteps } from "@/components/data";
import { DemoNotice, Toast } from "@/components/site";
import { ReportCard } from "@/components/report-card";
import { getSupabase } from "@/lib/supabase";

type DemoSubmission = { id: string; title: string; description: string; area: string; category: string };
const demoStorageKey = "civic-voice-demo-reports";

export function ReportForm() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Roads & footpaths");
  const [area, setArea] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [fileName, setFileName] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const supabase = getSupabase();

  function useLocation() {
    if (!navigator.geolocation) { setMessage("Location is unavailable. Enter your area manually."); return; }
    setMessage("Requesting location permission…");
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      setLatitude(coords.latitude.toFixed(2));
      setLongitude(coords.longitude.toFixed(2));
      setMessage("Approximate location added. Review and adjust it before submitting.");
    }, () => setMessage("Location permission was not granted. Please enter your area manually."), { enableHighAccuracy: false, timeout: 8000 });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    try {
      if (supabase) {
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        if (!user) { router.push("/auth?next=%2Freport"); return; }
        const { data: trackingId, error } = await supabase.rpc("submit_complaint", {
          p_title: title.trim(), p_description: description.trim(), p_category: category,
          p_locality_label: area.trim(),
          p_public_latitude: latitude ? Number(Number(latitude).toFixed(2)) : null,
          p_public_longitude: longitude ? Number(Number(longitude).toFixed(2)) : null,
        });
        if (error) throw error;
        if (!trackingId || typeof trackingId !== "string") throw new Error("The report was saved, but its tracking ID could not be confirmed.");
        if (fileName) setMessage("Report saved. Evidence upload is not enabled until server-side image inspection is configured.");
        router.push(`/reports/${encodeURIComponent(trackingId)}`);
        return;
      }

      const trackingId = `CV-DEMO-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
      const stored: DemoSubmission = { id: trackingId, title: title.trim(), description: description.trim(), area: `${area.trim()} · approximate`, category };
      const existing = JSON.parse(localStorage.getItem(demoStorageKey) || "[]") as DemoSubmission[];
      localStorage.setItem(demoStorageKey, JSON.stringify([stored, ...existing]));
      router.push(`/reports/${encodeURIComponent(trackingId)}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to submit. Please try again.");
    } finally { setLoading(false); }
  }

  return <main className="narrow-wrap page-wrap"><div className="page-heading"><div><span className="eyebrow">HELP YOUR COMMUNITY</span><h1>Report a local problem</h1><p>This is not an official government complaint. Please don’t include personal or sensitive information.</p></div></div>
    {!supabase && <div className="inline-notice"><DemoNotice /> Demonstration mode: submissions stay in this browser only and are not sent to any agency.</div>}
    <form className="form-panel" onSubmit={submit}>
      <label>What needs attention?<input required minLength={5} maxLength={100} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="A short, clear title" /></label>
      <label>Tell us more<textarea required minLength={10} maxLength={3000} rows={5} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Describe the issue and how it affects your neighbourhood" /></label>
      <label>Category<select value={category} onChange={(event) => setCategory(event.target.value)}><option>Roads & footpaths</option><option>Waste & cleanliness</option><option>Street lighting</option><option>Water & drainage</option><option>Parks & public spaces</option><option>Other</option></select></label>
      <label>Area, locality or nearby landmark<input required maxLength={120} value={area} onChange={(event) => setArea(event.target.value)} placeholder="e.g. Lakeview, near the community hall" /></label>
      <fieldset><legend>Approximate map pin <span>(optional)</span></legend><p className="field-hint">Public coordinates are rounded to approximately 1 km. Exact home locations are never published.</p><button className="button button-outline location-button" type="button" onClick={useLocation}>⌖ Use my location</button><div className="coordinate-fields"><label>Latitude<input inputMode="decimal" value={latitude} onChange={(event) => setLatitude(event.target.value)} placeholder="Optional" /></label><label>Longitude<input inputMode="decimal" value={longitude} onChange={(event) => setLongitude(event.target.value)} placeholder="Optional" /></label></div></fieldset>
      <label>Photo evidence <span className="field-hint">(optional · JPG/PNG · up to 5 MB)</span><input type="file" accept="image/jpeg,image/png" onChange={(event) => { const file = event.target.files?.[0]; if (!file) { setFileName(""); return; } if (!["image/jpeg", "image/png"].includes(file.type) || file.size > 5 * 1024 * 1024) { event.target.value = ""; setMessage("Choose a JPG or PNG smaller than 5 MB."); return; } setFileName(file.name); }} /></label>
      {fileName && <p className="field-hint">Selected: {fileName}. It will not be uploaded by this starter until secure server-side signature validation and metadata stripping are configured.</p>}
      <div className="privacy-preview"><b>Privacy preview</b><p>Your name and email are private. Public reports show the area and optional approximate location, not your exact location. Check photos for identifying details before sharing.</p></div>
      {message && <p className="form-message" role="status">{message}</p>}
      <button className="button button-primary button-full" disabled={loading}>{loading ? "Submitting…" : "Submit report"}</button><p className="form-footnote">Submitting does not contact a government agency or guarantee a response.</p>
    </form>
  </main>;
}

export function AuthForm() {
  const [mode, setMode] = useState<"signin" | "signup" | "reset" | "update">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const supabase = getSupabase();

  useEffect(() => {
    if (!supabase) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setMode("update");
        setMessage("Choose a new password for your account.");
      }
    });
    return () => subscription.unsubscribe();
  }, [supabase]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) { setMessage("Demonstration mode: authentication is not available until Supabase is configured."); return; }
    setBusy(true); setMessage("");
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${window.location.origin}/dashboard` } });
        if (error) throw error;
        setMessage("Check your inbox to verify your email before signing in.");
      } else if (mode === "reset") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/auth` });
        if (error) throw error;
        setMessage("If an account exists for that email, a password reset link has been sent.");
      } else if (mode === "update") {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        setMode("signin");
        setPassword("");
        setMessage("Password updated. You can now sign in with your new password.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        window.location.assign("/dashboard");
      }
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to continue. Please try again."); }
    finally { setBusy(false); }
  }

  return <main className="narrow-wrap page-wrap"><div className="auth-card"><span className="eyebrow">JANAKALYAN ACCOUNT</span><h1>{mode === "signin" ? "Sign in" : mode === "signup" ? "Create your account" : mode === "reset" ? "Reset your password" : "Choose a new password"}</h1><p>Your email stays private and is never shown on public reports.</p>
    {!supabase && <div className="inline-notice"><DemoNotice /> Account actions require Supabase connection.</div>}
    <form className="form-panel form-plain" onSubmit={submit}>{mode !== "update" && <label>Email address<input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label>}{mode !== "reset" && <label>Password<input required type="password" minLength={8} autoComplete={mode === "signin" ? "current-password" : "new-password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" /></label>}
      {message && <p className="form-message" role="status">{message}</p>}<button className="button button-primary button-full" disabled={busy || !supabase}>{busy ? "Please wait…" : mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : mode === "reset" ? "Send reset link" : "Update password"}</button>
    </form>
    <div className="auth-links">{mode === "signin" && <button className="text-button" onClick={() => { setMode("reset"); setMessage(""); }}>Forgot password?</button>}{mode !== "update" && <span>{mode === "signin" || mode === "reset" ? "New to Janakalyan?" : "Already have an account?"} <button className="text-button" onClick={() => { setMode(mode === "signin" || mode === "reset" ? "signup" : "signin"); setMessage(""); }}>{mode === "signin" || mode === "reset" ? "Create an account" : "Sign in"}</button></span>}</div>
    <small>Email verification is required. Account deletion requests are available from the dashboard.</small>
  </div></main>;
}

export function Dashboard() {
  const [userEmail, setUserEmail] = useState("");
  const [reports, setReports] = useState<Array<{ tracking_id: string; title: string; status: string; created_at: string }>>([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const supabase = getSupabase();

  useEffect(() => {
    let active = true;
    async function load() {
      if (!supabase) { setMessage("Connect Supabase to sign in and view private dashboard data. This demo does not create an account."); setLoading(false); return; }
      const { data: { user }, error } = await supabase.auth.getUser();
      if (!active) return;
      if (error) { setMessage(error.message); setLoading(false); return; }
      if (!user) { setMessage("Sign in to see your reports, followed issues, notifications and settings."); setLoading(false); return; }
      setUserEmail(user.email || "");
      const { data, error: reportsError } = await supabase.from("complaints").select("tracking_id,title,status,created_at").eq("author_id", user.id).order("created_at", { ascending: false });
      if (!active) return;
      if (reportsError) setMessage(reportsError.message);
      else setReports(data || []);
      setLoading(false);
    }
    void load();
    return () => { active = false; };
  }, [supabase]);

  async function deleteAccountRequest() {
    if (!supabase) { setMessage("Demonstration mode: account deletion requests are unavailable."); return; }
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) { setMessage("Sign in before requesting account deletion."); return; }
    const { error } = await supabase.from("privacy_requests").insert({ user_id: user.id, request_type: "account_deletion" });
    setMessage(error ? error.message : "Account deletion request submitted for administrator review.");
  }

  async function signOut() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) setMessage(error.message);
    else window.location.assign("/");
  }

  return <main className="wrap page-wrap"><div className="page-heading"><div><span className="eyebrow">YOUR COMMUNITY, WITH JANAKALYAN</span><h1>My dashboard</h1><p>Manage your reports, followed issues, notifications and privacy.</p></div>{userEmail && <button className="button button-outline" onClick={signOut}>Sign out</button>}</div>
    {!supabase && <div className="inline-notice"><DemoNotice /> Personal dashboard features require connected Supabase.</div>}
    {loading ? <div className="empty-panel" role="status">Loading your account…</div> : message && <div className="empty-panel"><p>{message}</p>{!userEmail && <Link className="button button-primary" href="/auth">Sign in</Link>}</div>}
    {userEmail && <><div className="detail-panel"><p>Signed in as <b>{userEmail}</b> <span className="private-note">This email is not public.</span></p><div className="dash-tabs"><button className="selected">My reports</button><button onClick={() => setMessage("Followed reports are available after enabling the followed-report view.")}>Following</button><button onClick={() => setMessage("In-app notifications will appear here when notification triggers are configured.")}>Notifications</button><button onClick={() => setMessage("Profile editing can be enabled using the profiles table.")}>Profile settings</button></div>{reports.length ? <div className="my-report-list">{reports.map((report) => <Link key={report.tracking_id} href={`/reports/${encodeURIComponent(report.tracking_id)}`}><b>{report.title}</b><span>{report.tracking_id} · {report.status}</span></Link>)}</div> : <p>No reports submitted yet.</p>}<button className="danger-link" onClick={deleteAccountRequest}>Request account deletion</button></div></>}
  </main>;
}

export function ReportDetails({ id }: { id: string }) {
  const [report, setReport] = useState<{ id: string; title: string; description: string; area: string; category: string; status: string; supports: number; isDemo: boolean } | null>(null);
  const [message, setMessage] = useState("");
  const [comment, setComment] = useState("");
  const [comments, setComments] = useState<Array<{ body: string; created_at: string }>>([]);
  const supabase = getSupabase();

  useEffect(() => {
    let active = true;
    async function load() {
      const local = JSON.parse(localStorage.getItem(demoStorageKey) || "[]") as DemoSubmission[];
      const localReport = local.find((row) => row.id === id);
      const sample = demoReports.find((row) => row.id === id);
      if (localReport) {
        if (active) setReport({ id, title: localReport.title, description: localReport.description, area: localReport.area, category: localReport.category, status: "Submitted", supports: 0, isDemo: true });
        return;
      }
      if (sample) {
        if (active) setReport({ id, title: sample.title, description: sample.description, area: sample.area, category: sample.category, status: sample.status, supports: sample.supports, isDemo: true });
        return;
      }
      if (!supabase) return;
      const { data, error } = await supabase.from("complaints").select("id,tracking_id,title,description,locality_label,status,complaint_categories(name)").eq("tracking_id", id).single();
      if (error) { if (active) setMessage(error.message === "JSON object requested, multiple (or no) rows returned" ? "Report not found." : error.message); return; }
      if (active && data) {
        const { data: count, error: countError } = await supabase.rpc("public_complaint_support_count", { target_complaint: data.id });
        const { data: commentRows, error: commentError } = await supabase.from("complaint_comments").select("body,created_at").eq("complaint_id", data.id).order("created_at", { ascending: true });
        if (!active) return;
        if (countError) setMessage(countError.message);
        if (commentError) setMessage(commentError.message);
        setComments(commentRows || []);
        setReport({ id: data.id, title: data.title, description: data.description, area: `${data.locality_label} · approximate location`, category: (data.complaint_categories as unknown as { name: string })?.name || "Community", status: data.status, supports: Number(count || 0), isDemo: false });
      }
    }
    void load();
    return () => { active = false; };
  }, [id, supabase]);

  async function follow() {
    if (!report || report.isDemo) { setMessage("Demonstration reports cannot be followed in an account."); return; }
    if (!supabase) return;
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) { setMessage("Sign in to follow updates."); return; }
    const { error } = await supabase.from("complaint_follows").insert({ complaint_id: report.id, user_id: user.id });
    setMessage(error ? (error.code === "23505" ? "You’re already following this report." : error.message) : "You’re following this report.");
  }

  async function support() {
    if (!report || report.isDemo) { setMessage("Demonstration reports cannot be supported in an account."); return; }
    if (!supabase) return;
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) { setMessage("Sign in to support this report."); return; }
    const { error } = await supabase.from("complaint_votes").insert({ complaint_id: report.id, user_id: user.id });
    if (error) { setMessage(error.code === "23505" ? "You’ve already supported this report." : error.message); return; }
    setReport({ ...report, supports: report.supports + 1 });
    setMessage("Thanks for adding your support.");
  }

  async function addComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!report || report.isDemo || !supabase) { setMessage("Comments are unavailable for demonstration reports."); return; }
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) { setMessage("Sign in to comment."); return; }
    const { data, error } = await supabase.from("complaint_comments").insert({ complaint_id: report.id, author_id: user.id, body: comment.trim() }).select("body,created_at").single();
    setMessage(error ? error.message : "Comment submitted.");
    if (!error && data) { setComments((current) => [...current, data]); setComment(""); }
  }

  if (!report) return <main className="narrow-wrap page-wrap"><div className="empty-panel"><h1>{message || "Loading report…"}</h1><Link className="text-link" href="/reports">← Back to reports</Link></div></main>;
  const currentStep = statusSteps.indexOf(report.status);
  return <main className="narrow-wrap page-wrap"><p><Link className="text-link" href="/reports">← All reports</Link></p><article className="detail-panel"><div className="card-meta"><span className="category-chip">{report.category}</span><span className="status-chip">{report.status}</span></div><div className="detail-heading"><h1>{report.title}</h1><DemoNotice>{report.isDemo ? "Demonstration data" : `Tracking ID ${id}`}</DemoNotice></div><p>{report.description}</p><p className="location-meta">⌖ {report.area} · Approximate public location</p><p className="tracking-id">Public tracking ID: <b>{report.isDemo ? id : id}</b></p>
      <div className="detail-actions"><button className="button button-primary" onClick={support}>♡ Support ({report.supports})</button><button className="button button-outline" onClick={follow}>Follow updates</button><Link className="button button-outline" href="/auth">Flag content</Link></div>
      <section className="timeline-section"><h2>Progress timeline</h2>{statusSteps.map((step, index) => <div key={step} className={index === currentStep ? "timeline-item timeline-current" : "timeline-item"}><i /> <div><b>{step}</b><small>{index === 0 ? "Report received" : index === currentStep ? "Current status · Demonstration update" : index < currentStep ? "Status history available when connected" : "No update yet"}</small></div></div>)}{["Rejected", "Duplicate"].includes(report.status) && <p>An explanation is required for rejected or duplicate reports.</p>}</section>
      <section className="comments-section"><h2>Community comments</h2>{report.isDemo ? <p>Comments are not enabled for sample content.</p> : <>{comments.length ? comments.map((item, index) => <p className="comment-row" key={`${item.created_at}-${index}`}>{item.body}<small>{new Date(item.created_at).toLocaleString()}</small></p>) : <p>No comments yet.</p>}<form onSubmit={addComment}><label htmlFor="comment">Add a comment</label><textarea id="comment" required maxLength={1500} value={comment} onChange={(event) => setComment(event.target.value)} /><button className="button button-primary">Post comment</button></form></>}</section>
      {message && <p className="form-message" role="status">{message}</p>}<p className="form-footnote">Platform update, not an official government response. No response or resolution is guaranteed.</p></article></main>;
}

export function PolicyPage({ page }: { page: "privacy" | "terms" | "help" | "contact" }) {
  const content = {
    privacy: ["Privacy", "We collect only information needed to operate the service. Account details are private; public locations are approximate by default. Review evidence for identifying details before submitting. Retention and deletion periods must be configured before real public use."],
    terms: ["Terms of use", "Janakalyan is an independent community platform. Reports submitted here are not official complaints. Do not submit private, harmful, or unlawful content. We do not promise a government response or resolution. Sample listings are demonstration data."],
    help: ["Help", "Use the report form to share a local concern, then follow its status using the public tracking ID. In demonstration mode, reports stay in this browser only. To report inappropriate content in a connected deployment, sign in and use the report menu."],
    contact: ["Contact", "This demonstration does not accept support requests. A verified contact channel and response policy should be configured before public launch."],
  }[page];
  return <main className="narrow-wrap page-wrap"><span className="eyebrow">JANAKALYAN</span><h1>{content[0]}</h1><article className="detail-panel policy-copy"><p>{content[1]}</p>{page === "privacy" && <><h2>Location & evidence</h2><p>Location permission is requested only after you choose to use it. Public coordinates are approximate. We do not run background location tracking. Evidence uploads are not enabled in this starter pending server-side validation and metadata removal.</p><h2>Account requests</h2><p>Connected users can submit an account-deletion request from the dashboard. Retention, identity verification and fulfilment workflows need to be configured and reviewed before production.</p></>}</article></main>;
}
