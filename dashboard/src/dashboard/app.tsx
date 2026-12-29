import * as React from "react";

import { defineToolcraft } from "@/toolcraft/runtime";
import { ToolbarPanel, ToolcraftRoot } from "@/toolcraft/runtime/react";
import { mixable, usePlace, useProject } from "./data";
import { Details } from "./details";
import { List } from "./list";
import { MixPanel } from "./mix";
import { Live } from "./screen";
import { Stage } from "./stage";
import { useDrafts } from "./draft";
import { SystemPanel } from "./system";

const schema = defineToolcraft({
  base: {
    canvas: { enabled: true, upload: false },
    identity: { id: "dashboard", title: "Specs and screens" },
    panels: {},
    toolbar: { history: false, radar: false, zoom: true },
  },
  modules: [],
});

export function App() {
  const [place, go] = usePlace();
  const { project, error, refresh, ...rest } = useProject(place.branch);
  const drafts = useDrafts(project);
  const part = place.part ?? (project?.plan || !project?.features.length ? "product" : project.features[0].id);
  const [show, setShow] = React.useState(""); // the part somebody points at in the list, so the screens can show where it is
  const choosing = part === "system" && project && mixable(project).length > 0 && !project.systems.some((s) => s.file === place.screen);
  const change = project?.history.find((h) => h.hash === place.change);
  return (
    <ToolcraftRoot schema={schema} persistenceAuthority="external" initialState={{ canvas: { mode: "infinite" } }}>
      <main className="relative h-dvh overflow-hidden bg-[color:var(--background)]">
        {project ? <Stage {...{ project, part, place, change, go, drafts, show }} /> : null}
        <List {...{ project, part, go, drafts }} {...rest} />
        {project ? choosing ? <MixPanel {...{ project, place, go, drafts, setShow }} /> : part === "system" ? <SystemPanel {...{ project, place, go, drafts, refresh }} /> : <Details {...{ project, part, place, go, refresh }} /> : null}
        {project && !place.live ? <ToolbarPanel panelPlacement="floating" /> : null}
        {project && place.live ? <Live {...{ project, place, go, drafts }} /> : null}
        {error ? <p role="alert" className="absolute top-1/2 left-1/2 max-w-sm -translate-1/2 rounded-lg bg-[color:var(--popover)] p-4 text-sm">{error}</p> : null}
      </main>
    </ToolcraftRoot>
  );
}
