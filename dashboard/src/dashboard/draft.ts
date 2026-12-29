import * as React from "react";

import { get, type Project, type System, type Value } from "./data";

// Changes to a design system that nobody saved yet: { accent: "#112233", "font-display": "Fraunces" }. For a font it is only the name.
export type Draft = Record<string, string>;
export type Drafts = ReturnType<typeof useDrafts>;
type Font = { faces?: string; error?: string };
type Saved = { file: string; branch: string; shared: boolean; link?: string };

export const firstFont = (value: string) => value.split(",")[0].replaceAll('"', "").trim();

export function useDrafts(project: Project | undefined) {
  const [all, setAll] = React.useState<Record<string, Draft>>({});
  const [fonts, setFonts] = React.useState<Record<string, Font>>({});
  const [saved, setSaved] = React.useState<Saved>(); // here, because the panel starts again when a proposal opens its own branch
  const key = (file: string) => `${project?.branch}:${file}`;
  const of = (file: string): Draft => all[key(file)] ?? NONE;
  const count = project?.systems.reduce((sum, s) => sum + Object.keys(of(s.file)).length, 0) ?? 0;

  // A value of undefined puts the old one back.
  const change = (system: System, value: Value, next: string | undefined) => {
    setAll((before) => {
      const { [value.name]: _, ...rest } = before[key(system.file)] ?? {};
      const same = next === undefined || next === (value.kind === "font" ? firstFont(value.value) : value.value);
      return { ...before, [key(system.file)]: same ? rest : { ...rest, [value.name]: next } };
    });
    if (value.kind !== "font" || !next || system.fonts.includes(next) || (fonts[next] && !fonts[next].error)) return;
    setFonts((f) => ({ ...f, [next]: {} }));
    get<{ faces: string }>(`/api/font?name=${encodeURIComponent(next)}`).then(
      ({ faces }) => setFonts((f) => ({ ...f, [next]: { faces: faces.replace(/url\(fonts\/([^)]+)\)/g, `url("/fonts/$1?of=${encodeURIComponent(next)}")`) } })),
      (e: Error) => setFonts((f) => ({ ...f, [next]: { error: e.message } })));
  };
  const clear = (file: string) => setAll((before) => ({ ...before, [key(file)]: NONE }));

  // They only live in this window, so ask before it closes.
  const any = Object.values(all).some((d) => Object.keys(d).length);
  React.useEffect(() => {
    if (!any) return;
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [any]);

  return { of, count, fonts, change, clear, saved, setSaved };
}
const NONE: Draft = {};

// What a screen needs to draw itself with the values that are not saved yet, see server/frame.js. Everything that is mixed from them follows by itself.
export const paint = (system: System, draft: Draft, fonts: Record<string, Font>) => ({
  values: system.values.map(({ name, value, kind }) => {
    const next = draft[name];
    return { name, value: next && kind === "font" ? [`"${next}"`, ...value.split(",").slice(1)].join(",") : next, text: kind === "font" ? next ?? firstFont(value) : undefined };
  }),
  faces: Object.values(draft).map((d) => fonts[d]?.faces ?? "").join("\n"),
});

const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
export function toHex(colour: string) {
  if (/^#[0-9a-f]{6}$/i.test(colour)) return colour;
  pen.fillStyle = "#000";
  pen.fillStyle = colour;
  pen.fillRect(0, 0, 1, 1);
  return `#${[...pen.getImageData(0, 0, 1, 1).data].slice(0, 3).map((n) => n.toString(16).padStart(2, "0")).join("")}`;
}

const light = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
export function contrast(a: string, b: string) {
  const [high, low] = [light(toHex(a)), light(toHex(b))].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}
