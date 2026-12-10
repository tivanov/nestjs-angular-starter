#!/bin/bash
# Builds for stage and copies the output into the deploy repositories
# cloned next to this one. See docs/deployment/backend-deployment.md.

set -e

projectName="nest-angular-starter"
backendDir="../${projectName}-stage"
uiDir="../${projectName}-ui-stage"
adminDir="../${projectName}-admin-stage"

cd "$(dirname "$0")"

# Check before building. Each must be its own repository, because it gets reset below.
for dir in "$backendDir" "$uiDir" "$adminDir"; do
  if [ ! -d "$dir/.git" ]; then
    echo "Error: $dir does not exist or is not a git repository."
    exit 1
  fi
done

npm run build-stage

for dir in "$backendDir" "$uiDir" "$adminDir"; do
  echo "Updating $dir..."
  git -C "$dir" reset --hard HEAD
  git -C "$dir" clean -fd
  git -C "$dir" pull
done

# Remove the old build so deleted files don't stay behind
rm -rf "$backendDir/config" "$backendDir/libs" "$backendDir/src"
cp -r ./backend/dist/. "$backendDir"
cp ./backend/package.json ./backend/package-lock.json ./backend/ecosystem.config.cjs "$backendDir"

rm -rf "${uiDir:?}"/* "${adminDir:?}"/*
cp -r ./frontend/dist/user-ui/browser/. "$uiDir"
cp -r ./frontend/dist/admin-ui/browser/. "$adminDir"

echo "Done. Commit and push the deploy repositories."
