"use client";

import Link from "next/link";
import { useState } from "react";

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <header className="site-header">
        <div className="wrap header-inner">
          <Link className="brand" href="/" aria-label="Janakalyan home"><span className="brand-mark" aria-hidden="true">J</span><span>Jana<span className="accent">kalyan</span><small>COMMUNITY · PARTICIPATION · PROGRESS</small></span></Link>
          <button className="mobile-toggle" aria-expanded={open} aria-label="Toggle navigation" onClick={() => setOpen(!open)}>☰</button>
          <nav className={open ? "nav nav-open" : "nav"} aria-label="Main navigation">
            <Link href="/reports" onClick={() => setOpen(false)}>Explore reports</Link><Link href="/projects" onClick={() => setOpen(false)}>Projects</Link><Link href="/announcements" onClick={() => setOpen(false)}>Updates</Link><Link href="/volunteer" onClick={() => setOpen(false)}>Volunteer</Link>
          </nav>
          <div className="header-buttons"><Link className="nav-dashboard" href="/dashboard">My dashboard</Link><Link className="button button-outline button-small" href="/auth">Sign in</Link></div>
        </div>
      </header>
      <div className="independent-notice"><span className="notice-dot" />Independent community platform. Not affiliated with the Government of West Bengal.</div>
    </>
  );
}

export function SiteFooter() {
  return <footer className="site-footer"><div className="wrap footer-top"><Link className="brand" href="/"><span className="brand-mark" aria-hidden="true">J</span><span>Jana<span className="accent">kalyan</span><small>COMMUNITY · PARTICIPATION · PROGRESS</small></span></Link><p>An independent place for communities to connect and take part.</p><nav aria-label="Footer"><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/help">Help</Link><Link href="/contact">Contact</Link><Link href="/admin">Admin</Link></nav></div><div className="wrap footer-bottom"><span>© 2026 Janakalyan · Independent community platform</span><span>Not affiliated with the Government of West Bengal</span></div></footer>;
}

export function DemoNotice({ children = "Demonstration data" }: { children?: React.ReactNode }) {
  return <span className="demo-label">{children}</span>;
}

export function Toast({ message, onClose }: { message: string; onClose: () => void }) {
  if (!message) return null;
  return <div className="toast" role="status">{message}<button aria-label="Dismiss message" onClick={onClose}>×</button></div>;
}
