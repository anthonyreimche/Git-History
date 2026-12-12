# Git History for Safelight

A panel for your project's history, in Library and Develop. The history is a real git repository kept in the project's working folder, so you can try a look on a branch, compare it with where you started, and keep it or throw it away. It is separate from **History** (one photo's edit steps) and **Snapshots** (named states of one photo): this one holds the whole project.

- **Commit** with a message, from the panel or with `Ctrl+Alt+S`. Safelight also commits by itself when you close a project and before it changes many photos at once; those show dimmer in the log. To leave them out, turn on **Hide automatic commits** in Preferences ▸ Extensions ▸ Git History.
- **The log** lists the branch's commits, newest first: the message, who made it, when, and how many photos it changed. Click one to see it in full, with the Safelight and extension versions its workspace was made with.
- **Photos changed since** (the ≠ button on a row): the grid shows only the photos that differ from that commit, each with a Δ badge on its thumbnail. **Show all photos** lets go. In Develop, the panel also lists which settings changed in the open photo, named and valued as its sliders show them.
- **Compare** (the ⇆ button, in Develop): the open photo as that commit had it becomes the Before in Image Comparison's split. Press it again, or open another photo, to go back to the original. Needs Image Comparison.
- **Check out** puts every photo, or just the selected ones (or the open photo), back as a commit had them. Your changes are saved to the history first, so nothing is lost. A whole checkout also asks your workspace to use the extension versions that commit recorded, if the workspace keeps them.
- **Branch from here** starts a branch at a commit and switches to it. Pick another branch to switch (double-click a branch to rename it), **Merge** one into the branch you are on, or throw one away. A merge works setting by setting; where both sides changed the same setting the newer change is kept, and the panel lists each one so you can take the other side instead.
- **Tags** mark a delivery, such as "Sent to client". Type it as you'd say it: spaces become dashes in the tag's name, and what you typed shows as its label. Click a tag to pick its commit.
- **Remotes** keep a copy somewhere else. Add an https address, then fetch, push or pull; the row shows how many commits you are ahead of and behind. Safelight asks you before a remote is first used, and asks for any user name and password itself: the extension never sees them. Only https addresses work for now.

A new project has no history until you press **Start history**; the first commit is made as the name in Preferences ▸ Previews ▸ Your name (the panel asks for it if it is empty). A read-only folder, a read-only open and a pop-out window can look at the history but not change it, and the panel says so.

Needs Safelight 3.2.11 or later. The extension asks for the `git` permission, which the store shows.

## Languages

From 1.1.0, on Safelight 3.2.11 or newer, the panel, its dialogues and notices, and Preferences ▸ Extensions ▸ Git History follow Safelight's language: English, French, German, Simplified Chinese and Traditional Chinese. The translations are in `locales/`, keyed by the English text; `locales/en.json` holds only the English plural forms. Commit messages, branch and tag names stay as you typed them, and setting names that come from Safelight or other extensions show as those give them.

## Development

```bash
npm install
npm run typecheck
npm run build    # dist/index.js, the file Safelight loads
npm test         # vitest; the bundle checks read dist/, so build first
npm run check    # all three, in that order
```

Safelight hands the extension its own React through `api.react`, so the bundle never includes React. `src/safelight.d.ts` is the extension API as 3.2.10 ships it. The tests run against a fake `api.git` (`test/support/fake-git.ts`) that records every call, and a fake kit (`test/support/fake-api.tsx`).

## Licence

GPL-3.0-or-later. Copyright (C) 2026 Anthony Reimche.
