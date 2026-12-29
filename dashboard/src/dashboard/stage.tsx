import * as React from "react";
import { ArrowsOutSimpleIcon } from "@phosphor-icons/react";

import { CanvasShell, useToolcraftDispatch, useToolcraftSelector } from "@/toolcraft/runtime/react";
import { Button, PanelSurface, ToggleGroup, ToggleGroupItem } from "@/toolcraft/ui";
import { lookOf } from "../../../tools/system.js";
import { inAddress, mixOf, mixable, screensOfChange, systemOf, take, type Change, type Go, type Mix, type Place, type Project, type System } from "./data";
import { type Draft, type Drafts } from "./draft";
import { Screen, urlOf, type Said } from "./screen";
import { quiet } from "./words";

export const LEFT = 280;
export const RIGHT = 400;
const WIDTHS = { phone: 390, laptop: 1280 };
const SHEET = 900;
const SLIM = 640; // so three looks and a mix fit next to each other
const SMALLEST = 0.25; // the canvas can't zoom out further

// file is what is in the frame. click: what a click on it does. Without one, the screen itself gets the click.
type Frame = { key: string; file: string; commit: string; name: string; idea?: string; codes: string[]; pair?: string; sheet?: boolean; old?: boolean; css?: string; click?: "rules" | "open" | "start"; pick?: boolean };

function framesOf(project: Project, part: string, place: Place, change: Change | undefined, system: System | undefined, mix: Mix | undefined): Frame[] {
  if (change) return screensOfChange(project, change).flatMap((file) => {
    const name = project.screens.find((s) => s.file === file)?.name ?? file.replace(/^.*\/|\.html.*$/g, "").replaceAll("-", " ");
    const status = change.screens.find((s) => s.path === file.split("?")[0])?.status;
    return [
      ...(status !== "A" && change.parent ? [{ key: change.parent + file, file, commit: change.parent, name, idea: "Before", codes: [], pair: change.hash + file }] : []),
      ...(status !== "D" ? [{ key: change.hash + file, file, commit: change.hash, name, idea: status === "A" ? "New" : "After", codes: [], pair: change.parent + file }] : []),
    ];
  });
  const { commit } = project;
  if (part === "system" && !system && mixable(project).length) {
    const page = (look: string) => `design/looks/${place.view === "parts" ? "system" : "page"}.html?mix=${look}`;
    const sheet = place.view === "parts";
    return [
      ...(mix ? [{ key: "mix", file: page(inAddress(mix)), sheet, commit, name: "Your mix", codes: [] }] : []),
      ...mixable(project).map((s) => ({ key: page(s.look), file: page(s.look), css: s.file, sheet, commit, name: s.name, idea: s.idea, codes: [], ...(mix ? { pick: true } : { click: "start" as const }) })),
    ];
  }
  const sheets = part === "system" ? (system ? [system] : project.systems) : [];
  return [
    ...sheets.map((s) => ({ key: `sheet ${s.file}`, file: s.page || s.file, old: !s.page, css: s.file, sheet: true, commit, name: s.name, idea: s.idea, codes: [], click: system ? undefined : "open" as const })),
    ...project.screens.filter((s) => part === "product" || s.feature === part || (part === "system" && s.css === system?.file))
      .map((s) => ({ key: s.file, file: s.file, css: s.css, commit, name: part === "system" && s.look ? "On a real screen" : s.name, idea: part === "system" ? "" : s.idea, codes: s.codes,
        click: part === "system" ? undefined : s.look && mixable(project).length ? "start" as const : "rules" as const })),
  ];
}

type Drawn = { height: number; picture: string };

function ScreenFrame({ frame, url, tall, width, height, state, onDrawn, onSay, onPick, onTry, system, behind, draft, fonts, show, look }: {
  url: string; tall?: boolean; system?: System; behind?: System; draft?: Draft; fonts: Drafts["fonts"]; frame: Frame; width: number; height: number; state: "picked" | "quiet" | "normal"; show: string; look: string;
  onDrawn: (drawn: Partial<Drawn>) => void; onSay: (said: Said, element: HTMLIFrameElement) => void; onPick?: () => void; onTry?: () => void;
}) {
  const zoom = useToolcraftSelector((s) => s.canvas.zoom);
  const page = React.useRef<HTMLIFrameElement>(null);
  const label = { start: `Start with ${frame.name}`, open: `Open ${frame.name}`, rules: `Show the rules of ${frame.name}` };
  return (
    <div className="relative self-start transition-opacity duration-200" style={{ width, gridRow: tall ? "1 / span 99" : undefined, opacity: state === "quiet" ? 0.3 : 1 }}>
      <div className="absolute bottom-full left-0 flex origin-bottom-left items-center gap-2 pb-2 whitespace-nowrap" style={{ transform: `scale(${Math.min(100 / zoom, 2.4)})` }}>
        <span className="text-xs font-medium">{frame.name}</span>
        {frame.idea ? <span className={`max-w-32 truncate text-xs ${quiet}`}>{frame.idea}</span> : null}
        {onTry ? <Button size="sm" variant="outline" aria-label={`Try ${frame.name}`} onPointerDown={(e) => e.stopPropagation()} onClick={onTry}><ArrowsOutSimpleIcon />Try it</Button> : null}
      </div>
      <Screen frame={page} url={url} title={`${frame.name} ${frame.idea ?? ""}`} kind={frame.pair ? "canvas compare" : "canvas"} scrolling="no" tabIndex={-1}
        system={system} behind={behind ?? system} draft={draft} fonts={fonts} tell={frame.pick || look ? { pick: Boolean(frame.pick), show, zoom: zoom / 100 } : undefined}
        className={`block border-0 ${frame.click ? "pointer-events-none" : ""}`} style={{ width, height }}
        onSay={(said) => {
          if (said.missing) onDrawn({ height: 0 });
          else if (said.height || said.picture) onDrawn(said);
          else onSay(said, page.current!);
        }} />
      {frame.click ? <button type="button" onClick={onPick} aria-label={label[frame.click]} title={label[frame.click]}
        className="absolute inset-0 cursor-pointer outline-offset-4 hover:outline-2 hover:outline-[color:var(--accent)]" /> : null}
      {state === "picked" ? <div className="pointer-events-none absolute inset-0 outline-offset-4" style={{ outline: `${300 / zoom}px solid var(--accent)` }} /> : null}
    </div>
  );
}

export function Stage({ project, part, place, change, go, drafts, show }: { show: string; drafts: Drafts; project: Project; part: string; place: Place; change?: Change; go: Go }) {
  const dispatch = useToolcraftDispatch();
  const start = useToolcraftSelector((s) => s.canvas.offset);
  const size = place.size === "laptop" ? "laptop" : "phone";
  const [drawn, setDrawn] = React.useState<Record<string, Drawn>>({});
  const [placed, setPlaced] = React.useState("");
  const grid = React.useRef<HTMLDivElement>(null);
  const dragged = React.useRef(false);
  const system = systemOf(project, place);
  const mix = mixOf(project, place);
  const choosing = part === "system" && !change && !system && mixable(project).length > 0;
  const frames = framesOf(project, part, place, change, system, mix).filter((f) => {
    const [own, other] = [drawn[f.key + size], drawn[f.pair + size]];
    return own?.height !== 0 && !(own?.picture && own.picture === other?.picture);
  });

  // As many next to each other as stay large enough to read, and a before never without its after.
  const room = window.innerWidth - LEFT - RIGHT - 80;
  const fitting = Math.max(1, Math.floor(room / ((WIDTHS[size] + 64) * 0.3)));
  const sheet = choosing ? SLIM : SHEET;
  const wide = choosing && place.view !== "parts" ? WIDTHS[size] : sheet;
  const sheets = system ? (room >= (SHEET + 64 + WIDTHS[size]) * SMALLEST ? 2 : 1) : Math.max(1, Math.floor((room + 76) / ((wide + 64) * SMALLEST))); // may use the margin, so all three fit on a laptop
  const columns = Math.min(frames.length || 1, part === "system" && !change ? sheets : change && fitting > 1 ? fitting - (fitting % 2) : fitting);

  // "width" opens the screens large enough to read, from the top. "all" shows everything at once.
  const fit = (how: "width" | "all") => {
    const [w, h] = [grid.current!.offsetWidth, grid.current!.offsetHeight];
    const high = window.innerHeight - 170;
    const zoom = Math.max(100 * SMALLEST, Math.floor(100 * Math.min(1, room / w, how === "all" ? high / h : 1)));
    const tall = (h * zoom) / 100;
    dispatch({ type: "canvas.setViewport", zoom, offset: { x: (LEFT - RIGHT) / 2 - (w * zoom) / 200, y: tall > high ? 100 - window.innerHeight / 2 : 10 - tall / 2 } });
  };
  // Only when other screens are shown, so never while somebody is looking around.
  const shown = frames.map((f) => f.key).join() + size;
  React.useEffect(() => {
    if (!frames.length || placed === shown || !frames.every((f) => drawn[f.key + size]?.height)) return;
    fit("width");
    setPlaced(shown);
  });

  // Dragging moves the canvas. Toolcraft itself also has the wheel, pinch and the space bar.
  const drag = (event: React.PointerEvent<HTMLDivElement>) => {
    dragged.current = false;
    if (event.button !== 0 || event.pointerType === "touch") return;
    const [x, y] = [event.clientX, event.clientY];
    const move = (e: PointerEvent) => {
      if (!dragged.current && Math.hypot(e.clientX - x, e.clientY - y) < 5) return;
      dragged.current = true;
      dispatch({ type: "canvas.setOffset", offset: { x: start.x + e.clientX - x, y: start.y + e.clientY - y } });
    };
    const stop = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", stop); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
  };

  // The wheel belongs to the canvas, also when the mouse is on a screen that is alive.
  const hear = ({ picked, wheel, x = 0, y = 0, go: link }: Said, element: HTMLIFrameElement) => {
    if (picked && mix) go({ mix: inAddress(take(mix, picked.part, picked.look)) });
    if (wheel) {
      const box = element.getBoundingClientRect();
      const scale = box.width / element.offsetWidth;
      element.dispatchEvent(new WheelEvent("wheel", { ...wheel, clientX: box.left + x * scale, clientY: box.top + y * scale, bubbles: true, cancelable: true }));
    }
    if (link) setNote("Links work when you press Try it.");
  };
  const [note, setNote] = React.useState("");
  React.useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(""), 4000); return () => clearTimeout(t); }, [note]);

  const feature = project.features.find((f) => f.id === part);
  return (
    <>
      <div className="absolute inset-0 cursor-grab active:cursor-grabbing" onPointerDown={drag} onClickCapture={(e) => { if (dragged.current) e.stopPropagation(); }}>
        <CanvasShell renderDefaultMedia={false}>
          <div ref={grid} className="absolute grid w-max gap-x-16 gap-y-32" style={{
            gridTemplateColumns: `repeat(${columns}, max-content)`,
            opacity: placed === shown ? 1 : 0, // not before they are in place
          }}>
            {frames.map((frame) => (
              <ScreenFrame key={frame.key + size} frame={frame} url={frame.old ? `${project.at}/system/${frame.commit}/${frame.file}` : urlOf(project, frame.commit, frame.file)} tall={frame.sheet && !!system && columns > 1} width={frame.sheet ? sheet : WIDTHS[size]} fonts={drafts.fonts} show={show} look={mix ? mix.base : ""}
                system={project.systems.find((s) => s.file === frame.css)} behind={frame.key === "mix" && mix ? project.systems.find((s) => s.look === lookOf(mix, "colours")) : undefined} draft={frame.css ? drafts.of(frame.css) : undefined} height={drawn[frame.key + size]?.height ?? 800}
                state={place.code ? (frame.codes.some((c) => c === place.code || c.startsWith(`${place.code}.`)) ? "picked" : "quiet") : place.screen === frame.file && !frame.sheet ? "picked" : "normal"}
                onDrawn={(d) => setDrawn((all) => ({ ...all, [frame.key + size]: { ...(all[frame.key + size] ?? { height: 800, picture: "" }), ...d } }))}
                onSay={(said, element) => hear(said, element)}
                onTry={frame.old ? undefined : () => go({ live: `${frame.commit === project.commit ? "" : `${frame.commit}:`}${frame.file}` })}
                onPick={{
                  start: () => go({ part: "system", mix: frame.css?.match(/look-[a-z]/)?.[0], screen: "", code: "", tab: "", view: place.view }),
                  open: () => go({ screen: frame.css, tab: "" }),
                  rules: () => go({ part: project.screens.find((s) => s.file === frame.file)?.feature, screen: place.screen === frame.file ? "" : frame.file, code: "", tab: "" }),
                }[frame.click ?? "rules"]} />
            ))}
          </div>
        </CanvasShell>
      </div>

      <div className="pointer-events-none absolute top-2.5 flex justify-center" style={{ left: LEFT + 20, right: RIGHT + 20 }}>
        <PanelSurface className="pointer-events-auto flex max-w-full items-center gap-2 rounded-lg p-1">
          {change ? (
            <>
              <span className="truncate pl-2 text-xs">{frames.length ? "The screens before and after this change" : "Nothing on the screens looks different after this change"}</span>
              <Button size="sm" variant="outline" onClick={() => go({ change: "" })}>Back to now</Button>
            </>
          ) : null}
          {choosing ? (
            <ToggleGroup aria-label="What to look at" value={[place.view === "parts" ? "parts" : "page"]} onValueChange={(next) => next[0] && go({ view: next[0] === "parts" ? "parts" : "" })}>
              <ToggleGroupItem value="page">The page</ToggleGroupItem>
              <ToggleGroupItem value="parts">All parts</ToggleGroupItem>
            </ToggleGroup>
          ) : null}
          {part === "system" && !change && !system && (!choosing || place.view === "parts") ? (choosing ? null : <span className="truncate px-2 text-xs">Click one to see it large and to change it</span>) : <ToggleGroup aria-label="Size of the screens" value={[size]} onValueChange={(next) => next[0] && go({ size: String(next[0]) })}>
            <ToggleGroupItem value="phone">Phone</ToggleGroupItem>
            <ToggleGroupItem value="laptop">Laptop</ToggleGroupItem>
          </ToggleGroup>}
          <Button size="sm" variant="ghost" disabled={!frames.length} onClick={() => fit("all")}>Show all</Button>
        </PanelSurface>
      </div>

      {note ? <p role="status" className="pointer-events-none absolute bottom-16 rounded-lg bg-[color:var(--popover)] px-3 py-2 text-center text-xs" style={{ left: LEFT + 40, right: RIGHT + 40 }}>{note}</p> : null}

      {!frames.length && !change ? (
        <div className="pointer-events-none absolute inset-y-0 flex items-center justify-center" style={{ left: LEFT + 20, right: RIGHT + 20 }}>
          <div className="max-w-xs text-center">
            <p className="text-sm font-medium">No screens drawn yet</p>
            <p className={`mt-1 text-xs/relaxed ${quiet}`}>{feature ? `${feature.name} has its rules, but nobody has drawn it. The designer agent draws the screens when the work on it starts.` : project.features.length ? "This branch has no screens." : "First comes the plan with the first specs. Then you get three design systems here to choose from."}</p>
          </div>
        </div>
      ) : null}
    </>
  );
}
