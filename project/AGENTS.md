**On somebody's own computer, first run `baton status`.** It gets the skills of this project when they are missing or old, and says what is running. Is there no `baton`? The `README.md` says how to get it.

- **Features and owners:** `features.json`. It also says what a feature uses from others.
- **How it is built, started and tested, and where code goes:** `product/architecture.md` and `stack.json`. Every product has its own tools.
  Without `stack.json` it is plain HTML, CSS and JavaScript in `app/<feature>/`: see it with `python3 -m http.server`, test it with `node --test "app/<feature>/*.test.js"`.
- **Tools and services:** read their official documentation before you use them. What you remember may be old.
- **Keys:** only in the environment and in `.env`, never in a file that is committed. `.env.example` has the names.
- **Agreements:** `agreements/<name>.json` says exactly what one feature gives another. Only the owner of the giving feature changes it.
- **Screens:** `design/<feature>/<screen>.html`, one per state of the page. They are the reference for how it looks, moves and answers. They can be written in React (`.jsx`), whatever the product is built with. See them alive: `baton design serve`.
- **Animations:** `design/<feature>/motion/`, Lottie files that `design/player/` plays. How to make one: the skill `draw-animation`. Check one: `baton animation <file>`.
- **Design system:** `design/tokens.css` has the values and `design/parts/` the parts, each with its CSS. The pages and the screens both use that CSS. No other colours, fonts or sizes. See it all: `/design/system.html` on that same address.
- **Specs:** `openspec/specs/<feature>/` says what is merged. `openspec/changes/<change>/` says what a change adds or alters.
- **Codes:** every rule in a spec has a code (like `BOK-3` for a feature called booking), and every situation under it too (`BOK-3.1`). Tests start with it and screens list it. Find everything about one: `git grep BOK-3.1` and `git log --grep "BOK-3\.1"`. A program gives them out (`baton codes`), and a code is never used again.
- **Open points:** `points/<feature>/`, what reviewers found and what somebody asked for. See them: `baton points`. Solve the ones about your work. Only a reviewer closes them, and the runner writes the files.
- **Skills:** `.agents/skills/`, one per role. People and agents follow the same file. They come from Batonworks and Git leaves them alone, so don't change them here. A skill you add yourself is part of this project.

## When a person asks you to change something

This is for an agent on somebody's own computer, whatever it is called. The agents on GitHub skip this part: the runner does it for them.

1. **Never commit on `staging`**, also not one word in a spec. Every change to a spec, a screen or the product has its own branch, a pull request and a reviewer.
2. **Is somebody or an agent already changing this?** `baton status` says so. Then take it over first: `baton take <change>`. The agents save their work and stop, and you are on the right branch.
   If not, start a change: `git fetch`, then `git switch -c feature/<change> origin/staging`. The name is a few plain words, like `show-the-author`.
3. **Keep the three together, in this order:** the spec, then the screens, then the product. Does one of them change what the next one says? Then change that too, or leave it to the agents in step 5.
   Follow the same skill the agents follow, in `.agents/skills/`: `write-spec` (every change needs its folder `openspec/changes/<change>/`), `design-screen`, `write-code`.
   No rule changes, only how it looks or how it is built? Then there is no spec to write: put `schema: spec-driven` and `skip_specs: true` in `.openspec.yaml` in that folder, and an empty file `specs/<feature>/.gitkeep`.
   One change is about one feature. An agreement is changed by the feature that gives it.
4. Commit and push. Leave `history.jsonl` and the files in `points/` alone, because programs write them.
5. Show the person what you changed, and ask if the agents can go on with it: **that costs money.** After a yes: `baton give <change> "<what changed and why, in the person's words>"`.
   It opens the pull request when there is none, and starts whoever has to check this first. Agents keep what a person decided.
6. **Never merge a pull request yourself.** The process does that when `Approved for staging` is green.

To show the specs, the screens and who changed what: `baton open`.
