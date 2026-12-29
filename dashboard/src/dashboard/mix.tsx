import * as React from "react";

import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
  Button, PanelSurface, ToggleGroup, ToggleGroupItem,
} from "@/toolcraft/ui";
import { mixText } from "../../../tools/system.js";
import { get, inAddress, letter, mixOf, mixable, take, type Go, type Mix, type Place, type Project, type System } from "./data";
import { firstFont, type Drafts } from "./draft";
import { line, quiet } from "./words";

const VALUES = [{ name: "colours", title: "Colours" }, { name: "fonts", title: "Fonts" }];
// From the top of a page to its details, and then everything else.
const ORDER = ["logo", "header", "hero", "heading", "button", "field", "card", "item", "badge", "note", "footer"];
const partsOf = (project: Project, mix: Mix) => {
  const parts = project.systems.find((s) => s.look === mix.base)?.parts ?? [];
  const at = (name: string) => ORDER.indexOf(name) + 1 || 99;
  return [...VALUES, ...[...parts].sort((a, b) => at(a.name) - at(b.name))];
};
const several = (all: string[]) => (all.length > 1 ? `${all.slice(0, -1).join(", ")} and ${all.at(-1)}` : all[0]);

// "Look A, with the logo of C and the button and colours of B"
function inWords(project: Project, mix: Mix) {
  const looks = [...new Set(Object.values(mix.from))].sort();
  const title = (part: string) => partsOf(project, mix).find((p) => p.name === part)?.title.toLowerCase() ?? part;
  return `Look ${letter(mix.base)}${looks.length ? `, with ${several(looks.map((l) => `the ${several(Object.keys(mix.from).filter((p) => mix.from[p] === l).map(title))} of ${letter(l)}`))}` : ""}`;
}

// The moment the owner decides. The agents on GitHub do the rest.
export function Choose({ project, mix, waiting }: { project: Project; mix: Mix; waiting: boolean }) {
  const [state, setState] = React.useState<{ busy?: boolean; error?: string; into?: string }>({});
  const [asking, setAsking] = React.useState(false);
  const mixed = Object.keys(mix.from).length > 0;
  const name = mixed ? "your mix" : `Look ${letter(mix.base)}`;
  const choose = () => {
    setAsking(false);
    setState({ busy: true });
    get<{ into: string }>("/api/pick", { branch: project.branch, mix: mixText(mix) }).then(({ into }) => setState({ into }), (e: Error) => setState({ error: e.message }));
  };
  if (state.into) return <p role="status" className="text-xs/relaxed">You chose {inWords(project, mix)}. {mixed ? "The designer agent now makes the parts fit together, and the reviewer checks it. Follow it in the pull request." : `The agents go on from here, and it ends up on the branch ${state.into}.`}</p>;
  return (
    <>
      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogTrigger render={<Button className="w-full" disabled={waiting || state.busy} />}>{state.busy ? "Starting..." : `Use ${name} for the whole product`}</AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Use {name}?</AlertDialogTitle>
            <AlertDialogDescription>{inWords(project, mix)}. Every screen of {project.title} is made with it from now on, and the plan is approved with it. The agents on GitHub then go on by themselves, which costs money. The looks go away, but stay in the history.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Not yet</AlertDialogCancel>
            <AlertDialogAction onClick={choose}>Use {name}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {state.error ? <p role="alert" className="mt-2 text-xs/relaxed text-[color:var(--attention)]">{state.error}</p>
        : waiting ? <p className={`mt-2 text-xs/relaxed ${quiet}`}>You changed a look and did not save it. Save it first, or put it back.</p> : null}
    </>
  );
}

function Look({ system, drafts, go }: { system: System; drafts: Drafts; go: Go }) {
  const value = (name: string) => drafts.of(system.file)[name] ?? system.values.find((v) => v.name === name)?.value;
  return (
    <li className={`rounded-md border p-3 ${line}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-xs-plus font-medium">{system.name}</h3>
          <p className={`text-xs ${quiet}`}>{system.idea}</p>
          <p className={`truncate text-xs ${quiet}`}>{system.values.filter((v) => v.kind === "font").map((v) => firstFont(v.value)).join(" and ")}</p>
        </div>
        <span className="flex shrink-0">{["page", "card", "accent", "soft", "text"].filter(value).map((name) => <span key={name} className={`-ml-1.5 size-5 rounded-full border ${line}`} style={{ background: value(name) }} />)}</span>
      </div>
      <div className="mt-3 flex gap-2">
        <Button size="sm" className="flex-1" onClick={() => go({ mix: system.look })}>Start with {letter(system.look)}</Button>
        <Button size="sm" variant="outline" className="flex-1" onClick={() => go({ screen: system.file, tab: "" })}>Change its colours</Button>
      </div>
    </li>
  );
}

// Three looks, one product: start with the look you like most, and take what is better from the others.
export function MixPanel({ project, place, go, drafts, setShow }: { project: Project; place: Place; go: Go; drafts: Drafts; setShow: (part: string) => void }) {
  const mix = mixOf(project, place);
  const looks = mixable(project);
  React.useEffect(() => () => setShow(""), [mix?.base]);
  const set = (next: Mix) => go({ mix: inAddress(next) });
  const toggle = (label: string, value: string, change: (look: string) => void) => (
    <ToggleGroup aria-label={label} value={[value]} onValueChange={(next) => next[0] && change(String(next[0]))}>
      {looks.map((s) => <ToggleGroupItem key={s.look} value={s.look} aria-label={s.name}>{letter(s.look)}</ToggleGroupItem>)}
    </ToggleGroup>
  );
  return (
    <PanelSurface className="absolute top-2.5 right-2.5 bottom-2.5 flex w-[400px] flex-col rounded-lg">
      <div className={`border-b p-3.5 ${line}`}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">{mix ? "Your mix" : "Which look do you like most?"}</h2>
          {mix ? <Button size="sm" variant="outline" onClick={() => go({ mix: "" })}>Start over</Button> : null}
        </div>
        <p className={`mt-1 text-xs/relaxed ${quiet}`}>{mix ? "Click a part on one of the looks to take it, or choose it here." : "Start with that one. After that you can take the logo, the buttons or anything else from the other looks."}</p>
      </div>
      {mix ? (
        <>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className={`flex items-center justify-between gap-3 border-b px-3.5 py-3 ${line}`}><span className="text-xs-plus font-medium">Start with</span>{toggle("Start with", mix.base, (base) => set({ base, from: Object.fromEntries(Object.entries(mix.from).filter(([, l]) => l !== base)) }))}</div>
            <ul className="py-1.5" onPointerLeave={() => setShow("")}>
              {partsOf(project, mix).map(({ name, title }) => (
                <li key={name} onPointerEnter={() => setShow(name)} className="flex items-center justify-between gap-3 px-3.5 py-1.5 hover:bg-[color:color-mix(in_oklab,var(--foreground)_5%,transparent)]">
                  <span className={`text-xs-plus ${mix.from[name] ? "font-medium" : ""}`}>{title}</span>
                  {toggle(title, mix.from[name] ?? mix.base, (look) => set(take(mix, name, look)))}
                </li>
              ))}
            </ul>
          </div>
          <div className={`border-t p-3.5 ${line}`}>
            <p className="mb-3 text-xs/relaxed">{inWords(project, mix)}.</p>
            <Choose project={project} mix={mix} waiting={drafts.count > 0} />
          </div>
        </>
      ) : <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">{looks.map((s) => <Look key={s.look} {...{ drafts, go }} system={s} />)}</ul>}
    </PanelSurface>
  );
}
