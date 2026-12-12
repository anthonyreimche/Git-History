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
import { commitTitle, exactTime, isAutomatic, recordedWorkspace, shortId, timeText, versionsSummary } from "./commits";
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
  const t = api.i18n.useT();
  return (
    <Panel id={PANEL_TITLE} title={t(PANEL_TITLE)}>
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
  const t = api.i18n.useT();
  if (!git || !status) return <Note>{t("Git History needs permission to use the project's history.")}</Note>;
  if (!status.available) return <Note>{t("Project history works in the desktop app, with a project open.")}</Note>;
  if (!status.initialized) return <Start status={status} />;
  return <Working status={status} />;
}

function Start({ status }: { status: GitStatus }) {
  const { Button } = api.ui;
  const busy = historyStore()((s) => s.busy > 0);
  const t = api.i18n.useT();
  const refused = status.readOnly !== false;
  return (
    <>
      <Note>{t("No history yet.")}</Note>
      {refused && <ReadOnly status={status} />}
      <Button
        variant="primary"
        full
        disabled={busy || refused}
        title={
          status.readOnly
            ? readOnlyWords(status.readOnly, t)
            : t("Save every photo's settings as the first commit, made as the name in Preferences ▸ Previews ▸ Your name. Then you can try a look on a branch, compare, and keep it or throw it away")
        }
        onClick={() => void startHistory()}
      >
        {t("Start history")}
      </Button>
    </>
  );
}

function ReadOnly({ status }: { status: GitStatus }) {
  const t = api.i18n.useT();
  const reason: Record<Exclude<GitStatus["readOnly"], false>, string> = {
    "read-only-folder": "This folder is read-only, so its history can be looked at but not changed.",
    "read-only-open": "This project was opened read-only, so its history can be looked at but not changed.",
    "main-window-only": "This is a pop-out window. Only the main window can change the history.",
  };
  return status.readOnly ? <api.ui.Callout tone="warning">{t(reason[status.readOnly])}</api.ui.Callout> : null;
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
  const t = api.i18n.useT();
  const writable = status.readOnly === false;
  const why = status.readOnly ? readOnlyWords(status.readOnly, t) : undefined;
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
  const t = api.i18n.useT();
  const commit = async () => {
    if ((await commitNow(message)) !== "failed") setMessage("");
  };
  const photos = status.changedPhotos;
  const other = status.changedOther.length > 0;
  const text =
    photos > 0 && other
      ? t("{count} photos changed, other data changed", { count: photos })
      : photos > 0
        ? t("{count} photos changed", { count: photos })
        : other
          ? t("other data changed")
          : t("Nothing changed since the last commit");
  return (
    <>
      <Row gap={4}>
        <TextInput
          aria-label={t("Commit message")}
          placeholder={t("Message")}
          value={message}
          disabled={!writable}
          onChange={setMessage}
          onKeyDown={(e) => e.key === "Enter" && writable && !busy && void commit()}
        />
        <Button
          variant="primary"
          size="sm"
          disabled={!writable || busy}
          title={status.readOnly ? readOnlyWords(status.readOnly, t) : t("Commit every photo's settings as they are now")}
          onClick={() => void commit()}
        >
          {t("Commit")}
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
  const t = api.i18n.useT();
  if (!branches || branches.length === 0) return null;
  return (
    <Row gap={4}>
      <Select
        ariaLabel={t("Branch")}
        title={status.readOnly ? readOnlyWords(status.readOnly, t) : t("The branch you are on. Choosing another puts its photos' settings back, after saving yours")}
        value={status.branch ?? ""}
        disabled={!writable || busy}
        placeholder={t("Detached")}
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
  const t = api.i18n.useT();
  if (!since) return null;
  return (
    <Callout tone="info" role="status">
      {t("{count} photos differ from “{title}”.", { count: changed.size, title: since.title })}{" "}
      <Button variant="ghost" size="sm" onClick={clearSince}>
        {t("Show all photos")}
      </Button>
    </Callout>
  );
}

function Conflicts() {
  const store = historyStore();
  const conflicts = store((s) => s.conflicts);
  const choices = store((s) => s.choices);
  const lookup = paramLookup();
  const t = api.i18n.useT();
  const { Button, List, ListGroup, ListRow, Section } = api.ui;
  const ownerOf = (c: GitConflict) => (conflictFile(c.setting) ?? c.photoId);
  const ownerName = (owner: string) => (conflictFile(owner) === null && owner !== "" && !owner.includes("/") ? photoName(owner) : fileName(owner, t));
  const changes = conflicts.filter((c) => (choices[conflictKey(c)] ?? c.picked) !== c.picked).length;
  return (
    <Section
      title={t("Merge conflicts")}
      titleTip={t("Both sides changed these. The newer change was kept; choose another if you'd rather")}
      right={
        <Button variant="ghost" size="sm" onClick={dismissConflicts}>
          {t("Done")}
        </Button>
      }
    >
      <List ariaLabel={t("Merge conflicts")}>
        {[...new Set(conflicts.map(ownerOf))].map((owner) => (
          <ListGroup key={owner} title={ownerName(owner)}>
            {conflicts
              .filter((c) => ownerOf(c) === owner)
              .map((c) => {
                const take = choices[conflictKey(c)] ?? c.picked;
                const file = conflictFile(c.setting);
                const mine = file === null ? describeValue(c.setting, c.ours, lookup, t) : t("my copy");
                const theirs = file === null ? describeValue(c.setting, c.theirs, lookup, t) : t("their copy");
                return (
                  <ListRow
                    key={conflictKey(c)}
                    label={file === null ? settingName(c.setting, lookup, t) : t("Whole file")}
                    detail={file === null ? (take === "ours" ? mine : theirs) : take === "ours" ? t("mine") : t("theirs")}
                    title={
                      file === null
                        ? t("{photo}\nMine: {mine}\nTheirs: {theirs}", { photo: photoName(c.photoId), mine, theirs })
                        : t("The whole file {file}: keep mine or take theirs", { file })
                    }
                    actions={[
                      { label: t("Mine"), title: t("Keep {value}", { value: mine }), pressed: take === "ours", onClick: () => chooseSide(c.photoId, c.setting, "ours") },
                      { label: t("Theirs"), title: t("Take {value}", { value: theirs }), pressed: take === "theirs", onClick: () => chooseSide(c.photoId, c.setting, "theirs") },
                    ]}
                  />
                );
              })}
          </ListGroup>
        ))}
      </List>
      {changes > 0 && (
        <Button variant="primary" size="sm" full onClick={() => void applyChoices()}>
          {t("Apply {count} choices", { count: changes })}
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
  const t = api.i18n.useT();
  const language = api.i18n.useLanguage();
  if (!commits) return <Note>{t("Reading the history…")}</Note>;
  const shown = commits.filter((c) => !(hideAutomatic && isAutomatic(c)));
  if (shown.length === 0) return <Note>{t("No commits to show.")}</Note>;
  return (
    <div className={LIST_CLASS}>
      <List ariaLabel={t("Commits")}>
        {shown.map((commit) => {
          const count = counts.get(commit.oid);
          const detail = [timeText(commit.author.timestamp, undefined, t)].filter(Boolean).join(" · ");
          const actions = [
            {
              label: t("Photos changed since this commit"),
              icon: "≠",
              pressed: since?.oid === commit.oid,
              onClick: () => void toggleChangedSince(commit),
            },
            ...(inDevelop && photoId
              ? [{ label: t("Compare this photo with this commit"), icon: "⇆", pressed: compared === commit.oid, onClick: () => void toggleCompare(commit) }]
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
              title={[
                commit.message.trim() || commitTitle(commit),
                `${commit.author.name}, ${exactTime(commit.author.timestamp, language)}`,
                ...(count == null ? [] : [t("Changed {count} photos", { count })]),
                shortId(commit.oid),
              ].join("\n")}
              actions={actions}
              onClick={() => store.setState({ selected: selected === commit.oid ? null : commit.oid })}
            />
          );
        })}
      </List>
      {more && (
        <Button variant="ghost" size="sm" full title={t("Read the next older commits")} onClick={more}>
          {t("Show older commits")}
        </Button>
      )}
    </div>
  );
}

function Detail({ commit, head, writable, why }: { commit: GitCommitInfo; head: string | null; writable: boolean; why?: string }) {
  const { Badge, Button, Row, Section, Stack, Text } = api.ui;
  const t = api.i18n.useT();
  const language = api.i18n.useLanguage();
  const workspace = useWorkspace(commit.oid);
  const latest = useWorkspace(head);
  const versions = versionsSummary(recordedWorkspace(workspace ?? null), head === commit.oid ? null : recordedWorkspace(latest ?? null), t);
  const revision = useRevision();
  const tags = useLoaded((g) => g.tags.list(), [revision])?.filter((tag) => tag.target === commit.oid);
  const busy = historyStore()((s) => s.busy > 0);
  return (
    <Section title={t("Commit {id}", { id: shortId(commit.oid) })} titleTip={commit.oid}>
      <Stack gap={4}>
        <Text>{commit.message.trim() || shortId(commit.oid)}</Text>
        <Text tone="muted" size="xs">{`${commit.author.name}, ${exactTime(commit.author.timestamp, language)}`}</Text>
        {tags && tags.length > 0 && (
          <Row gap={4} wrap>
            {tags.map((tag) => (
              <Badge key={tag.name}>{tagLabel(tag)}</Badge>
            ))}
          </Row>
        )}
        {versions && (
          <Text tone="muted" size="xs" title={t("The Safelight and extension versions this commit's workspace recorded:\n{versions}", { versions: versions.full })}>
            {t("Made with {versions}", { versions: versions.text })}
          </Text>
        )}
        <Row gap={4} wrap>
          <Button size="sm" disabled={!writable || busy} title={why ?? t("Put every photo back as this commit had it. Your changes are saved first")} onClick={() => void checkout(commit, "all")}>
            {t("Check out all")}
          </Button>
          <Button size="sm" disabled={!writable || busy} title={why ?? t("Put only the selected photos (or the open one) back as this commit had them")} onClick={() => void checkout(commit, "selected")}>
            {t("Check out selected")}
          </Button>
        </Row>
        <Row gap={4} wrap>
          <Button size="sm" disabled={!writable || busy} title={why ?? t("Start a branch at this commit and switch to it")} onClick={() => void branchFrom(commit)}>
            {t("Branch from here")}
          </Button>
          <Button size="sm" disabled={!writable || busy} title={why ?? t("Mark this commit, such as “Sent to client”")} onClick={() => void createTag(commit)}>
            {t("Tag")}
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
  const t = api.i18n.useT();
  if (!inDevelop || !photoId || diff === undefined) return null;
  const lines = diff ? describeChanges(diff.changes, paramLookup(), t) : [];
  return (
    <Section title={t("Changed in this photo")} titleTip={t("Since “{title}”", { title: against.title })}>
      {lines.length === 0 ? (
        <Text tone="muted" size="sm">
          {t("Same as this commit.")}
        </Text>
      ) : (
        <List ariaLabel={t("Settings changed since this commit")}>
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
  const t = api.i18n.useT();
  if (!branches) return null;
  const into = status.branch ?? t("this branch");
  return (
    <Section title={t("Branches")} {...folded}>
      <List ariaLabel={t("Branches")}>
        {branches.map((b) => (
          <ListRow
            key={b.name}
            label={b.name}
            detail={shortId(b.head)}
            current={b.current}
            title={b.current ? t("The branch you are on") : writable ? t("Double-click to rename") : t("Only the branch you are on can be looked at here")}
            onRename={writable ? (name) => void renameBranch(b.name, name) : undefined}
            actions={
              b.current || !writable
                ? []
                : [
                    { label: t("Switch to {name}", { name: b.name }), icon: "→", disabled: busy, onClick: () => void switchBranch(b.name) },
                    { label: t("Merge {name} into {into}", { name: b.name, into }), icon: "⇉", onClick: () => void mergeBranch(b.name, into) },
                  ]
            }
            onRemove={b.current || !writable ? undefined : () => void removeBranch(b.name)}
            removeLabel={t("Throw away branch {name}", { name: b.name })}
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
  const t = api.i18n.useT();
  if (!tags) return null;
  return (
    <Section title={t("Tags")} {...folded}>
      {tags.length === 0 ? (
        <Text tone="muted" size="sm" title={t("Tag a commit to mark a delivery")}>
          {t("No tags")}
        </Text>
      ) : (
        <List ariaLabel={t("Tags")}>
          {tags.map((tag) => (
            <ListRow
              key={tag.name}
              label={tagLabel(tag)}
              detail={tag.message && refNameFrom(tag.message) !== tag.name ? tag.message : shortId(tag.target)}
              title={`${tag.name}${tag.message ? `\n${tag.message}` : ""}\n${shortId(tag.target)}`}
              onClick={() => store.setState({ selected: tag.target })}
              onRemove={writable ? () => void removeTag(tag.name) : undefined}
              removeLabel={t("Remove tag {name}", { name: tag.name })}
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
  const t = api.i18n.useT();
  if (!remotes) return null;
  const add = async () => {
    if (await addRemote(name, url)) {
      setName("");
      setUrl("");
    }
  };
  return (
    <Section title={t("Remotes")} {...folded}>
      {remotes.length === 0 && (
        <Text tone="muted" size="sm" title={t("A remote keeps a copy somewhere else, such as a private repository on a hosting site")}>
          {t("No remotes")}
        </Text>
      )}
      <List ariaLabel={t("Remotes")}>
        {remotes.map((r) => {
          const count = counts?.get(r.name);
          const detail = !r.usable ? t("https only") : count === undefined ? "" : count === null ? t("not fetched") : `↑${count.ahead} ↓${count.behind}`;
          return (
            <ListRow
              key={r.name}
              label={r.name}
              detail={detail}
              dimmed={!r.usable}
              title={[r.url, ...(count ? [t("{count} commits to push", { count: count.ahead }), t("{count} commits to pull", { count: count.behind })] : [])].join("\n")}
              actions={
                r.usable
                  ? [
                      { label: t("Fetch from {name}", { name: r.name }), icon: "↻", disabled: busy, onClick: () => void fetchRemote(r.name) },
                      { label: t("Push to {name}", { name: r.name }), title: why, icon: "↑", disabled: busy || !writable, onClick: () => void pushRemote(r.name, status.branch) },
                      { label: t("Pull from {name}", { name: r.name }), title: why, icon: "↓", disabled: busy || !writable, onClick: () => void pullRemote(r.name, status.branch) },
                    ]
                  : []
              }
              onRemove={writable ? () => void removeRemote(r.name) : undefined}
              removeLabel={t("Remove remote {name}", { name: r.name })}
            />
          );
        })}
      </List>
      {writable && (
        <div className={FORM_CLASS}>
          <TextInput aria-label={t("Remote name")} placeholder={t("Name, such as origin")} value={name} onChange={setName} />
          <TextInput aria-label={t("Remote address")} placeholder="https://…" value={url} onChange={setUrl} />
          <Button size="sm" disabled={busy || !name.trim() || !url.trim()} onClick={() => void add()}>
            {t("Add remote")}
          </Button>
        </div>
      )}
    </Section>
  );
}
