import * as React from "react";

import { Input, PanelSurface, StaticSelect } from "@/toolcraft/ui";
import { openPoints, situationsOf, type Go, type Me, type Project } from "./data";
import type { Drafts } from "./draft";
import { Code, line, quiet } from "./words";

const row = (on: boolean) => `flex w-full cursor-pointer flex-col gap-0.5 rounded-md px-2.5 py-2 text-left ${on
  ? "bg-[color:color-mix(in_oklab,var(--link)_14%,transparent)]" : "hover:bg-[color:color-mix(in_oklab,var(--foreground)_7%,transparent)]"}`;

// Every word has to be somewhere in the code, the name or the steps.
function find(project: Project, query: string) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const hit = (...texts: string[]) => { const all = texts.join(" ").toLowerCase(); return words.every((w) => all.includes(w)); };
  return project.features.flatMap((feature) => feature.rules.flatMap((rule) => [
    ...(hit(rule.code, rule.name) ? [{ feature, item: rule }] : []),
    ...rule.situations.filter((s) => hit(s.code, s.name, ...s.steps.map((t) => t.text))).map((item) => ({ feature, item })),
  ])).sort((a, b) => Number(hit(b.item.code, b.item.name)) - Number(hit(a.item.code, a.item.name)));
}

function ToDo({ project, part }: { project: Project; part: string }) {
  const open = openPoints(project, part);
  const must = open.filter((p) => p.must).length;
  if (!open.length) return null;
  return <span className={`text-xs ${must ? "text-[color:var(--attention)]" : quiet}`}>{open.length} to do{must ? `, ${must} must be solved` : ""}</span>;
}

export function List({ project, branch, branches, online, me, part, go, drafts }: {
  drafts: Drafts; project?: Project; branch?: string; branches: { name: string }[]; online: boolean; me?: Me; part: string; go: Go;
}) {
  const [query, setQuery] = React.useState("");
  const found = project && query.trim() ? find(project, query) : undefined;
  return (
    <PanelSurface className="absolute top-2.5 bottom-2.5 left-2.5 flex w-[280px] flex-col rounded-lg">
      <div className={`flex flex-col gap-2 border-b p-3 ${line}`}>
        <h1 className="truncate text-sm font-semibold">{project?.title ?? "Specs and screens"}</h1>
        <StaticSelect ariaLabel="Branch" value={branch ?? ""} unlistedValueLabel={branch ?? "Reading the project"} options={branches.map((b) => ({ value: b.name, label: b.name }))}
          onValueChange={(next) => go({ branch: next, part: "", code: "", screen: "", change: "", tab: "" })} />
        <Input type="search" aria-label="Search codes and words" placeholder="Search a code or a word" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <nav aria-label={found ? "Search results" : "Features"} className="min-h-0 flex-1 overflow-y-auto p-1.5">
        {found ? (
          <>
            <p className={`px-2.5 py-2 text-xs ${quiet}`}>{found.length === 1 ? "1 result" : `${found.length} results`}</p>
            {found.slice(0, 60).map(({ feature, item }) => (
              <button type="button" key={feature.id + item.line} className={row(false)} onClick={() => go({ part: feature.id, code: item.code, screen: "", change: "", tab: "" })}>
                <span className="flex items-baseline justify-between gap-2"><Code>{item.code}</Code><span className={`text-[11px] ${quiet}`}>{feature.name}</span></span>
                <span className="text-xs">{item.name}</span>
              </button>
            ))}
          </>
        ) : project ? (
          <>
            {project.plan || project.brief || project.screens.some((s) => s.look) ? (
              <button type="button" className={row(part === "product")} aria-current={part === "product"} onClick={() => go({ part: "product", code: "", screen: "", change: "", tab: "" })}>
                <span className="text-xs-plus font-medium">The whole product</span>
                <span className={`text-xs ${quiet}`}>{project.screens.some((s) => s.look) ? "The plan, and the looks to pick from" : project.plan ? "The plan" : "What the owner asked for"}</span>
                <ToDo project={project} part="product" />
              </button>
            ) : null}
            {project.systems.length ? (
              <button type="button" className={row(part === "system")} aria-current={part === "system"} onClick={() => go({ part: "system", code: "", screen: "", change: "", tab: "" })}>
                <span className="text-xs-plus font-medium">Design system</span>
                <span className={`text-xs ${quiet}`}>{project.systems.length > 1 ? `${project.systems.length} to choose from` : "Colours, fonts, parts and pictures"}</span>
                {drafts.count ? <span className="text-xs text-[color:var(--attention)]">{drafts.count === 1 ? "1 change" : `${drafts.count} changes`} not saved</span> : null}
              </button>
            ) : null}
            {project.features.map((f) => {
              const all = situationsOf(f);
              const tested = all.filter((s) => project.tests[s.code]).length;
              return (
                <button type="button" key={f.id} className={row(part === f.id)} aria-current={part === f.id} onClick={() => go({ part: f.id, code: "", screen: "", change: "", tab: "" })}>
                  <span className="flex items-baseline justify-between gap-2"><span className="text-xs-plus font-medium">{f.name}</span><Code>{f.code}</Code></span>
                  <span className={`text-xs ${quiet}`}>{all.length} {all.length === 1 ? "situation" : "situations"}, {tested ? `${tested} tested` : "not built yet"}</span>
                  <span className={`truncate text-xs ${quiet}`}>{f.owner}</span>
                  <ToDo project={project} part={f.id} />
                </button>
              );
            })}
          </>
        ) : null}
      </nav>
      {online ? null : <p role="status" className={`border-t p-3 text-xs ${line} text-[color:var(--attention)]`}>GitHub can't be reached. You see what was there last time.</p>}
      {me === undefined ? null : <p className={`border-t p-3 text-xs/relaxed ${line} ${me ? quiet : "text-[color:var(--attention)]"}`}>
        {me ? <span title={`Signed in to GitHub as ${me.login}. What you change is saved with this name.`}>You are {me.name}</span> : "You are not signed in to GitHub, so you can only look. Run gh auth login and open the dashboard again."}</p>}
    </PanelSurface>
  );
}
