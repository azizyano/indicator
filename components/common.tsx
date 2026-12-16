"use client";
import { useId, useRef, useState } from "react";
import {
  CircleHelp,
  FlaskConical,
  Radio,
  Share2,
  Copy,
  Check,
  X,
  Info,
} from "lucide-react";
import { Button } from "./ui/button";
export function Mode({ demo }: { demo: boolean }) {
  return (
    <span className={"mode " + (demo ? "" : "live")}>
      {demo ? <FlaskConical /> : <Radio />}
      {demo ? "Simulated data" : "Live mode"}
    </span>
  );
}
export function InfoTip({ text }: { text: string }) {
  const id = useId();
  return (
    <span className="tip">
      <button aria-label="More information" aria-describedby={id}>
        <Info size={15} />
      </button>
      <span role="tooltip" id={id}>
        {text}
      </span>
    </span>
  );
}
export function CopyButton({
  value,
  label = "Copy",
}: {
  value: string;
  label?: string;
}) {
  const [status, set] = useState("");
  return (
    <Button
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          set("Copied");
        } catch {
          set("Select text manually");
        }
        setTimeout(() => set(""), 2500);
      }}
    >
      {status ? <Check /> : <Copy />}
      {status || label}
    </Button>
  );
}
export function Share({ date, mode }: { date: string; mode: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [value, set] = useState("");
  return (
    <>
      <Button
        onClick={() => {
          set(
            location.origin +
              "/daily?date=" +
              date.slice(0, 10) +
              "&mode=" +
              mode,
          );
          dialog.current?.showModal();
        }}
      >
        <Share2 />
        Share
      </Button>
      <dialog className="panel" ref={dialog}>
        <div className="row">
          <h2>Share daily summary</h2>
          <Button
            variant="ghost"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </Button>
        </div>
        <p>
          {mode} · {date.slice(0, 10)}
        </p>
        <input
          value={value}
          readOnly
          onClick={(e) => e.currentTarget.select()}
        />
        <div className="flex items-center gap-5 mt-4">
          <CopyButton value={value} label="Copy link" />
          <a
            href={
              "https://www.linkedin.com/sharing/share-offsite/?url=" +
              encodeURIComponent(value)
            }
          >
            LinkedIn
          </a>
          <a
            href={
              "https://twitter.com/intent/tweet?url=" +
              encodeURIComponent(value)
            }
          >
            X
          </a>
        </div>
      </dialog>
    </>
  );
}
export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="empty">
      <CircleHelp size={22} />
      {children}
    </div>
  );
}
