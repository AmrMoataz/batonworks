import * as React from "react";
import { CaretRightIcon } from "@phosphor-icons/react";

import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
  Badge, Button, PanelSurface, Tabs, TabsContent, TabsList, TabsTrigger,
} from "@/toolcraft/ui";
import { get, openPoints, person, screensOfChange, type Change, type Feature, type Go, type Place, type Point, type Project, type Rule, type Screen, type Situation } from "./data";
import { TurnBar } from "./turn";
import { Code, line, link, quiet, Quoted, Text } from "./words";

const Out = ({ href, children }: { href: string; children: React.ReactNode }) => <a className={link} href={href} target="_blank" rel="noreferrer">{children}</a>;
const STATES = { planned: "Planned", changed: "Changing", removed: "Going away", built: "" };

const reveal = (element: HTMLElement | null) => element?.scrollIntoView({ block: "nearest" });

function RuleHead({ rule, on }: { rule: Rule; on: boolean }) {
  return (
    <div ref={on ? reveal : undefined} className={`px-3.5 py-3 ${on ? "bg-[color:color-mix(in_oklab,var(--link)_10%,transparent)]" : ""}`}>
      <h3 className="flex items-baseline gap-2 text-sm font-semibold">
        {rule.code ? <Code>{rule.code}</Code> : null}<span className="flex-1">{rule.name}</span>
        {STATES[rule.state] ? <Badge variant={rule.state === "planned" ? "outline" : "warning"}>{STATES[rule.state]}</Badge> : null}
      </h3>
      <div className={`mt-1 ${quiet}`}><Text>{rule.text}</Text></div>
    </div>
  );
}

function Case({ project, feature, rule, item, open, go }: { project: Project; feature: Feature; rule: Rule; item: Situation; open: boolean; go: Go }) {
  const screens = project.screens.filter((s) => item.code && s.codes.includes(item.code));
  const tests = project.tests[item.code] ?? [];
  const changes = project.history.filter((h) => item.code && h.codes.includes(item.code)).length;
  return (
    <li ref={open ? reveal : undefined} className={`border-t ${line}`}>
      <button type="button" aria-expanded={open} onClick={() => go({ code: open ? "" : item.code || item.name, screen: "" })}
        className="flex w-full cursor-pointer items-baseline gap-2 px-3.5 py-2 text-left hover:bg-[color:color-mix(in_oklab,var(--foreground)_6%,transparent)]">
        <CaretRightIcon className={`size-3 shrink-0 self-center transition-transform ${quiet} ${open ? "rotate-90" : ""}`} />
        {item.code ? <Code>{item.code}</Code> : null}
        <span className="text-xs-plus">{item.name}</span>
      </button>
      {open ? (
        <div className="pr-3.5 pb-3.5 pl-9">
          <dl className={`grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-xs-plus/relaxed ${quiet}`}>
            {item.steps.map((step, i) => (
              <React.Fragment key={i}>
                <dt className="text-[color:var(--foreground)] capitalize">{step.word}</dt>
                <dd><Quoted>{step.text}</Quoted></dd>
              </React.Fragment>
            ))}
          </dl>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
            <dt className={quiet}>Screen</dt>
            <dd>{screens.length ? screens.map((s) => s.name).join(", ") : "Not drawn yet"}</dd>
            <dt className={quiet}>Test</dt>
            <dd>{tests.length ? tests.map((t) => <Out key={t.line} href={`${project.url}/blob/${project.commit}/${t.file}#L${t.line}`}>{t.file.split("/").at(-1)}, line {t.line}</Out>) : "No test yet"}</dd>
            {changes ? <><dt className={quiet}>Changes</dt><dd><button type="button" className={`${link} cursor-pointer`} onClick={() => go({ tab: "history" })}>{changes === 1 ? "1 change" : `${changes} changes`}</button></dd></> : null}
            <dt className={quiet}>File</dt>
            <dd><Out href={`${project.url}/blob/${project.commit}/${rule.file}?plain=1#L${item.line}`}>{feature.name} spec, line {item.line}</Out></dd>
          </dl>
        </div>
      ) : null}
    </li>
  );
}

function Spec({ project, feature, place, screen, go }: { project: Project; feature: Feature; place: Place; screen?: Screen; go: Go }) {
  const rules = feature.rules.map((r) => (screen ? { ...r, situations: r.situations.filter((s) => screen.codes.includes(s.code)) } : r))
    .filter((r) => !screen || r.situations.length || screen.codes.includes(r.code));
  const name = (id: string) => project.features.find((f) => f.id === id)?.name ?? id;
  const others = [...new Set(feature.uses.map((u) => u.from))];
  return (
    <>
      {screen ? (
        <div className={`flex items-center justify-between gap-2 border-b px-3.5 py-2 text-xs ${line}`}>
          <span>What {screen.name} shows</span>
          <Button size="sm" variant="outline" onClick={() => go({ screen: "" })}>All rules</Button>
        </div>
      ) : others.length ? (
        <p className={`border-b px-3.5 py-2.5 text-xs/relaxed ${line} ${quiet}`}>
          Needs something from {others.map((id, i) => <React.Fragment key={id}>{i ? (i === others.length - 1 ? " and " : ", ") : ""}
            <button type="button" className={`${link} cursor-pointer`} title={feature.uses.filter((u) => u.from === id).map((u) => u.what).join("\n\n")} onClick={() => go({ part: id, code: "", tab: "" })}>{name(id)}</button></React.Fragment>)}.
        </p>
      ) : null}
      {rules.length ? rules.map((rule) => (
        <section key={rule.file + rule.line} className={`border-b ${line}`}>
          <RuleHead rule={rule} on={Boolean(rule.code) && place.code === rule.code} />
          <ul>{rule.situations.map((item) => <Case key={item.line} {...{ project, feature, rule, item, go }} open={Boolean(place.code) && place.code === (item.code || item.name)} />)}</ul>
        </section>
      )) : <p className={`p-3.5 text-xs/relaxed ${quiet}`}>{screen ? "This screen does not say which rules it shows." : "No rules written yet."}</p>}
    </>
  );
}

function Design({ screens, commit, go }: { screens: Screen[]; commit: string; go: Go }) {
  if (!screens.length) return <p className={`p-3.5 text-xs/relaxed ${quiet}`}>No screens drawn yet, so there are no examples to show.</p>;
  const css = [...new Set(screens.map((s) => s.css))];
  return (
    <>
      <div className={`flex items-center justify-between gap-2 border-b px-3.5 py-2 text-xs ${line}`}>
        <span>Colours, fonts and parts</span>
        <Button size="sm" variant="outline" onClick={() => go({ part: "system", screen: css.length === 1 ? css[0] : "", code: "", tab: "" })}>Open the design system</Button>
      </div>
      {screens.filter((s) => s.notes).map((s) => (
        <section key={commit + s.file} className={`border-b px-3.5 py-3.5 ${line}`}>
          <h2 className="mb-2 text-sm font-semibold">Where {s.name} comes from</h2>
          <Text>{s.notes}</Text>
        </section>
      ))}
    </>
  );
}

const VERDICTS: Record<string, string> = { done: "Done", approved: "Approved", picked: "Picked", rejected: "Sent back", "sent-back": "Sent back", failed: "Not finished", "needs-design": "Needs a screen", "needs-spec": "Needs a rule", mixed: "Mixed", "took-over": "Took over", "gave-back": "Gave back" };
const when = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function History({ project, changes, place, go }: { project: Project; changes: Change[]; place: Place; go: Go }) {
  const code = place.code?.match(/^[A-Z]{3}-\d+/) ? place.code : undefined;
  const shown = code ? changes.filter((h) => h.codes.includes(code)) : changes;
  return (
    <>
      {code ? (
        <div className={`flex items-center justify-between gap-2 border-b px-3.5 py-2 text-xs ${line}`}>
          <span>{shown.length ? <>Changes that name <Code>{code}</Code></> : <>No change names <Code>{code}</Code> yet</>}</span>
          <Button size="sm" variant="outline" onClick={() => go({ code: "" })}>All changes</Button>
        </div>
      ) : null}
      <ol>
        {shown.map((h) => {
          const screens = screensOfChange(project, h).length;
          return (
            <li key={h.hash} ref={place.change === h.hash ? reveal : undefined} className={`border-b px-3.5 py-3 ${line} ${place.change === h.hash ? "bg-[color:color-mix(in_oklab,var(--link)_10%,transparent)]" : ""}`}>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium">{person(h.who)}</span>
                {h.verdict ? <Badge variant={["done", "approved", "picked", "mixed", "took-over", "gave-back"].includes(h.verdict) ? "outline" : "warning"}>{VERDICTS[h.verdict] ?? h.verdict}</Badge> : null}
              </div>
              <p className="mt-1 text-xs-plus/relaxed">{h.title}</p>
              {h.why ? <p className={`mt-0.5 text-xs/relaxed ${quiet}`}>{h.why}</p> : null}
              <p className={`mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs ${quiet}`}>
                <time dateTime={h.at}>{when.format(new Date(h.at))}</time>
                <Out href={`${project.url}/commit/${h.hash}`}>{h.hash.slice(0, 7)}</Out>
                {h.change ? <span>{h.change}</span> : null}
                {h.startedBy && h.startedBy !== h.who ? <span>started by {h.startedBy}</span> : null}
              </p>
              {screens ? <Button className="mt-2" size="sm" variant="outline" onClick={() => go({ change: place.change === h.hash ? "" : h.hash })}>
                {place.change === h.hash ? "Back to now" : h.screens.every((s) => s.status === "A") ? "See the new screens" : "See before and after"}</Button> : null}
            </li>
          );
        })}
      </ol>
      {shown.length || code ? null : <p className={`p-3.5 text-xs/relaxed ${quiet}`}>Nothing has changed here yet.</p>}
    </>
  );
}

function PointItem({ project, point }: { project: Project; point: Point }) {
  const { closed } = point;
  return (
    <li className={`border-b px-3.5 py-3 ${line}`}>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-medium">{person(point.from)}</span>
        <Badge variant={closed || !point.must ? "outline" : "warning"}>{closed ? "Solved" : point.must ? "Must be solved" : "Small"}</Badge>
      </div>
      {/* As it was written: a star in a file name is not Markdown. */}
      <p className="mt-1 text-xs-plus/relaxed [overflow-wrap:anywhere] whitespace-pre-line"><Quoted>{point.text}</Quoted></p>
      {closed ? <p className={`mt-1.5 text-xs/relaxed ${quiet}`}>Closed by the {person(closed.by).toLowerCase()}{closed.why ? `: ${closed.why}` : ""}</p> : null}
      <p className={`mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs ${quiet}`}>
        <time dateTime={point.at}>{when.format(new Date(point.at))}</time>
        {/^(design|look)-reviewer$/.test(point.checks) ? <span>About a drawing</span> : null}
        <Out href={`${project.url}/blob/${project.commit}/${point.file}`}>{point.id}</Out>
      </p>
    </li>
  );
}

// Small points stay open after a merge, until somebody starts this. Not on a branch where the work is still going on: whoever works there gets them already.
function TidyUp({ project, feature, count }: { project: Project; feature: Feature; count: number }) {
  const [state, setState] = React.useState<{ busy?: boolean; error?: string; link?: string }>({});
  const [asking, setAsking] = React.useState(false);
  const start = () => {
    setAsking(false);
    setState({ busy: true });
    get<{ link: string }>("/api/tidy", { branch: project.branch, feature: feature.id }).then(({ link }) => setState({ link }), (e: Error) => setState({ error: e.message }));
  };
  const them = count === 1 ? "this point" : `these ${count} points`;
  return (
    <div className={`border-b p-3.5 ${line}`}>
      {state.link ? <p role="status" className="text-xs/relaxed">The agents are tidying up. What they solve goes to Solved when it is merged. <Out href={state.link}>Follow it</Out></p> : (
        <AlertDialog open={asking} onOpenChange={setAsking}>
          <AlertDialogTrigger render={<Button className="w-full" variant="outline" disabled={state.busy} />}>{state.busy ? "Starting..." : "Tidy up"}</AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Let the agents solve {them}?</AlertDialogTitle>
              <AlertDialogDescription>They solve {count === 1 ? "it" : "them together"} for {feature.name}: first the drawings, then the code, each with its reviewer. It ends up on the branch {project.branch} by itself. This costs money, also for a few small points, because the reviewers read everything again.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Not now</AlertDialogCancel>
              <AlertDialogAction onClick={start}>Tidy up</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
      {state.error ? <p role="alert" className="mt-2 text-xs/relaxed [overflow-wrap:anywhere] text-[color:var(--attention)]">{state.error.split(/(https:\/\/\S+)/).map((t, i) => (i % 2 ? <Out key={t} href={t}>See it</Out> : t))}</p> : null}
    </div>
  );
}

function ToDo({ project, part }: { project: Project; part: string }) {
  const open = openPoints(project, part);
  const feature = project.features.find((f) => f.id === part);
  const built = feature?.rules.some((r) => r.state !== "planned");
  const solved = project.points.filter((p) => p.for === part && p.closed);
  return (
    <>
      {feature && built && open.length && !/^(feature|test)\//.test(project.branch) ? <TidyUp key={project.branch} {...{ project, feature }} count={open.length} /> : null}
      {open.length ? <ul>{open.map((p) => <PointItem key={p.id} project={project} point={p} />)}</ul>
        : <p className={`p-3.5 text-xs/relaxed ${quiet}`}>Nothing to do. What a reviewer finds comes here, and stays until a reviewer has checked that it is solved.</p>}
      {solved.length ? <details className={open.length ? "" : `border-t ${line}`}>
        <summary className="cursor-pointer px-3.5 py-3 text-xs font-semibold">Solved ({solved.length})</summary>
        <ul className={`border-t ${line}`}>{solved.map((p) => <PointItem key={p.id} project={project} point={p} />)}</ul>
      </details> : null}
    </>
  );
}

export function Details({ project, part, place, go, refresh }: { project: Project; part: string; place: Place; go: Go; refresh: () => void }) {
  const feature = project.features.find((f) => f.id === part);
  const screen = project.screens.find((s) => s.file === place.screen);
  const screens = screen ? [screen] : project.screens.filter((s) => part === "product" || s.feature === part);
  const tab = place.tab ?? "spec";
  const toDo = openPoints(project, part).length;
  return (
    <PanelSurface className="absolute top-2.5 right-2.5 bottom-2.5 flex w-[400px] flex-col rounded-lg">
      <Tabs value={tab} onValueChange={(next) => go({ tab: next === "spec" ? "" : String(next) })} className="min-h-0 flex-1 gap-0">
        <div className={`border-b p-3 ${line}`}>
          <div className="mb-3 flex items-baseline justify-between gap-2 px-0.5">
            <h2 className="text-sm font-semibold">{feature?.name ?? "The whole product"}</h2>
            {feature ? <span className={`truncate text-xs ${quiet}`}>Owner: {feature.owner}</span> : null}
          </div>
          {project.turn?.part === part ? <TurnBar key={project.branch} project={project} turn={project.turn} name={feature?.name ?? "the start"} refresh={refresh} /> : null}
          <TabsList variant="control"><TabsTrigger value="spec">{feature ? "Spec" : "Plan"}</TabsTrigger><TabsTrigger value="design">Design</TabsTrigger><TabsTrigger value="todo">To do{toDo ? ` (${toDo})` : ""}</TabsTrigger><TabsTrigger value="history">History</TabsTrigger></TabsList>
        </div>
        <div key={part + tab} className="min-h-0 flex-1 overflow-y-auto">
          <TabsContent value="spec">{feature ? <Spec {...{ project, feature, place, go }} screen={screen} /> : (
            <div className="p-3.5">
              {project.plan ? <Text>{project.plan}</Text> : <p className={`text-xs ${quiet}`}>No plan written yet.{project.brief ? " It will be made from what the owner asked for." : ""}</p>}
              {project.architecture ? <details className={`mt-5 border-t pt-3 ${line}`}><summary className="cursor-pointer text-xs font-semibold">How it is built</summary><div className="mt-3"><Text>{project.architecture}</Text></div></details> : null}
              {project.brief ? <details open={!project.plan} className={`mt-5 border-t pt-3 ${line}`}><summary className="cursor-pointer text-xs font-semibold">What the owner asked for</summary><div className="mt-3"><Text>{project.brief}</Text></div></details> : null}
            </div>
          )}</TabsContent>
          <TabsContent value="design"><Design screens={screens} commit={project.commit} go={go} /></TabsContent>
          <TabsContent value="todo"><ToDo project={project} part={part} /></TabsContent>
          <TabsContent value="history"><History {...{ project, place, go }} changes={project.history.filter((h) => h.parts.includes(part))} /></TabsContent>
        </div>
      </Tabs>
    </PanelSurface>
  );
}
