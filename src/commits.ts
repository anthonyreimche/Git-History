// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// How a commit reads in the log: its first line, whether Safelight made it by
// itself, when, and the workspace and extension versions it was made with.
// Pure, so test/commits.test.ts can import it straight into Node.

import type { GitCommitInfo, GitWorkspace } from "./safelight";
import { english, type Translate } from "./text";

/** Whether Safelight made the commit by itself (core marks it with `auto`). */
export const isAutomatic = (commit: Pick<GitCommitInfo, "auto">): boolean => commit.auto !== undefined;

export const firstLine = (message: string): string => message.split("\n", 1)[0].trim();

export const shortId = (oid: string): string => oid.slice(0, 7);

/** What the log calls a commit: its first line, or its short id for one with no message. */
export const commitTitle = (commit: Pick<GitCommitInfo, "oid" | "message">): string =>
  firstLine(commit.message) || shortId(commit.oid);

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "just now", "5 min ago", "3 h ago", "Yesterday", "4 days ago", else the date. */
export function timeText(timestamp: number, now: number = Date.now() / 1000, t: Translate = english): string {
  const age = now - timestamp;
  if (age < MINUTE) return t("just now");
  if (age < HOUR) return t("{count} min ago", { count: Math.floor(age / MINUTE) });
  if (age < DAY) return t("{count} h ago", { count: Math.floor(age / HOUR) });
  if (age < 2 * DAY) return t("Yesterday");
  if (age < 7 * DAY) return t("{count} days ago", { count: Math.floor(age / DAY) });
  return new Date(timestamp * 1000).toLocaleDateString("en-CA");
}

/** The date and time in full, in the language's own order ("en" reads as Canadian English). */
export const exactTime = (timestamp: number, language = "en"): string =>
  new Date(timestamp * 1000).toLocaleString(language === "en" ? "en-CA" : language);

export interface RecordedExtension {
  id: string;
  name: string;
  version: string;
}

/** What a commit's workspace recorded: the Safelight version, how the layout
 *  treats its extensions' versions, and the versions it kept. */
export interface RecordedWorkspace {
  app: string | null;
  mode: "record" | "lock";
  extensions: RecordedExtension[];
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** The versions a commit was made with, or null when its workspace kept none
 *  (no saved layout, or a lock that was off). The layout is a genuine runtime
 *  boundary: a commit may hold any saved layout, so every field is checked. */
export function recordedWorkspace(workspace: GitWorkspace | null): RecordedWorkspace | null {
  const lock = workspace?.layout?.lock;
  if (!isRecord(lock) || (lock.mode !== "record" && lock.mode !== "lock") || !isRecord(lock.extensions)) return null;
  const extensions: RecordedExtension[] = [];
  for (const [id, entry] of Object.entries(lock.extensions)) {
    if (!isRecord(entry) || typeof entry.version !== "string") continue;
    extensions.push({ id, name: typeof entry.name === "string" ? entry.name : id, version: entry.version });
  }
  extensions.sort((a, b) => a.name.localeCompare(b.name));
  const app = isRecord(lock.recorded) && typeof lock.recorded.app === "string" ? lock.recorded.app : null;
  return { app, mode: lock.mode, extensions };
}

/** What the commit's detail says of the versions it was made with: those that
 *  differ from `baseline` (another commit's record, such as the branch's
 *  latest) and a count, with every one in `full` for a tooltip. */
export function versionsSummary(
  recorded: RecordedWorkspace | null,
  baseline: RecordedWorkspace | null,
  t: Translate = english,
): { text: string; full: string } | null {
  if (!recorded) return null;
  const known = new Map(baseline?.extensions.map((e) => [e.id, e.version]));
  const differ = recorded.extensions.filter((e) => known.get(e.id) !== e.version);
  const all = workspaceLines(recorded);
  const app = recorded.app && recorded.app !== baseline?.app ? [`Safelight ${recorded.app}`] : [];
  const parts = [...app, ...(baseline ? differ : []).map((e) => `${e.name} ${e.version}`)];
  const count = recorded.extensions.length;
  const text = !baseline
    ? t("{count} extensions", { count })
    : parts.length === 0
      ? t("{count} extensions, the same versions as the latest commit", { count })
      : t("{count} extensions; these differ from the latest commit: {list}", { count, list: parts.join(", ") });
  return { text, full: all.join("\n") };
}

/** The lines the commit's detail shows for its recorded versions. */
export function workspaceLines(recorded: RecordedWorkspace | null): string[] {
  if (!recorded) return [];
  const lines = recorded.app ? [`Safelight ${recorded.app}`] : [];
  return [...lines, ...recorded.extensions.map((e) => `${e.name} ${e.version}`)];
}

/** How many commits `local` holds that `remote` doesn't (ahead), and the other
 *  way round (behind), from the two logs, newest first: each is the position of
 *  the first commit the other has. Exact for a line of commits. A log that
 *  shares none with the other is counted whole. */
export function aheadBehind(local: readonly string[], remote: readonly string[]): { ahead: number; behind: number } | null {
  const mine = new Set(local);
  const theirs = new Set(remote);
  const ahead = local.findIndex((oid) => theirs.has(oid));
  const behind = remote.findIndex((oid) => mine.has(oid));
  return ahead < 0 || behind < 0 ? null : { ahead, behind };
}

/** `aheadBehind` over logs read a window at a time: the window doubles until
 *  the two logs meet, or a log ends (then it is whole). */
export async function countAheadBehind(
  read: (ref: "local" | "remote", limit: number) => Promise<readonly string[]>,
  start = 200,
  most = 51_200,
): Promise<{ ahead: number; behind: number }> {
  for (let limit = start; ; limit *= 2) {
    const [local, remote] = [await read("local", limit), await read("remote", limit)];
    const found = aheadBehind(local, remote);
    if (found) return found;
    if ((local.length < limit && remote.length < limit) || limit >= most) return { ahead: local.length, behind: remote.length };
  }
}
