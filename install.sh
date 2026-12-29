#!/bin/sh
# Installs the command "baton" on a Mac or Linux:
#   curl -fsSL https://raw.githubusercontent.com/AmrMoataz/batonworks/main/install.sh | sh
# It puts three small files in ~/.baton and a link in ~/.local/bin. It changes nothing else, except one line in your shell's settings when ~/.local/bin is not in your PATH yet.
# To remove it: delete ~/.baton and ~/.local/bin/baton
set -eu
main() {
  from="https://raw.githubusercontent.com/AmrMoataz/batonworks/${BATON_VERSION:-main}"

  missing=""
  for c in node git gh; do command -v "$c" >/dev/null 2>&1 || missing="$missing $c"; done
  if [ -n "$missing" ]; then
    echo "Batonworks also needs:$missing"
    if command -v brew >/dev/null 2>&1; then echo "Get it with: brew install$missing"
    else echo "Get it here: https://nodejs.org (node), https://git-scm.com (git), https://cli.github.com (gh)"; fi
    echo "Then run the same line again."
    exit 1
  fi
  if [ "$(node -p 'parseInt(process.versions.node)')" -lt 22 ]; then echo "Your Node is $(node --version), and Batonworks needs 22 or newer: https://nodejs.org"; exit 1; fi

  mkdir -p "$HOME/.baton/app/tools" "$HOME/.local/bin"
  for f in package.json tools/baton.js tools/version.js; do curl -fsSL "$from/$f" -o "$HOME/.baton/app/$f"; done
  chmod +x "$HOME/.baton/app/tools/baton.js"
  ln -sf "$HOME/.baton/app/tools/baton.js" "$HOME/.local/bin/baton"

  echo
  case ":$PATH:" in
    *":$HOME/.local/bin:"*) echo "baton is installed." ;;
    *)
      line='export PATH="$HOME/.local/bin:$PATH"'
      case "${SHELL:-}" in */zsh) settings="$HOME/.zshrc" ;; *) settings="$HOME/.bashrc" ;; esac
      grep -qsF "$line" "$settings" || printf '\n# Batonworks\n%s\n' "$line" >> "$settings"
      echo "baton is installed. Open a new window to use it." ;;
  esac
  printf '\n  baton start    start a new project\n  baton open     open the dashboard, in the folder of a project\n  baton          everything it can do\n\n'
}
main # at the end, so half a download never runs
