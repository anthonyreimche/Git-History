// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// The Git History panel, in Library and Develop: commit, the log of the branch,
// what changed since a commit, branches, tags and remotes.

import {
  addRemote,
  applyChoices,
  branchFrom,
  checkout,
  chooseSide,
  commitNow,
  comparedCommit,
  createTag,
  dismissConflicts,
  fetchRemote,
  mergeBranch,
  renameBranch,
  photoName,
  pullRemote,
  pushRemote,
  removeBranch,
  removeRemote,
  removeTag,
  clearSince,
  startHistory,
  switchBranch,
  toggleChangedSince,
  toggleCompare,
} from "./actions";
import { conflictFile, describeChanges, describeValue, fileName, settingName } from "./changes";
import { paramLookup } from "./lookup";
import { refNameFrom } from "./names";
import { readOnlyWords } from "./errors";
import { commitTitle, countText, exactTime, isAutomatic, recordedWorkspace, shortId, timeText, versionsSummary } from "./commits";
import { LOG_PAGE, useChangeCounts, useCommit, useLoaded, useLog, usePhotoDiff, useRemoteCounts, useRevision, useWorkspace } from "./data";
import { React, api } from "./rt";
import type { GitCommitInfo, GitConflict, GitStatus } from "./safelight";
import { HIDE_AUTOMATIC_KEY, useSetting } from "./settings";
import { conflictKey, historyStore } from "./store";

export const PANEL_TITLE = "Git History";
export const LIST_CLASS = "git-history-list";
export const NOTE_CLASS = "git-history-note";
export const FORM_CLASS = "git-history-form";

export const GIT_HISTORY_CSS = `
:where(.${LIST_CLASS}) { max-height: 16rem; overflow-y: auto; }
:where(.${NOTE_CLASS}) { margin-block: 0.25rem; }
:where(.${FORM_CLASS}) { display: flex; flex-direction: column; gap: 0.25rem; margin-block-start: 0.25rem; }
`;

export function GitHistoryPanel() {
  const { Panel } = api.components;
  return (
    <Panel title={PANEL_TITLE}>
      <Body />
    </Panel>
  );
}

/** The props that keep a folded section as the person left it, across the panel being mounted again. */
function fold(title: string) {
  const store = historyStore();
  return {
    collapsible: true as const,
    open: store((s) => s.open[title] ?? false),
    onOpenChange: (open: boolean) => store.setState((s) => ({ open: { ...s.open, [title]: open } })),
  };
}

/** A tag as the person named it: its note when that is the name they typed, else its name. */
const tagLabel = (t: { name: string; message: string | null }): string => (t.message && refNameFrom(t.message) === t.name ? t.message : t.name);

function Note({ children }: { children: React.ReactNode }) {
  return (
    <div className={NOTE_CLASS}>
      <api.ui.Text tone="muted" size="sm">
        {children}
      </api.ui.Text>
    </div>
  );
}

function Body() {
  const git = api.git;
  const status = git?.useStatus();
  if (!git || !status) return <Note>Git History needs permission to use the project's history.</Note>;
  if (!status.available) return <Note>Project history works in the desktop app, with a project open.</Note>;
  if (!status.initialized) return <Start status={status} />;
  return <Working status={status} />;
}

function Start({ status }: { status: GitStatus }) {
  const { Button } = api.ui;
  const busy = historyStore()((s) => s.busy > 0);
  const refused = status.readOnly !== false;
  return (
    <>
      <Note>No history yet.</Note>
      {refused && <ReadOnly status={status} />}
      <Button
        variant="primary"
        full
        disabled={busy || refused}
        title={status.readOnly ? readOnlyWords(status.readOnly) : "Save every photo's settings as the first commit, made as the name in Preferences ▸ Previews ▸ Your name. Then you can try a look on a branch, compare, and keep it or throw it away"}
        onClick={() => void startHistory()}
      >
        Start history
      </Button>
    </>
  );
}

function ReadOnly({ status }: { status: GitStatus }) {
  const reason: Record<Exclude<GitStatus["readOnly"], false>, string> = {
    "read-only-folder": "This folder is read-only, so its history can be looked at but not changed.",
    "read-only-open": "This project was opened read-only, so its history can be looked at but not changed.",
    "main-window-only": "This is a pop-out window. Only the main window can change the history.",
  };
  return status.readOnly ? <api.ui.Callout tone="warning">{reason[status.readOnly]}</api.ui.Callout> : null;
}

function Working({ status }: { status: GitStatus }) {
  const revision = useRevision();
  const store = historyStore();
  const selected = store((s) => s.selected);
  const since = store((s) => s.since);
  const conflicts = store((s) => s.conflicts);
  const [limit, setLimit] = React.useState(LOG_PAGE);
  const commits = useLog(revision, limit);
  const listed = commits?.find((c) => c.oid === selected) ?? null;
  const older = useCommit(selected, listed !== null);
  const chosen = listed ?? older ?? null;
  const writable = status.readOnly === false;
  const why = status.readOnly ? readOnlyWords(status.readOnly) : undefined;
  const against = chosen ? { oid: chosen.oid, title: commitTitle(chosen) } : since ? { oid: since.oid, title: since.title } : null;

  return (
    <>
      {!writable && <ReadOnly status={status} />}
      <CommitBar status={status} writable={writable} />
      <BranchBar status={status} revision={revision} writable={writable} />
      {since && <SinceBar />}
      {conflicts.length > 0 && <Conflicts />}
      <Log commits={commits} status={status} more={commits !== undefined && commits.length >= limit ? () => setLimit(limit + LOG_PAGE) : undefined} />
      {chosen && <Detail commit={chosen} head={status.head} writable={writable} why={why} />}
      {against && <DevelopChanges against={against} status={status} />}
      <Branches status={status} revision={revision} writable={writable} />
      <Tags revision={revision} writable={writable} />
      <Remotes status={status} revision={revision} writable={writable} why={why} />
    </>
  );
}

function CommitBar({ status, writable }: { status: GitStatus; writable: boolean }) {
  const { Button, Row, Text, TextInput } = api.ui;
  const [message, setMessage] = React.useState("");
  const busy = historyStore()((s) => s.busy > 0);
  const commit = async () => {
    if ((await commitNow(message)) !== "failed") setMessage("");
  };
  const changed = status.changedPhotos > 0 || status.changedOther.length > 0;
  const text = changed
    ? [status.changedPhotos > 0 ? `${countText(status.changedPhotos, "photo")} changed` : "", status.changedOther.length ? "other data changed" : ""].filter(Boolean).join(", ")
    : "Nothing changed since the last commit";
  return (
    <>
      <Row gap={4}>
        <TextInput
          aria-label="Commit message"
          placeholder="Message"
          value={message}
          disabled={!writable}
          onChange={setMessage}
          onKeyDown={(e) => e.key === "Enter" && writable && !busy && void commit()}
        />
        <Button variant="primary" size="sm" disabled={!writable || busy} title={status.readOnly ? readOnlyWords(status.readOnly) : "Commit every photo's settings as they are now"} onClick={() => void commit()}>
          Commit
        </Button>
      </Row>
      <Text tone="muted" size="xs">
        {text}
      </Text>
    </>
  );
}

function BranchBar({ status, revision, writable }: { status: GitStatus; revision: number; writable: boolean }) {
  const { Select, Row } = api.ui;
  const branches = useLoaded((g) => g.branches.list(), [revision]);
  const busy = historyStore()((s) => s.busy > 0);
  if (!branches || branches.length === 0) return null;
  return (
    <Row gap={4}>
      <Select
        ariaLabel="Branch"
        title={status.readOnly ? readOnlyWords(status.readOnly) : "The branch you are on. Choosing another puts its photos' settings back, after saving yours"}
        value={status.branch ?? ""}
        disabled={!writable || busy}
        placeholder="Detached"
        options={branches.map((b) => ({ value: b.name, label: b.name }))}
        onChange={(name) => name !== status.branch && void switchBranch(name)}
      />
    </Row>
  );
}

function SinceBar() {
  const since = historyStore()((s) => s.since);
  const changed = historyStore()((s) => s.changed);
  const { Button, Callout } = api.ui;
  if (!since) return null;
  return (
    <Callout tone="info" role="status">
      {countText(changed.size, "photo")} differ from “{since.title}”.{" "}
      <Button variant="ghost" size="sm" onClick={clearSince}>
        Show all photos
      </Button>
    </Callout>
  );
}

function Conflicts() {
  const store = historyStore();
  const conflicts = store((s) => s.conflicts);
  const choices = store((s) => s.choices);
  const lookup = paramLookup();
  const { Button, List, ListGroup, ListRow, Section } = api.ui;
  const ownerOf = (c: GitConflict) => (conflictFile(c.setting) ?? c.photoId);
  const ownerName = (owner: string) => (conflictFile(owner) === null && owner !== "" && !owner.includes("/") ? photoName(owner) : fileName(owner));
  const changes = conflicts.filter((c) => (choices[conflictKey(c)] ?? c.picked) !== c.picked).length;
  return (
    <Section
      title="Merge conflicts"
      titleTip="Both sides changed these. The newer change was kept; choose another if you'd rather"
      right={<Button variant="ghost" size="sm" onClick={dismissConflicts}>Done</Button>}
    >
      <List ariaLabel="Merge conflicts">
        {[...new Set(conflicts.map(ownerOf))].map((owner) => (
          <ListGroup key={owner} title={ownerName(owner)}>
            {conflicts
              .filter((c) => ownerOf(c) === owner)
              .map((c) => {
                const take = choices[conflictKey(c)] ?? c.picked;
                const file = conflictFile(c.setting);
                const mine = file === null ? describeValue(c.setting, c.ours, lookup) : "my copy";
                const theirs = file === null ? describeValue(c.setting, c.theirs, lookup) : "their copy";
                return (
                  <ListRow
                    key={conflictKey(c)}
                    label={file === null ? settingName(c.setting, lookup) : "Whole file"}
                    detail={file === null ? (take === "ours" ? mine : theirs) : take === "ours" ? "mine" : "theirs"}
                    title={file === null ? `${photoName(c.photoId)}
Mine: ${mine}
Theirs: ${theirs}` : `The whole file ${file}: keep mine or take theirs`}
                    actions={[
                      { label: "Mine", title: `Keep ${mine}`, pressed: take === "ours", onClick: () => chooseSide(c.photoId, c.setting, "ours") },
                      { label: "Theirs", title: `Take ${theirs}`, pressed: take === "theirs", onClick: () => chooseSide(c.photoId, c.setting, "theirs") },
                    ]}
                  />
                );
              })}
          </ListGroup>
        ))}
      </List>
      {changes > 0 && (
        <Button variant="primary" size="sm" full onClick={() => void applyChoices()}>
          {`Apply ${countText(changes, "choice")}`}
        </Button>
      )}
    </Section>
  );
}

function Log({ commits, status, more }: { commits: GitCommitInfo[] | undefined; status: GitStatus; more?: () => void }) {
  const { Button, List, ListRow } = api.ui;
  const store = historyStore();
  const selected = store((s) => s.selected);
  const since = store((s) => s.since);
  const reference = store((s) => s.reference);
  const hideAutomatic = useSetting(HIDE_AUTOMATIC_KEY, false);
  const counts = useChangeCounts(commits);
  const inDevelop = api.navigation.useCurrent() === "develop";
  const photoId = api.stores.useDevelopStore((s) => s.photoId);
  const compared = comparedCommit(reference, photoId);
  if (!commits) return <Note>Reading the history…</Note>;
  const shown = commits.filter((c) => !(hideAutomatic && isAutomatic(c)));
  if (shown.length === 0) return <Note>No commits to show.</Note>;
  return (
    <div className={LIST_CLASS}>
      <List ariaLabel="Commits">
        {shown.map((commit) => {
          const count = counts.get(commit.oid);
          const detail = [timeText(commit.author.timestamp)].filter(Boolean).join(" · ");
          const actions = [
            {
              label: "Photos changed since this commit",
              icon: "≠",
              pressed: since?.oid === commit.oid,
              onClick: () => void toggleChangedSince(commit),
            },
            ...(inDevelop && photoId
              ? [{ label: "Compare this photo with this commit", icon: "⇆", pressed: compared === commit.oid, onClick: () => void toggleCompare(commit) }]
              : []),
          ];
          return (
            <ListRow
              key={commit.oid}
              label={commitTitle(commit)}
              detail={detail}
              selected={selected === commit.oid}
              current={status.head === commit.oid}
              dimmed={isAutomatic(commit)}
              title={`${commit.message.trim() || commitTitle(commit)}
${commit.author.name}, ${exactTime(commit.author.timestamp)}${count == null ? "" : `
Changed ${countText(count, "photo")}`}
${shortId(commit.oid)}`}
              actions={actions}
              onClick={() => store.setState({ selected: selected === commit.oid ? null : commit.oid })}
            />
          );
        })}
      </List>
      {more && (
        <Button variant="ghost" size="sm" full title="Read the next older commits" onClick={more}>
          Show older commits
        </Button>
      )}
    </div>
  );
}

function Detail({ commit, head, writable, why }: { commit: GitCommitInfo; head: string | null; writable: boolean; why?: string }) {
  const { Badge, Button, Row, Section, Stack, Text } = api.ui;
  const workspace = useWorkspace(commit.oid);
  const latest = useWorkspace(head);
  const versions = versionsSummary(recordedWorkspace(workspace ?? null), head === commit.oid ? null : recordedWorkspace(latest ?? null));
  const revision = useRevision();
  const tags = useLoaded((g) => g.tags.list(), [revision])?.filter((t) => t.target === commit.oid);
  const busy = historyStore()((s) => s.busy > 0);
  return (
    <Section title={`Commit ${shortId(commit.oid)}`} titleTip={commit.oid}>
      <Stack gap={4}>
        <Text>{commit.message.trim() || shortId(commit.oid)}</Text>
        <Text tone="muted" size="xs">{`${commit.author.name}, ${exactTime(commit.author.timestamp)}`}</Text>
        {tags && tags.length > 0 && (
          <Row gap={4} wrap>
            {tags.map((t) => (
              <Badge key={t.name}>{tagLabel(t)}</Badge>
            ))}
          </Row>
        )}
        {versions && (
          <Text tone="muted" size="xs" title={`The Safelight and extension versions this commit's workspace recorded:
${versions.full}`}>
            {`Made with ${versions.text}`}
          </Text>
        )}
        <Row gap={4} wrap>
          <Button size="sm" disabled={!writable || busy} title={why ?? "Put every photo back as this commit had it. Your changes are saved first"} onClick={() => void checkout(commit, "all")}>
            Check out all
          </Button>
          <Button size="sm" disabled={!writable || busy} title={why ?? "Put only the selected photos (or the open one) back as this commit had them"} onClick={() => void checkout(commit, "selected")}>
            Check out selected
          </Button>
        </Row>
        <Row gap={4} wrap>
          <Button size="sm" disabled={!writable || busy} title={why ?? "Start a branch at this commit and switch to it"} onClick={() => void branchFrom(commit)}>
            Branch from here
          </Button>
          <Button size="sm" disabled={!writable || busy} title={why ?? "Mark this commit, such as “Sent to client”"} onClick={() => void createTag(commit)}>
            Tag
          </Button>
        </Row>
      </Stack>
    </Section>
  );
}

function DevelopChanges({ against, status }: { against: { oid: string; title: string }; status: GitStatus }) {
  const { List, ListRow, Section, Text } = api.ui;
  const inDevelop = api.navigation.useCurrent() === "develop";
  const photoId = api.stores.useDevelopStore((s) => s.photoId);
  // Each committed step of the open photo's edit is a new edit to compare, even when the photo was already counted as changed.
  const edits = api.stores.useDevelopStore((s) => `${s.history.length}:${s.historyIndex}`);
  const diff = usePhotoDiff(inDevelop ? against.oid : null, photoId, `${status.head}${status.changedPhotos}${edits}`);
  if (!inDevelop || !photoId || diff === undefined) return null;
  const lines = diff ? describeChanges(diff.changes, paramLookup()) : [];
  return (
    <Section title="Changed in this photo" titleTip={`Since “${against.title}”`}>
      {lines.length === 0 ? (
        <Text tone="muted" size="sm">
          Same as this commit.
        </Text>
      ) : (
        <List ariaLabel="Settings changed since this commit">
          {lines.map((line) => (
            <ListRow key={line} label={line} />
          ))}
        </List>
      )}
    </Section>
  );
}

function Branches({ status, revision, writable }: { status: GitStatus; revision: number; writable: boolean }) {
  const folded = fold("Branches");
  const { List, ListRow, Section } = api.ui;
  const branches = useLoaded((g) => g.branches.list(), [revision]);
  const busy = historyStore()((s) => s.busy > 0);
  if (!branches) return null;
  return (
    <Section title="Branches" {...folded}>
      <List ariaLabel="Branches">
        {branches.map((b) => (
          <ListRow
            key={b.name}
            label={b.name}
            detail={shortId(b.head)}
            current={b.current}
            title={b.current ? "The branch you are on" : writable ? "Double-click to rename" : "Only the branch you are on can be looked at here"}
            onRename={writable ? (name) => void renameBranch(b.name, name) : undefined}
            actions={
              b.current || !writable
                ? []
                : [
                    { label: `Switch to ${b.name}`, icon: "→", disabled: busy, onClick: () => void switchBranch(b.name) },
                    { label: `Merge ${b.name} into ${status.branch ?? "this branch"}`, icon: "⇉", onClick: () => void mergeBranch(b.name, status.branch ?? "this branch") },
                  ]
            }
            onRemove={b.current || !writable ? undefined : () => void removeBranch(b.name)}
            removeLabel={`Throw away branch ${b.name}`}
          />
        ))}
      </List>
    </Section>
  );
}

function Tags({ revision, writable }: { revision: number; writable: boolean }) {
  const folded = fold("Tags");
  const { List, ListRow, Section, Text } = api.ui;
  const tags = useLoaded((g) => g.tags.list(), [revision]);
  const store = historyStore();
  if (!tags) return null;
  return (
    <Section title="Tags" {...folded}>
      {tags.length === 0 ? (
        <Text tone="muted" size="sm" title="Tag a commit to mark a delivery">
          No tags
        </Text>
      ) : (
        <List ariaLabel="Tags">
          {tags.map((t) => (
            <ListRow
              key={t.name}
              label={tagLabel(t)}
              detail={t.message && refNameFrom(t.message) !== t.name ? t.message : shortId(t.target)}
              title={`${t.name}${t.message ? `\n${t.message}` : ""}\n${shortId(t.target)}`}
              onClick={() => store.setState({ selected: t.target })}
              onRemove={writable ? () => void removeTag(t.name) : undefined}
              removeLabel={`Remove tag ${t.name}`}
            />
          ))}
        </List>
      )}
    </Section>
  );
}

function Remotes({ status, revision, writable, why }: { status: GitStatus; revision: number; writable: boolean; why?: string }) {
  const folded = fold("Remotes");
  const { Button, List, ListRow, Section, Text, TextInput } = api.ui;
  const remotes = useLoaded((g) => g.remotes.list(), [revision]);
  const counts = useRemoteCounts(remotes?.map((r) => r.name), status.branch, revision);
  const [name, setName] = React.useState("");
  const [url, setUrl] = React.useState("");
  const busy = historyStore()((s) => s.busy > 0);
  if (!remotes) return null;
  const add = async () => {
    if (await addRemote(name, url)) {
      setName("");
      setUrl("");
    }
  };
  return (
    <Section title="Remotes" {...folded}>
      {remotes.length === 0 && (
        <Text tone="muted" size="sm" title="A remote keeps a copy somewhere else, such as a private repository on a hosting site">
          No remotes
        </Text>
      )}
      <List ariaLabel="Remotes">
        {remotes.map((r) => {
          const count = counts?.get(r.name);
          const detail = !r.usable ? "https only" : count === undefined ? "" : count === null ? "not fetched" : `↑${count.ahead} ↓${count.behind}`;
          return (
            <ListRow
              key={r.name}
              label={r.name}
              detail={detail}
              dimmed={!r.usable}
              title={`${r.url}${count ? `\n${countText(count.ahead, "commit")} to push, ${countText(count.behind, "commit")} to pull` : ""}`}
              actions={
                r.usable
                  ? [
                      { label: `Fetch from ${r.name}`, icon: "↻", disabled: busy, onClick: () => void fetchRemote(r.name) },
                      { label: `Push to ${r.name}`, title: why, icon: "↑", disabled: busy || !writable, onClick: () => void pushRemote(r.name, status.branch) },
                      { label: `Pull from ${r.name}`, title: why, icon: "↓", disabled: busy || !writable, onClick: () => void pullRemote(r.name, status.branch) },
                    ]
                  : []
              }
              onRemove={writable ? () => void removeRemote(r.name) : undefined}
              removeLabel={`Remove remote ${r.name}`}
            />
          );
        })}
      </List>
      {writable && (
        <div className={FORM_CLASS}>
          <TextInput aria-label="Remote name" placeholder="Name, such as origin" value={name} onChange={setName} />
          <TextInput aria-label="Remote address" placeholder="https://…" value={url} onChange={setUrl} />
          <Button size="sm" disabled={busy || !name.trim() || !url.trim()} onClick={() => void add()}>
            Add remote
          </Button>
        </div>
      )}
    </Section>
  );
}
