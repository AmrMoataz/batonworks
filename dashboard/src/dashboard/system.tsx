import * as React from "react";

import {
  Button, Color, Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList, getFontPickerCatalog, Input, PanelSurface, Slider, Tabs, TabsContent, TabsList, TabsTrigger,
} from "@/toolcraft/ui";
import { get, systemOf, type Go, type Place, type Project, type System, type Value } from "./data";
import { History } from "./details";
import { contrast, firstFont, toHex, type Draft, type Drafts } from "./draft";
import { Choose } from "./mix";
import { line, link, quiet, Text } from "./words";

// Text on what is behind it. Below 4.5 to 1 many people can't read it.
const PAIRS = [["text", "page"], ["text", "card"], ["muted", "page"], ["muted", "card"], ["accent-text", "accent"]];
function hardToRead(system: System, draft: Draft, name: string) {
  const now = (n: string) => draft[n] ?? system.values.find((v) => v.name === n)?.value ?? "";
  const before = (n: string) => system.values.find((v) => v.name === n)?.value ?? "";
  if (draft[name] === undefined) return undefined;
  const [front, back] = PAIRS.find((p) => p.includes(name) && p.every(now) && contrast(now(p[0]), now(p[1])) < Math.min(4.5, contrast(before(p[0]), before(p[1])))) ?? [];
  const title = (n: string) => system.values.find((v) => v.name === n)!.title;
  return front && back && `${front === "accent-text" ? title(front) : `${title(front)} on "${title(back)}"`} is now hard to read: ${contrast(now(front), now(back)).toFixed(1)} to 1. It needs 4.5.`;
}

const families = getFontPickerCatalog().map((f) => f.family);
const PX = (value: string) => parseFloat(value) * (value.endsWith("rem") ? 16 : 1);

function Row({ value, changed, onBack, note, says, children }: { value: Value; changed: boolean; onBack: () => void; note?: string; says?: string; children: React.ReactNode }) {
  return (
    <li>
      <div className="grid grid-cols-[1fr_156px] items-center gap-3">
        <div className="min-w-0">
          <p className="text-xs-plus">{value.title}</p>
          {changed ? <button type="button" className={`${link} cursor-pointer text-xs`} onClick={onBack}>Put back</button> : says ? <p className={`text-xs ${quiet}`}>{says}</p> : null}
        </div>
        {children}
      </div>
      {note ? <p role="status" className="mt-1.5 text-xs/relaxed text-[color:var(--attention)]">{note}</p> : null}
    </li>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode[] }) {
  return children.length ? <section className={`border-b px-3.5 py-4 ${line}`}><h3 className="mb-3 text-xs font-semibold">{title}</h3><ul className="space-y-3">{children}</ul></section> : null;
}

function Controls({ system, draft, drafts }: { system: System; draft: Draft; drafts: Drafts }) {
  const of = (...kinds: Value["kind"][]) => system.values.filter((v) => kinds.includes(v.kind));
  const row = (v: Value, note: string | undefined, control: React.ReactNode) => (
    <Row key={v.name} value={v} changed={draft[v.name] !== undefined} says={v.says} note={note} onBack={() => drafts.change(system, v, undefined)}>{control}</Row>
  );
  return (
    <>
      <Group title="Colours">
        {of("colour").map((v) => row(v, hardToRead(system, draft, v.name),
          <Color name={v.title} hex={toHex(draft[v.name] ?? v.value).toUpperCase()} onValueChange={({ hex }) => {
            if (/^#[0-9a-f]{6}$/i.test(hex)) drafts.change(system, v, hex.toLowerCase() === toHex(v.value).toLowerCase() ? undefined : hex.toLowerCase());
          }} />))}
      </Group>
      <Group title="Fonts">
        {of("font").map((v) => {
          const now = draft[v.name] ?? firstFont(v.value);
          const font = drafts.fonts[now];
          return row(v, font?.error ?? (font && !font.faces ? "Getting this font..." : undefined),
            <Combobox items={[...new Set([...system.fonts, ...families])]} limit={50} value={now} onValueChange={(next) => next && drafts.change(system, v, next)}>
              <ComboboxInput aria-label={`Font for ${v.title.toLowerCase()}`} placeholder="Find a font" />
              <ComboboxContent>
                <ComboboxEmpty>No free font has this name.</ComboboxEmpty>
                <ComboboxList>{(name: string) => <ComboboxItem key={name} value={name}>{name}</ComboboxItem>}</ComboboxList>
              </ComboboxContent>
            </Combobox>);
        })}
      </Group>
      <Group title="Sizes and corners">
        {of("size", "corner").map((v) => {
          const unit = v.value.endsWith("rem") ? "rem" : "px";
          const [min, max, step] = v.kind === "size" ? [12, 24, 0.5] : [0, 40, 1];
          return (
            <li key={v.name}>
              <Slider name={v.title} min={min} max={max} step={step} unit="px" value={PX(draft[v.name] ?? v.value)} baseValue={PX(v.value)}
                onValueChange={(px) => drafts.change(system, v, px === PX(v.value) ? undefined : unit === "rem" ? `${+(px / 16).toFixed(4)}rem` : `${px}px`)} />
            </li>
          );
        })}
      </Group>
      <p className={`px-3.5 py-4 text-xs/relaxed ${quiet}`}>You see every change at once, and nobody else does until you save. Shades that are mixed from a colour follow by themselves.</p>
    </>
  );
}

function Save({ project, system, draft, drafts, go, refresh }: { project: Project; system: System; draft: Draft; drafts: Drafts; go: Go; refresh: () => void }) {
  const [why, setWhy] = React.useState("");
  const [state, setState] = React.useState<{ busy?: boolean; error?: string }>({});
  const count = Object.keys(draft).length;
  const shared = !project.branch.startsWith("feature/");
  const ready = Object.values(draft).every((d) => !drafts.fonts[d] || drafts.fonts[d].faces);
  const save = async () => {
    setState({ busy: true });
    try {
      const saved = await get<{ branch: string; link?: string }>("/api/system", { branch: project.branch, commit: project.commit, file: system.file, values: draft, why });
      drafts.clear(system.file);
      setWhy("");
      setState({});
      drafts.setSaved({ file: system.file, shared, ...saved });
      if (saved.branch !== project.branch) go({ branch: saved.branch });
    } catch (e) {
      setState({ error: (e as Error).message });
    }
    refresh();
  };
  const saved = drafts.saved?.branch === project.branch && drafts.saved.file === system.file ? drafts.saved : undefined;
  if (!count) return saved ? (
    <p role="status" className={`border-t p-3.5 text-xs/relaxed ${line}`}>
      {saved.link ? <>This is your proposal, on its own branch. <a className={link} href={saved.link} target="_blank" rel="noreferrer">Open the pull request</a></>
        : saved.shared ? "This is your change, on its own branch. GitHub did not open a pull request, so open one there to propose it." : `Saved on ${saved.branch}.`}
    </p>
  ) : null;
  return (
    <div className={`flex flex-col gap-2.5 border-t p-3.5 ${line}`}>
      <Input aria-label="Why" placeholder="Why? (you can leave this empty)" value={why} maxLength={500} onChange={(e) => setWhy(e.target.value)} />
      <div className="flex gap-2">
        <Button className="flex-1" disabled={state.busy || !ready} onClick={save}>{state.busy ? "Saving..." : `${shared ? "Propose" : "Save"} ${count === 1 ? "1 change" : `${count} changes`}`}</Button>
        <Button variant="outline" disabled={state.busy} onClick={() => { drafts.clear(system.file); setState({}); }}>Put all back</Button>
      </div>
      {state.error ? <p role="alert" className="text-xs/relaxed text-[color:var(--attention)]">{state.error}</p>
        : <p className={`text-xs/relaxed ${quiet}`}>{shared ? `Everybody works with ${project.branch}, so this becomes a pull request first.` : `This becomes a commit on ${project.branch}, with your name.`}</p>}
    </div>
  );
}

export function SystemPanel({ project, place, go, drafts, refresh }: { project: Project; place: Place; go: Go; drafts: Drafts; refresh: () => void }) {
  const system = systemOf(project, place);
  const several = project.systems.length > 1;
  const draft = system ? drafts.of(system.file) : {};
  const notes = project.screens.find((s) => s.look && s.css === system?.file)?.notes;
  const tab = place.tab === "examples" && !notes ? "" : place.tab;
  return (
    <PanelSurface className="absolute top-2.5 right-2.5 bottom-2.5 flex w-[400px] flex-col rounded-lg">
      {system ? (
        <Tabs value={tab || "change"} onValueChange={(next) => go({ tab: next === "change" ? "" : String(next) })} className="min-h-0 flex-1 gap-0">
          <div className={`border-b p-3 ${line}`}>
            <div className="mb-3 flex items-center justify-between gap-2 px-0.5">
              <h2 className="truncate text-sm font-semibold">{system.name}{system.idea ? <span className={`ml-2 font-normal ${quiet}`}>{system.idea}</span> : null}</h2>
              {several ? <Button size="sm" variant="outline" onClick={() => go({ screen: "", tab: "", change: "" })}>See all {project.systems.length}</Button> : null}
            </div>
            <TabsList variant="control"><TabsTrigger value="change">Change</TabsTrigger>{notes ? <TabsTrigger value="examples">Examples</TabsTrigger> : null}<TabsTrigger value="history">History</TabsTrigger></TabsList>
          </div>
          <div key={system.file + tab} className="min-h-0 flex-1 overflow-y-auto">
            <TabsContent value="change">
              {system.look ? <div className={`border-b px-3.5 py-3 ${line}`}><Choose key={system.file} project={project} mix={{ base: system.look, from: {} }} waiting={Object.keys(draft).length > 0} /></div> : null}
              <Controls {...{ system, draft, drafts }} />
            </TabsContent>
            <TabsContent value="examples"><div className="p-3.5"><Text>{notes ?? ""}</Text></div></TabsContent>
            <TabsContent value="history"><History {...{ project, place, go }} changes={project.history.filter((h) => h.screens.some((s) => s.path === system.file || (system.page && s.path.startsWith(system.file.replace(/tokens\.css$/, "parts/")))))} /></TabsContent>
          </div>
          <Save key={system.file} {...{ project, system, draft, drafts, go, refresh }} />
        </Tabs>
      ) : (
        <>
          <div className={`border-b p-3.5 ${line}`}>
            <h2 className="text-sm font-semibold">Design system</h2>
            <p className={`mt-1 text-xs/relaxed ${quiet}`}>{several ? "Each one has its own colours, fonts and parts. Choose one, and every screen of the product is made with it." : "This branch has no design system yet."}</p>
          </div>
          <ul className="min-h-0 flex-1 overflow-y-auto p-1.5">
            {project.systems.map((s) => (
              <li key={s.file}>
                <button type="button" onClick={() => go({ screen: s.file })} className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-md px-2.5 py-2.5 text-left hover:bg-[color:color-mix(in_oklab,var(--foreground)_7%,transparent)]">
                  <span className="min-w-0">
                    <span className="block text-xs-plus font-medium">{s.name}</span>
                    <span className={`block truncate text-xs ${quiet}`}>{s.idea}</span>
                    <span className={`block truncate text-xs ${quiet}`}>{s.values.filter((v) => v.kind === "font").map((v) => firstFont(v.value)).join(" and ")}</span>
                  </span>
                  <span className="flex shrink-0">{["page", "card", "accent", "soft", "text"].map((name) => s.values.find((v) => v.name === name)).map((v) => v && (
                    <span key={v.name} className={`-ml-1.5 size-5 rounded-full border ${line}`} style={{ background: drafts.of(s.file)[v.name] ?? v.value }} />))}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </PanelSurface>
  );
}
