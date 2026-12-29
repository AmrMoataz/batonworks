# Dashboard

One place to see the specs, the screens and the history of a project. It reads them straight from the branches of the project it is in, and stores nothing itself. The design system can be changed here too: every change becomes a commit in the project.

To use it, run `baton open` in the folder of a project. To work on the dashboard itself:

```
cd dashboard
npm ci
npm run dev
```

Set `PROJECT` to the folder of a project first. Then open http://localhost:3002.

## What is where

| Folder | What it does |
|---|---|
| `server/project.mjs` | Reads the branches with Git: specs, screens, tests, owners, agreements and history |
| `server/system.mjs` | Reads a design system from its CSS file, changes values in it, and draws the page with all its colours, fonts, parts and pictures |
| `server/save.mjs` | Makes the commit of a change, and tells the process which look the owner chose or which feature to tidy up |
| `server/frame.js` | Goes into every screen, so the dashboard can show a new colour on it at once and knows which part you point at |
| `../tools/design.js` | Draws the screens and design systems. The agents on GitHub use the same file, so everybody sees the same |
| `src/dashboard/` | The page: the list on the left, the canvas in the middle, the details on the right |
| `src/toolcraft/` | A copy of [Toolcraft](https://github.com/pixel-point/toolcraft), commit `1c9e240`. Don't edit it, so it can be replaced by a newer one. Its licence is in `LICENSE.md` and `NOTICE.md` |

`npm test` checks how specs and design systems are read, changed and saved. `npm run typecheck` checks the types.

## The design system

`design/tokens.css` has the values (colours, fonts, sizes), and every file in `design/parts/` is one part, such as the button. While the owner still has to choose, there are three of them in `design/looks/`. There is no second copy anywhere.

- **Try:** every screen and part is alive. Click, type and scroll on the canvas, or press "Try it" to see it as big as a phone or a laptop, also in slow motion.
- **Mix:** start with the look you like most. Then click any part of another look to take it: the logo of C, the button of B. The mix is in the address, so you can send the link to a colleague.
- **Change:** colours, fonts, sizes and corners. You see it at once on the real screens, and nobody else does until you save. It warns when a new colour makes text hard to read.
- **Save:** on a `feature/` branch it is the next commit, with your name and your reason. Any other branch is shared, so there it gets its own branch and a pull request. Your own working folder is never touched.
- **Choose:** starts the `owner` step of the process, which makes that look or mix the design system of the product. The agents then go on by themselves, and that costs money.
- **Tidy up:** the button in the tab "To do" of a feature starts `tools/tidy.js`: the agents solve all its open points together. That costs money too. To test the button with fake agents, start the dashboard with `FAKE=true`.
- **Not here:** new parts, like another kind of card. The designer agent or your own agent adds those to `design/parts/`.
- **Projects from before:** a design system in one CSS file still works. You can change and choose it, but not mix it.

Saving uses your own Git and `gh` sign-in on this computer.

## Good to know

- It shows what is on GitHub, not what is only on your computer. It looks for something new every 30 seconds.
- Agents write the screens, and a screen has scripts. So all screens come from an address of their own, and the browser keeps them apart from the dashboard: a screen can't read or change anything here, and can't load or send anything outside your computer.
- It has no sign-in, so it only answers on your own computer, and it only takes changes from its own page. Before anybody hosts it, it needs one, and a second host name for the screens.
