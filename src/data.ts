// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// What the panel reads from the history, kept fresh: each read runs again when
// the history changes in any window, and an answer for what has since changed
// is thrown away rather than shown.

import { countAheadBehind } from "./commits";
import { report } from "./actions";
import { isOpeningError } from "./errors";
import { React, api } from "./rt";
import type { GitAPI, GitCommitInfo, GitPhotoDiff, GitWorkspace } from "./safelight";

/** A number that goes up each time the history changes, in any window. */
export function useRevision(): number {
  const [revision, setRevision] = React.useState(0);
  React.useEffect(() => api.git?.onChange(() => setRevision((r) => r + 1)), []);
  return revision;
}

let lastFailure = "";

/** `load`'s answer, or undefined until it comes, and again after a change to
 *  `deps`. A failure is reported once, not on every refresh. */
export function useLoaded<T>(load: (git: GitAPI) => Promise<T>, deps: React.DependencyList): T | undefined {
  const [value, setValue] = React.useState<T>();
  React.useEffect(() => {
    let current = true;
    const git = api.git;
    if (!git) return;
    load(git).then(
      (answer) => {
        if (!current) return;
        lastFailure = "";
        setValue(answer);
      },
      (error: unknown) => {
        if (!current) return;
        setValue(undefined);
        const text = error instanceof Error ? error.message : String(error);
        if (text !== lastFailure && !isOpeningError(error)) report(error);
        lastFailure = text;
      },
    );
    return () => {
      current = false;
    };
  }, deps);
  return value;
}

export const LOG_PAGE = 200;

/** The branch's newest `limit` commits. */
export const useLog = (revision: number, limit: number): GitCommitInfo[] | undefined =>
  useLoaded((git) => git.log({ limit }), [revision, limit]);

/** One commit by id, for one the log hasn't reached (a tag on an old commit). */
export const useCommit = (oid: string | null, skip: boolean): GitCommitInfo | null | undefined =>
  useLoaded(async (git) => (oid && !skip ? ((await git.log({ ref: oid, limit: 1 }))[0] ?? null) : null), [oid, skip]);

const counts = new Map<string, number | null>();

/** Forget the photo counts worked out, as when the extension stops. */
export const forgetCounts = (): void => counts.clear();

/** How many photos each commit changed from its first parent, worked out a
 *  commit at a time for the ones shown, newest first. A commit with no parent
 *  has none to compare with: null. */
export function useChangeCounts(commits: readonly GitCommitInfo[] | undefined): ReadonlyMap<string, number | null> {
  const [, tick] = React.useState(0);
  React.useEffect(() => {
    let current = true;
    const git = api.git;
    if (!git || !commits) return;
    void (async () => {
      for (const commit of commits.slice(0, 40)) {
        if (!current) return;
        if (counts.has(commit.oid)) continue;
        const parent = commit.parents[0];
        try {
          counts.set(commit.oid, parent ? (await git.diff({ from: parent, to: commit.oid })).length : null);
        } catch {
          return;
        }
        if (current) tick((n) => n + 1);
      }
    })();
    return () => {
      current = false;
    };
  }, [commits]);
  return counts;
}

export const useWorkspace = (oid: string | null): GitWorkspace | null | undefined =>
  useLoaded(async (git) => (oid ? git.readWorkspace(oid) : null), [oid]);

/** What differs in one photo between `oid` and now. */
export const usePhotoDiff = (oid: string | null, photoId: string | null, signal: unknown): GitPhotoDiff | null | undefined =>
  useLoaded(
    async (git) => (oid && photoId ? ((await git.diff({ from: oid, photoIds: [photoId] }))[0] ?? null) : null),
    [oid, photoId, signal],
  );

export interface RemoteCounts {
  ahead: number;
  behind: number;
}

/** Per remote: how far this branch is ahead of and behind its copy there, or
 *  null before it has been fetched. */
export const useRemoteCounts = (
  remotes: readonly string[] | undefined,
  branch: string | null,
  revision: number,
): ReadonlyMap<string, RemoteCounts | null> | undefined =>
  useLoaded(
    async (git) => {
      const result = new Map<string, RemoteCounts | null>();
      if (!remotes || !branch) return result;
      for (const remote of remotes) {
        try {
          const read = async (side: "local" | "remote", limit: number) =>
            (await git.log({ ref: side === "local" ? branch : `refs/remotes/${remote}/${branch}`, limit })).map((c) => c.oid);
          result.set(remote, await countAheadBehind(read));
        } catch {
          result.set(remote, null);
        }
      }
      return result;
    },
    [remotes?.join("\n"), branch, revision],
  );
