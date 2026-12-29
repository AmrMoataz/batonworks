import * as React from "react";
import { ArrowClockwiseIcon, XIcon } from "@phosphor-icons/react";

import { Button, ToggleGroup, ToggleGroupItem } from "@/toolcraft/ui";
import { lookOf } from "../../../tools/system.js";
import { inAddress, mixOf, type Go, type Place, type Project, type System } from "./data";
import { paint, type Draft, type Drafts } from "./draft";
import { line, quiet } from "./words";

// What a screen says to the dashboard, see server/frame.js.
export type Said = {
  missing?: boolean; height?: number; picture?: string; go?: string; close?: boolean; picked?: { part: string; look: string };
  wheel?: WheelEventInit; x?: number; y?: number;
};

// One real, living screen: the file itself, with its own scripts. It is on an address of its own, so the two only send each other messages.
export function Screen({ url, title, kind, system, draft, fonts, behind = system, tell = NOTHING, onSay, frame: given, ...rest }: {
  url: string; title: string; kind: string; system?: System; draft?: Draft; behind?: System; fonts: Drafts["fonts"]; tell?: Record<string, unknown>; onSay: (said: Said) => void; frame?: React.RefObject<HTMLIFrameElement | null>;
} & Pick<React.ComponentProps<"iframe">, "className" | "style" | "scrolling" | "tabIndex">) {
  const own = React.useRef<HTMLIFrameElement>(null);
  const frame = given ?? own;
  const [ready, setReady] = React.useState(0);
  const say = React.useRef(onSay);
  say.current = onSay;
  React.useEffect(() => {
    const hear = ({ source, data }: MessageEvent) => {
      if (!data?.screen || source !== frame.current?.contentWindow) return;
      if (data.screen.ready) setReady((n) => n + 1); else say.current(data.screen);
    };
    window.addEventListener("message", hear);
    return () => window.removeEventListener("message", hear);
  }, []);
  const send = (what: object) => ready && frame.current?.contentWindow?.postMessage(what, "*");
  const text = JSON.stringify(tell);
  React.useEffect(() => { send(JSON.parse(text)); }, [ready, text]);
  React.useEffect(() => { if (system && draft) send(paint(system, draft, fonts)); }, [ready, system, draft, fonts]);
  const page = draft?.page ?? behind?.values.find((v) => v.name === "page")?.value ?? "white";
  return <iframe ref={frame} name={kind} title={title} src={url} sandbox="allow-scripts allow-same-origin allow-forms" {...rest} style={{ background: page, ...rest.style }} />;
}
const NOTHING = {};

export const urlOf = (project: Project, commit: string, file: string) => `${project.at}/files/${commit}/${file}`;

// A screen in its real size: scroll it, click it, type in it. A link goes to the screen of that page.
export function Live({ project, place, go, drafts }: { project: Project; place: Place; go: Go; drafts: Drafts }) {
  const [, commit = project.commit, file = ""] = place.live?.match(/^(?:([0-9a-f]{40}):)?(.+)$/) ?? [];
  const [round, setRound] = React.useState(0);
  const [rate, setRate] = React.useState(1);
  const [note, setNote] = React.useState("");
  const screen = project.screens.find((s) => s.file === file);
  const sheet = project.systems.find((s) => s.page === file);
  const mix = mixOf(project, place);
  const name = screen?.name ?? sheet?.name ?? (mix && file.endsWith(`?mix=${inAddress(mix)}`) ? "Your mix" : "A screen from before");
  const system = commit === project.commit ? sheet ?? project.systems.find((s) => s.file === screen?.css) : undefined;
  const behind = system ?? project.systems.find((s) => mix && s.look === lookOf(mix, "colours"));
  const phone = place.size !== "laptop";
  const close = () => go({ live: "" });
  React.useEffect(() => setNote(""), [file]);
  const box = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    box.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const say = ({ go: link, close: closed, missing }: Said) => {
    if (closed) close();
    if (missing) setNote("This screen does not exist in this version.");
    if (!link) return;
    const path = (address: string) => `/${address.replace(/^\w+:\/\/[^/]+/, "").replace(/[?#].*$/, "").replace(/^\/+|\/+$/g, "")}`;
    const to = project.screens.find((s) => !s.look && s.url && path(s.url) === path(link));
    if (to) go({ live: to.file }); else setNote(`This goes to ${path(link)}. Nobody has drawn that screen yet.`);
  };
  return (
    <div ref={box} role="dialog" aria-modal="true" aria-label={name} tabIndex={-1} className="fixed inset-0 z-50 flex flex-col bg-[color:var(--background)] outline-none">
      <header className={`flex items-center gap-3 border-b px-3 py-2 ${line}`}>
        <h2 className="text-sm font-semibold">{name}</h2>
        <p role="status" className={`min-w-0 flex-1 truncate text-xs ${note ? "text-[color:var(--attention)]" : quiet}`}>{note || "This is the real thing: scroll, click and type."}</p>
        <ToggleGroup aria-label="Size of the screen" value={[phone ? "phone" : "laptop"]} onValueChange={(next) => next[0] && go({ size: String(next[0]) })}>
          <ToggleGroupItem value="phone">Phone</ToggleGroupItem><ToggleGroupItem value="laptop">Laptop</ToggleGroupItem>
        </ToggleGroup>
        <ToggleGroup aria-label="Speed of the movement" value={[String(rate)]} onValueChange={(next) => next[0] && setRate(Number(next[0]))}>
          <ToggleGroupItem value="1">Normal</ToggleGroupItem><ToggleGroupItem value="0.2">Slow</ToggleGroupItem>
        </ToggleGroup>
        <Button size="sm" variant="outline" onClick={() => setRound(round + 1)}><ArrowClockwiseIcon />Start again</Button>
        <Button size="sm" variant="outline" onClick={close}><XIcon />Close</Button>
      </header>
      <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto">
        <Screen key={`${file}${round}`} kind="try" url={urlOf(project, commit, file)} title={name} system={system} behind={behind} draft={system ? drafts.of(system.file) : undefined} fonts={drafts.fonts} tell={{ rate, bars: !phone }} onSay={say}
          className={phone ? "h-[min(844px,calc(100%-32px))] w-[390px] shrink-0 rounded-[28px] border-0 shadow-[0_0_0_8px_#17181b,0_0_0_9px_#ffffff2e]" : "size-full border-0"} />
      </div>
    </div>
  );
}
