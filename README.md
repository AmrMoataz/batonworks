# Batonworks

People and agents build a product together, and hand the work to each other. Every feature has one owner, several can be built at the same time, and the specs, the designs and the code always say the same.

## Install it

**Windows,** in PowerShell:

```powershell
irm https://raw.githubusercontent.com/AmrMoataz/batonworks/main/install.ps1 | iex
```

**Mac and Linux:**

```sh
curl -fsSL https://raw.githubusercontent.com/AmrMoataz/batonworks/main/install.sh | sh
```

It checks if you have Node, Git and [GitHub's own command](https://cli.github.com), and says how to get what is missing. Rather use npm? `npm install -g github:AmrMoataz/batonworks`

| Command | What it does |
|---|---|
| `baton start` | Starts a new project, together with your own agent |
| `baton open` | Opens the dashboard, and lets you sign in to GitHub when you are not. Another account: `baton open --sign-in` |
| `baton status` | What is running, and what waits for you |
| `baton take <change>` | You take a change over from the agents. They save what they have and stop |
| `baton give <change> "<what you did>"` | You give it back, and the agents go on. **This costs money** |
| `baton update` | Gives the project you are in the newest version, as a pull request |

- It works with Claude Code, OpenCode and Codex. Nothing here belongs to one of them.
- **A project has no copy of the process.** It has its own specs, designs, code and settings, and says which version it uses (`process` in `skills.json`). `baton` and the agents on GitHub both get exactly that version, so everybody has the same rules and skills.
- Everything of a project is on GitHub: its specs, designs, code, and the agents that work on it. So your computer can be off.

## Start a new project

Run `baton start`, or say it in Claude Code, OpenCode or Codex: **start a new project**. Give it whatever you have: ideas, screenshots, a link, notes, a logo.
It asks what is missing, writes the brief, makes the GitHub project and opens the dashboard. It asks you before it puts something on GitHub or spends money.

What happens then:

1. The planner writes the first specs, one change per feature, and the plan reviewer judges them as one whole. Or you plan it together with your own agent.
2. The look designer makes three design systems that work, each from examples of every source, and shows the main screen in all three. The look reviewer checks them.
3. **It waits for you.** On the dashboard you pick one, or make a mix: click the logo of C and the button of B, and they go into A. Or say what you want to see instead.
   The pull request also tells you how.
4. Your pick becomes the design system of the product. After a mix, the look designer first makes the parts fit together, and the reviewer checks it. The architect then reads the documentation of the tools you named, and leaves an empty product that runs. A reviewer checks it.
5. The start is merged. Each feature now has its own change, `v1-<feature>`, that its owner can start.

By hand, without an agent: `baton create <folder> --name "Next Door" --brief <file>`, then `baton publish <folder>`.

## See it: the dashboard

```
baton open
```

- Run it in the folder of a project. It opens on your own computer, and shows what is on GitHub: the specs, the screens, what is still to do, and who changed what.
- Everything you change is saved with the name of your GitHub account.

## How it works

1. One agent runs on a fresh GitHub machine, following its role file.
2. The runner undoes any file that role may not change, runs the tests and takes pictures.
3. The step is saved in `openspec/changes/<change>/history.jsonl`, committed, and reported on the pull request.
4. Fixed rules, not an AI, pick who is next. After 3 rejections the work goes ahead with the label `owner-look`.
   After 20 steps without a person the agents stop, because they may be going around in circles. Finished work always goes in.
   When you step in, everything is counted from zero again.
5. The last step is the merger, a program. It tests the change together with everything others merged, and adds its spec to `openspec/specs/`.

## Start a change

```
gh workflow run agent.yml -f change=<change>
```

The change needs a folder in `openspec/changes/` on the branch `feature/<change>`, and a pull request. Then watch that pull request. Every step reports there, with pictures.

## Any language, any service

- This process does not know Astro, Stripe or any other tool. You name them in the brief, and the agents read their documentation.
- The architect decides the rest and writes it down: `product/architecture.md` for people, and `stack.json` for the runner (how to install, build, test and start it).
- A coder who needs something new answers `needs-architecture`. The architect adds it, and the coder goes on.
- Without `stack.json` a product is plain HTML, CSS and JavaScript.

## Keys

The pull request says which keys the product needs. The names are in `.env.example`.

1. Get **test keys** from each service, never live ones: the agents can use them while they work.
2. Put them in a file `.env` in the project, one `NAME=value` per line. That file stays on your computer.
3. Give them to the agents (PowerShell): `Get-Content .env -Raw | gh secret set PROJECT_ENV`

The runner undoes every file that has a key in it, and leaves keys out of its reports. The work never waits for a key: without one, the tests use a stand-in.

## Nothing gets forgotten

- What a reviewer finds is a **point**: something that must be solved, or something small. It has its own file in `points/<feature>/`, or in `points/product/` for the whole product.
- A question is a point too: a screen that is missing, a rule that is wrong, or what you wrote when you sent the looks back.
- Every agent that works on a feature gets its open points, also weeks later. A small point for another feature waits there until somebody works on it.
- Only a reviewer closes a point, never the agent that did the work. A reviewer can't approve while something it had to check is still open.
- A point about a drawing in `design/` is only closed when the drawing itself is right, so only the design reviewer can close it. Otherwise the dashboard would show something else than the product.
- **Tidy up:** small points stay open after a merge. The button "Tidy up" on the dashboard solves all of one feature together: first the drawings, then the code, each with its reviewer.
  It costs money, so it only starts when you press it. By hand: `baton tidy <feature>`.
- See them on the dashboard, or with `baton points`. Doesn't one matter to you? `baton points close <id> "<why>"`, and commit it.

## When features depend on each other

- What one feature gives another is written down in `agreements/`, with examples both sides test against.
- The giving owner decides alone. When they change an agreement, everyone who uses it gets an issue: what changed, why, and whether their tests still pass.
- When their tests fail, their own agents start following the change: first the spec writer, then the rest. By hand: `baton follow <issue number>`.
- A new feature's first spec starts with a `## Purpose`, otherwise OpenSpec writes a placeholder.
- Breaking another feature in any other way is sent back to the coder.
- Did two people change the same lines, for example in `package.json`? Then the coder of the second one puts both together first.

| To change | Look in |
|---|---|
| How a role works | `.agents/skills/` |
| Which extra skills each role uses, and which design sources are searched | `skills.json` here. A project only writes down what it wants in another way in its own `skills.json`, and what a step may cost |
| What a new project gets | `project/` |
| Who comes next, which model, who may change what | `tools/rules.js` |
| Who owns a feature, and what it uses | `features.json` in the project |
| The design system | `design/tokens.css` in the project for colours, fonts and sizes, `design/parts/` for the parts |

## Do it yourself

- **Change something with your own agent:** open Claude Code, Codex or OpenCode in this project and say what you want. `AGENTS.md` tells it how to do that here, so it ends up in the same place as the work of the agents.
- **Take over:** the button on the dashboard, on the branch of a change. The agent that works on it saves what it has and stops, and nothing starts until somebody gives it back. By hand: `baton take <change>`.
- **Give back:** the button that is there after that. The right agent goes on: the spec reviewer when you changed a spec, the design reviewer after a screen, the code reviewer after code.
  Did you change nothing? Then whoever was working before. By hand: `baton give <change> "<what you did>"`. **This costs money.**
- What you made is a decision. A reviewer can note that it would do it in another way, and only sends back what does not work or goes against a spec.
- **Who did what:** every step, change and commit has the GitHub name of the person who made or started it.
- **Let GitHub do one step only:** add `-f role=design-reviewer -f chain=false` to the command under "Start a change".
- **Stop everything:** take it over, or cancel the run on the Actions page. What the agent made so far is saved either way.
- **Look for examples yourself:** `baton references --screen "what is on the screen" --style "two or three words"`. The pictures land in `.references/`.
- **Test the handover without paying for AI:** add `-f fake=true -f branch=<a test branch with its own pull request>`.

## Nobody goes around it

- Every change needs a branch, a pull request and a reviewer. That keeps the specs, the screens and the product the same.
- Every pull request has a mark called `Approved for staging`. It is yellow and says who is next, until the process has reviewed and tested that exact version. Then it turns green, and the process merges it.
- Did somebody push something after the last review? Then the mark is yellow again, and that part is reviewed first. Fake agents only give a mark called `FAKE approval`, and never merge into `staging`.
- A pull request that only changes the process itself, like the one of `baton update`, is green at once: whoever owns that part decides.
- Did somebody change `staging` directly, or merge before the mark was green? Then an issue says who and what, and how to take it back. It can't stop them.

**Let GitHub stop it.** This needs a paid plan (Pro, Team or Enterprise) for a private project. In Settings > Rules > Rulesets, make a branch ruleset for `staging`, with nobody on the bypass list:

1. "Require a pull request before merging". Leave the number of approvals on 0, because the mark is the approval.
2. "Block force pushes".
3. "Require status checks to pass": add `Approved for staging`, and choose **GitHub Actions** as its source. Then nobody can set it by hand.

This is made for mistakes and shortcuts. Somebody who may push can still change the workflows on their own branch to cheat, and everybody can see that in the pull request.

## Every rule has a code

- For example, `BOK-3` is rule 3 of a feature called booking, and `BOK-3.1` is the first situation of that rule. The three letters are in `features.json`.
- One search finds everything about it: the spec, the screen, the test and the changes. Use the search on GitHub, or `git grep BOK-3.1` and `git log --grep "BOK-3\.1"`.
- A program gives out the numbers when a spec is written. By hand: `baton codes`. A removed code is never used again.
- Nothing is merged while a situation has no test, or a screen or test names a code that does not exist. By hand: `baton codes --check`.

## Real examples for every design

- The designer searches every source that is on in `skills.json`, compares the best example of each, and writes down what it took: `design/<feature>/references.md`.
- A screen that only gets other words, or where something is only taken away, needs no examples.
- The runner refuses any other screen that skips a source or names an example the search did not find. The design reviewer gets the same examples to compare with.
- To turn on Mobbin: get a Team plan key, run `gh secret set MOBBIN_API_KEY`, and set `"Mobbin": true` in `skills.json`. This is written but never tried.
- Only links and notes are kept. The pictures belong to their makers. Awwwards does not allow commercial use of its content without permission.

## Designs that live

- A design is written in React and works like the real thing: it moves, opens and answers. That has nothing to do with what the product is built with.
  The coders look at it and build it again in their own tools, with the same CSS.
- `design/tokens.css` has the values. `design/parts/` has one file for each part, with examples of every state. `design/<feature>/` has the screens, made from those parts.
- Nothing is installed or built for it. See everything: `baton design serve`, then open `/design/system.html` or `/design/<feature>/<screen>.html`.
- The runner draws every design in a real browser, on a phone and on a laptop, and refuses one that does not draw. It also draws the three looks with their parts mixed.
- Screens in plain HTML keep working.
- React, [Motion](https://motion.dev) and [Sucrase](https://github.com/alangpierce/sucrase) (all MIT) are in `design/player/` here, so nothing is loaded from another website.

## Logos and drawings that move

- The designer draws them directly as Lottie files, in `design/<feature>/motion/`. The skill is `draw-animation`. No account and no other program is needed.
- They can react: hover, click, or a state the app asks for. A small file next to the animation lists the states.
- The runner plays every animation without a browser. It refuses one that shows nothing, does not move, or uses something the player leaves out.
  The reviewer gets six moments of every state as a picture. By hand: `baton animation design/<feature>/motion/<name>.json`.
- The player is in `design/player/` ([dotLottie Web](https://github.com/LottieFiles/dotlottie-web) 0.85.0, MIT), so nothing is loaded from another website.
  People who ask for less movement see the last picture of a state.

## What it may cost

- Without `limits` in `skills.json` there is no limit. A new project starts without them.
- For a test, set them in dollars: `step` for one step, `change` for a whole change, `start` for the start of a project. A role can have its own. Whatever you leave out has no limit.
- The runner looks every 5 seconds what a step has cost, and stops it at the limit. What it made is saved, and the next try finishes it.
- When a whole change reaches its limit, the work stops with the label `owner-look`. Raise the limit in `skills.json` and start the role again, or leave it.
- When the OpenRouter key itself is empty, the work stops at once and says so. Give the key more money and start that role again.
- A step can go a little over, because the answer the AI is writing at that moment is still paid. Only a limit on the OpenRouter key itself can't be passed.

## Limits

- A new repo needs the secret `OPENROUTER_API_KEY`, and Settings > Actions > General > "Allow GitHub Actions to create and approve pull requests".
- The agents can see the keys while they work, and they read the web. So use an OpenRouter key with a spending limit you can live with, and only test keys of other services.
- There is no production here. `staging` is the last stop.

## Made with

- The dashboard is built on [Toolcraft](https://github.com/pixel-point/toolcraft) by Pixel Point (MIT). Its licence and notices are in `dashboard/`.
- Designs and animations run on [React](https://react.dev), [Motion](https://motion.dev), [Sucrase](https://github.com/alangpierce/sucrase) and [dotLottie Web](https://github.com/LottieFiles/dotlottie-web) (MIT, see `design/player/LICENSE`).
- The skills `ponytail` and `ponytail-review` are by their own makers (MIT), and `draw-animation` has pages of [Text to Lottie](https://github.com/diffusionstudio/lottie) (MIT). `unslop-anything` names its sources itself.
- Specs follow [OpenSpec](https://github.com/Fission-AI/OpenSpec), and the agents on GitHub run in [OpenCode](https://github.com/anomalyco/opencode).
