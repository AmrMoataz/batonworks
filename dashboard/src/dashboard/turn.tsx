import * as React from "react";

import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
  Button, Input,
} from "@/toolcraft/ui";
import { get, type Project, type Turn } from "./data";
import { link, quiet } from "./words";

const when = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

// Who has this change: the agents, or a person. Taking it over stops the agents, and giving it back starts them. See tools/person.js.
export function TurnBar({ project, turn, name, refresh }: { project: Project; turn: Turn; name: string; refresh: () => void }) {
  const [state, setState] = React.useState<{ busy?: boolean; error?: string; says?: string }>({});
  const [asking, setAsking] = React.useState(false);
  const [said, setSaid] = React.useState("");
  const give = Boolean(turn.by);
  const start = () => {
    setAsking(false);
    setState({ busy: true });
    get<{ says: string }>("/api/turn", { branch: project.branch, what: give ? "give-back" : "take-over", said }).then(({ says }) => { setState({ says }); setSaid(""); refresh(); }, (e: Error) => setState({ error: e.message }));
  };
  const fake = project.branch.startsWith("test/");
  return (
    <div className="mb-3 rounded-md bg-[color:color-mix(in_oklab,var(--foreground)_5%,transparent)] p-2.5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs/relaxed">{turn.by ? <><strong className="font-semibold">{turn.by}</strong> has this{turn.at ? <span className={quiet}> since {when.format(new Date(turn.at))}</span> : null}</>
          : turn.started ? "The agents have this" : "Not started yet"}</p>
        <AlertDialog open={asking} onOpenChange={setAsking}>
          <AlertDialogTrigger render={<Button size="sm" variant="outline" disabled={state.busy} />}>{state.busy ? (give ? "Giving back..." : "Stopping the agents...") : give ? "Give back" : "Take over"}</AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{give ? `Give ${name} back to the agents?` : `Take over ${name}?`}</AlertDialogTitle>
              <AlertDialogDescription>{give
                ? `The right agent checks what you changed, and the others go on from there. They keep what you decided. Commit and push your work first. ${fake ? "This is a test with fake agents, so it costs nothing." : "This costs money."}`
                : `The agent that works on it saves what it has and stops. Then you change it on the branch ${project.branch}, by hand or with your own agent. Nothing goes on until somebody gives it back.`}</AlertDialogDescription>
            </AlertDialogHeader>
            {give ? <label className="flex flex-col gap-1.5 text-xs">What did you change, and why?
              <Input value={said} maxLength={500} placeholder="The title is shorter, so it fits on a phone" onChange={(e) => setSaid(e.target.value)} /></label> : null}
            <AlertDialogFooter>
              <AlertDialogCancel>Not now</AlertDialogCancel>
              <AlertDialogAction onClick={start}>{give ? "Give back" : "Take over"}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
      {state.says ? <p role="status" className="mt-2 text-xs/relaxed [overflow-wrap:anywhere]">{linked(state.says)}</p> : null}
      {state.error ? <p role="alert" className="mt-2 text-xs/relaxed [overflow-wrap:anywhere] text-[color:var(--attention)]">{linked(state.error)}</p> : null}
    </div>
  );
}

const linked = (text: string) => text.split(/(https:\/\/\S+)/).map((t, i) => (i % 2 ? <a key={t} className={link} href={t} target="_blank" rel="noreferrer">See it on GitHub</a> : t));
