#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
cd "$REPO_ROOT"

ABSUP_NAME="ABsUP"
ABSUP_EMAIL="$(
  node -e "
    fetch('https://api.github.com/users/ABsUP', { headers: { 'User-Agent': 'ADMxTV-AuthorSetup' } })
      .then(r => r.ok ? r.json() : null)
      .then(u => {
        if (u && u.id) {
          console.log(u.id + '+ABsUP@users.noreply.github.com');
        } else {
          console.log('278271922+ABsUP@users.noreply.github.com');
        }
      })
      .catch(() => console.log('278271922+ABsUP@users.noreply.github.com'));
  " 2>/dev/null || echo "278271922+ABsUP@users.noreply.github.com"
)"

git config init.defaultBranch AB
git config user.name "$ABSUP_NAME"
git config user.email "$ABSUP_EMAIL"
git config core.hooksPath .githooks

chmod +x .githooks/prepare-commit-msg .githooks/pre-commit 2>/dev/null || true

echo "Configured default branch: AB"
echo "Configured primary Git author: $ABSUP_NAME <$ABSUP_EMAIL>"
echo "Activated repository hook path: .githooks"
