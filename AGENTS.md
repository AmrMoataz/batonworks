# Batonworks

This is the framework itself, not a project that uses it. `README.md` says what it does.

| Folder | What it is |
|---|---|
| `tools/` | The command `baton`, and what the agents on GitHub run. Plain Node, without packages |
| `.agents/skills/` | How each role works. Projects get a copy of exactly their version |
| `project/` | What a new project gets: its workflows, rules and README. `baton update` writes these again |
| `design/player/` | Plays designs and animations. Every project has it, because its product uses it |
| `dashboard/` | The dashboard. `src/toolcraft/` is a copy of Toolcraft, so don't edit that |

- **Test:** `npm test`, and in `dashboard/` also `npm ci`, `npm test` and `npm run typecheck`.
- **Try your version in a real project** before it is on GitHub: set `BATON` to this folder, and run `node <this folder>/tools/baton.js <command>` in the folder of that project.
- A project names one exact commit of this repo. So a change here reaches nobody until they run `baton update`, but the dashboard and `baton start` always use the newest `main`.
- `tools/baton.js` and `tools/version.js` are installed on people's computers and get the rest. Keep those two small, and without anything they need from other files here.
- Never add a tool, language or service that only one kind of product needs. That belongs in the project.
