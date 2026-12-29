## Work on it

You need an invitation to this project on GitHub, and `baton` on your computer. Once per computer:

- **Windows,** in PowerShell: `irm https://raw.githubusercontent.com/AmrMoataz/batonworks/main/install.ps1 | iex`
- **Mac and Linux:** `curl -fsSL https://raw.githubusercontent.com/AmrMoataz/batonworks/main/install.sh | sh`

Then, in the folder of this project:

| Command | What it does |
|---|---|
| `baton open` | Opens the dashboard: the specs, the screens, what is still to do, and who changed what |
| `baton status` | What is running, and what waits for you |
| `baton take <change>` | You take a change over from the agents |
| `baton give <change> "<what you did>"` | You give it back, and the agents go on. **This costs money** |
| `baton update` | Gives this project the newest version of the process |

- **Change something with your own agent:** open Claude Code, Codex or OpenCode in this folder and say what you want. `AGENTS.md` tells it how that is done here.
- **How it all works:** [read it here](https://github.com/AmrMoataz/batonworks#readme). This project only has its own specs, designs, code and settings. Which version of the process it uses is in `skills.json`.

## Keys

The pull request says which keys the product needs. The names are in `.env.example`.

1. Get **test keys** from each service, never live ones: the agents can use them while they work.
2. Put them in a file `.env` in this folder, one `NAME=value` per line. That file stays on your computer.
3. Give them to the agents (PowerShell): `Get-Content .env -Raw | gh secret set PROJECT_ENV`
