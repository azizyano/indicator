"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import {
  CodeXml,
  Sun,
  Moon,
  Menu,
  X,
  ChevronDown,
  BookOpen,
  Radio,
  Boxes,
  ArrowUpRight,
} from "lucide-react";
import { Button } from "./ui/button";
export function Logo() {
  return (
    <span className="logo">
      <svg
        viewBox="0 0 48 46"
        width="39"
        height="40"
        fill="none"
        aria-hidden="true"
      >
        <path
          fill="var(--purple)"
          d="M47 10 40 5Q28 1 28 14C28 19 33 25 32 30Q30 37 18 32L4 24 13 37Q28 46 37 34C43 25 27 9 39 10L42 11Z"
        />
        <path fill="#a388ff" d="M1 9Q16 19 29 25L22 24 7 19 28 31 14 27Z" />
        <path fill="#d5c9ff" d="M1 9 27 23 11 19Z" />
      </svg>
      SwanClock<span>AI</span>
    </span>
  );
}
const links = [
  ["Overview", "/"],
  ["Cyber Risk", "/cyber-risk"],
  ["Research", "/research"],
  ["Historical Lab", "/lab"],
  ["Spectral Lab", "/ssie"],
  ["Methodology", "/methodology"],
];
export function Nav() {
  const path = usePathname(),
    [open, setOpen] = useState(false),
    [dev, setDev] = useState(false),
    [light, setLight] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function close(e: Event) {
      if (!wrap.current?.contains(e.target as Node)) {
        setDev(false);
        setOpen(false);
      }
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        setDev(false);
      }
    }
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  return (
    <header>
      <div className="shell nav" ref={wrap}>
        <Link href="/" aria-label="SwanClock AI home">
          <Logo />
        </Link>
        <nav className={open ? "open" : ""}>
          {links.map(([label, url]) => (
            <Link
              key={url}
              href={url}
              onClick={() => setOpen(false)}
              className={path === url ? "selected" : ""}
            >
              {label}
            </Link>
          ))}
          <div className="dev">
            <button aria-expanded={dev} onClick={() => setDev(!dev)}>
              Developers <ChevronDown size={14} />
            </button>
            {dev && (
              <div
                className="dropdown panel"
                onClick={() => {
                  setOpen(false);
                  setDev(false);
                }}
              >
                <Link href="/api-docs">
                  <BookOpen />
                  API reference
                </Link>
                <Link href="/builder">
                  <Boxes />
                  Widget builder
                </Link>
                <Link href="/sources">
                  <Radio />
                  Data sources
                </Link>
              </div>
            )}
          </div>
        </nav>
        <div className="actions">
          <Button asChild className="embed">
            <Link href="/builder">
              <CodeXml />
              Embed widget
            </Link>
          </Button>
          <Button
            variant="ghost"
            aria-label="Toggle theme"
            onClick={() => {
              document.documentElement.classList.toggle("light");
              setLight(!light);
            }}
          >
            {light ? <Moon /> : <Sun />}
          </Button>
          <Button
            variant="ghost"
            className="mobile"
            aria-expanded={open}
            aria-label="Menu"
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </Button>
        </div>
      </div>
    </header>
  );
}
export function Footer({ telegram }: { telegram?: string }) {
  return (
    <footer className="shell">
      <div>
        <Logo />
        <p>
          Detect emerging risks. Understand market anomalies. Stay informed.
        </p>
        <p>Experimental research only. No trading recommendations.</p>
      </div>
      <div className="footerlinks">
        {[
          ["About", "/about"],
          ["Donate to SwanClock", "/support"],
          ["Daily summary", "/daily"],
          ["Scenario Lab", "/scenarios"],
          ["Source status", "/sources"],
          ["Research notes", "/research-notes"],
          ["API docs", "/api-docs"],
          ["Widget", "/builder"],
          ["Privacy", "/privacy"],
          ["Terms", "/terms"],
          ["Disclaimer", "/disclaimer"],
        ].map(([label, url]) => (
          <Link href={url} key={url}>
            {label}
          </Link>
        ))}
        {telegram && (
          <a href={"https://t.me/" + telegram}>
            Telegram <ArrowUpRight size={14} />
          </a>
        )}
      </div>
    </footer>
  );
}
