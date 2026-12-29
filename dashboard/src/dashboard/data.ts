import * as React from "react";

import { mixText, parseMix } from "../../../tools/system.js";

export type Step = { word: string; text: string };
export type Situation = { code: string; name: string; line: number; steps: Step[] };
export type Rule = {
  code: string; name: string; text: string; file: string; line: number;
  state: "built" | "planned" | "changed" | "removed"; change?: string; situations: Situation[];
};
export type Feature = {
  id: string; code: string; name: string; owner: string; rules: Rule[];
  uses: { name: string; from: string; what: string }[];
  gives: { name: string; to: string[]; what: string }[];
};
export type Screen = {
  file: string; look: boolean; css: string; feature: string; name: string; idea: string; url: string;
  codes: string[]; notes: string;
};
export type Value = { name: string; value: string; kind: "colour" | "font" | "size" | "corner"; title: string; says: string };
export type System = { file: string; look: string; name: string; idea: string; values: Value[]; fonts: string[]; missing: string[]; page: string; parts: { name: string; title: string; says: string }[] };
// What an owner puts together from the looks: everything from base, except the parts in from: { logo: "look-c" }.
export type Mix = { base: string; from: Record<string, string> };
export type Change = {
  hash: string; parent: string; who: string; at: string; title: string; change?: string; verdict?: string;
  why?: string; model?: string; startedBy?: string; codes: string[]; parts: string[]; screens: { status: string; path: string }[];
};
// The change a branch is for. by: the person who took it over from the agents.
export type Turn = { change: string; part: string; started: boolean; by?: string; at?: string };
// Something a reviewer found, or somebody asked for. Open until a reviewer closes it, see tools/points.js.
export type Point = {
  id: string; for: string; file: string; text: string; must: boolean; from: string; checks: string; change: string; at: string;
  closed?: { by: string; at: string; why?: string };
};
export type Project = {
  branch: string; commit: string; url: string; title: string; plan: string; brief: string; architecture: string;
  at: string; // the address of the screens, see server/project.mjs
  features: Feature[]; screens: Screen[]; systems: System[]; history: Change[]; points: Point[]; turn?: Turn;
  tests: Record<string, { file: string; line: number; name: string }[]>;
};

// Where you are. It lives in the address, so a link opens the same place for a colleague.
export type Place = Partial<Record<"branch" | "part" | "tab" | "code" | "screen" | "change" | "size" | "mix" | "view" | "live", string>>;
export type Go = (to: Place) => void;

const readPlace = (): Place => Object.fromEntries(new URLSearchParams(location.search));

export function usePlace(): [Place, Go] {
  const [place, setPlace] = React.useState(readPlace);
  React.useEffect(() => {
    const back = () => setPlace(readPlace());
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);
  const go = React.useCallback<Go>((to) => {
    const next = Object.entries({ ...readPlace(), ...to }).filter((e): e is [string, string] => Boolean(e[1]));
    history.pushState(null, "", `?${new URLSearchParams(next)}`);
    setPlace(Object.fromEntries(next));
  }, []);
  return [place, go];
}

export type Me = { login: string; name: string } | null;
type Branches = { online: boolean; me: Me; screens: string; branches: { name: string; commit: string; at: string }[] };

export const get = async <T,>(url: string, body?: unknown): Promise<T> => {
  const response = await fetch(url, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : undefined);
  if (!response.ok) throw new Error((await response.json().catch(() => null))?.error ?? "The project could not be read.");
  return response.json();
};

// Looks for something new on every branch each 30 seconds, and reads the project again when there is.
export function useProject(wanted: string | undefined) {
  const [list, setList] = React.useState<Branches>();
  const [project, setProject] = React.useState<Project>();
  const [error, setError] = React.useState<string>();
  const [round, setRound] = React.useState(0);

  React.useEffect(() => {
    let live = true;
    get<Branches>("/api/branches").then((b) => { if (live) { setList(b); setError(undefined); } }, () => live && setError("The dashboard has lost its connection to the project. It keeps trying."));
    const timer = setTimeout(() => setRound((r) => r + 1), 30_000);
    return () => { live = false; clearTimeout(timer); };
  }, [round]);

  const at = list?.screens ?? "";
  const branch = wanted ?? list?.branches[0]?.name;
  const commit = list?.branches.find((b) => b.name === branch)?.commit;
  React.useEffect(() => {
    if (!list || !branch) return;
    if (!commit) { setProject(undefined); setError(`The branch "${branch}" is gone. It may be merged. Pick another one.`); return; }
    let live = true;
    get<Project>(`/api/project?branch=${encodeURIComponent(branch)}`).then((p) => { if (live) { setProject({ ...p, at }); setError(undefined); } }, (e: Error) => live && setError(e.message));
    return () => { live = false; };
  }, [branch, commit, at]);

  const refresh = React.useCallback(() => setRound((r) => r + 1), []);
  return { branch, branches: list?.branches ?? [], online: list?.online ?? true, me: list?.me, project: project?.branch === branch ? project : undefined, error, refresh };
}

// The design system somebody is looking at. Without a choice there is none, unless there is only one.
export const systemOf = (project: Project, place: Place) => project.systems.find((s) => s.file === place.screen) ?? (project.systems.length === 1 ? project.systems[0] : undefined);

export const letter = (look: string) => look.slice(-1).toUpperCase();
// The looks somebody can take parts from. Looks from before that are one file each, so of those you take one as a whole.
export const mixable = (project: Project) => (project.systems.length > 1 && project.systems.every((s) => s.look && s.page) ? project.systems : []);
export function mixOf(project: Project, place: Place): Mix | undefined {
  const mix: Mix = parseMix(place.mix);
  const known = (look: string) => mixable(project).some((s) => s.look === look);
  return known(mix.base) ? { base: mix.base, from: Object.fromEntries(Object.entries(mix.from).filter(([, look]) => known(look))) } : undefined;
}
export const inAddress = (mix: Mix): string => mixText(mix, ",");
export const take = (mix: Mix, part: string, look: string): Mix => ({ base: mix.base, from: Object.fromEntries(Object.entries({ ...mix.from, [part]: look }).filter(([, l]) => l !== mix.base)) });

export const openPoints = (project: Project, part: string) => project.points.filter((p) => p.for === part && !p.closed);

export const situationsOf = (feature: Feature) => feature.rules.flatMap((r) => r.situations);

export const person = (who: string) => who.replace(/ agent$/, "").replaceAll("-", " ").replace(/^./, (c) => c.toUpperCase());

// The screens a change can have touched, each as it was before and after. The ones that look the same are left out once they are drawn, see stage.tsx.
export function screensOfChange(project: Project, change: Change): string[] {
  return [...new Set(change.screens.flatMap(({ path }) => {
    const folder = path.replace(/[^/]+$/, "");
    const now = project.screens.filter(({ file, css }) =>
      path === file.split("?")[0] || path === css || (css.endsWith("/tokens.css") && folder === css.replace("tokens.css", "parts/")) || (!path.endsWith(".html") && folder === file.replace(/[^/]+$/, "")));
    return now.length || !path.endsWith(".html") ? now.map((s) => s.file) : [path];
  }))];
}
