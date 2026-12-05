// A stand-in for api.git: an in-memory history that records every call and
// answers from what a test sets up. A call can be made to reject with a given
// error code. It is not a git implementation: each answer is what the test says.

import { create } from "zustand";
import type { GitErrorCode } from "../../src/errors";
import type {
  GitAPI,
  GitCommitInfo,
  GitConflict,
  GitMergeResult,
  GitPhotoAt,
  GitPhotoDiff,
  GitStatus,
  GitWorkspace,
  GitWriteResult,
} from "../../src/safelight";

export const gitError = (code: GitErrorCode, message = `raw ${code}`) => Object.assign(new Error(message), { code, detail: null });

export function commit(oid: string, message: string, extra: Partial<GitCommitInfo> & { at?: number; by?: string } = {}): GitCommitInfo {
  return {
    oid,
    message,
    ...(extra.auto ? { auto: extra.auto } : {}),
    author: { name: extra.by ?? "Anthony", email: "a@example.com", timestamp: extra.at ?? 1_700_000_000, timezoneOffset: 0 },
    parents: extra.parents ?? [],
  };
}

export const STATUS: GitStatus = {
  available: true,
  initialized: true,
  readOnly: false,
  branch: "main",
  head: "c3",
  changedPhotos: 0,
  changedOther: [],
  leftOut: [],
  busy: false,
  author: { name: "Anthony", email: "" },
};

export const WRITTEN: GitWriteResult = { savedFirst: null, restored: ["p1", "p2"], notInCatalogue: [], notInCommit: [], leftOut: [] };

export interface FakeGit {
  api: GitAPI;
  /** Every call as "name" with its arguments, in order. */
  calls: [string, ...unknown[]][];
  status: ReturnType<typeof createStatus>;
  data: {
    log: GitCommitInfo[];
    diffs: Record<string, GitPhotoDiff[]>;
    changedSince: Record<string, string[]>;
    photos: Record<string, GitPhotoAt | null>;
    workspaces: Record<string, GitWorkspace | null>;
    branches: { name: string; head: string; current: boolean }[];
    tags: { name: string; target: string; message: string | null }[];
    remotes: { name: string; url: string; usable: boolean }[];
    remoteLogs: Record<string, GitCommitInfo[]>;
    checkout: GitWriteResult;
    merge: GitMergeResult;
  };
  /** Make the next call named `method` reject, once. */
  reject(method: string, code: GitErrorCode): void;
  /** Tell onChange listeners the history changed. */
  changed(): void;
}

const createStatus = (initial: GitStatus) => create<GitStatus>()(() => initial);

export function fakeGit(initial: Partial<GitStatus> = {}): FakeGit {
  const calls: [string, ...unknown[]][] = [];
  const status = createStatus({ ...STATUS, ...initial });
  const listeners = new Set<() => void>();
  const rejections = new Map<string, GitErrorCode>();
  const data: FakeGit["data"] = {
    log: [commit("c3", "Warm look", { parents: ["c2"], at: 1_700_000_300 }), commit("c2", "Before Paste Settings", { parents: ["c1"], at: 1_700_000_200, auto: "before-batch" }), commit("c1", "First", { at: 1_700_000_100 })],
    diffs: {},
    changedSince: {},
    photos: {},
    workspaces: {},
    branches: [{ name: "main", head: "c3", current: true }],
    tags: [],
    remotes: [],
    remoteLogs: {},
    checkout: WRITTEN,
    merge: { kind: "merged", commit: "c4", conflicts: [], ...WRITTEN },
  };

  const call = <T>(name: string, args: unknown[], answer: () => T): Promise<T> => {
    calls.push([name, ...args]);
    const code = rejections.get(name);
    if (code) {
      rejections.delete(name);
      return Promise.reject(gitError(code));
    }
    return Promise.resolve(answer());
  };

  const api: GitAPI = {
    status: () => call("status", [], () => status.getState()),
    useStatus: () => status(),
    init: () => call("init", [], () => data.log[0]),
    commit: (message) => call("commit", [message], () => (status.getState().changedPhotos === 0 && message === "nothing" ? null : commit("c9", message ?? "Snapshot"))),
    log: (options) =>
      call("log", [options], () => {
        const ref = options?.ref;
        const page = (log: GitCommitInfo[]) => log.slice(0, options?.limit ?? log.length);
        if (ref?.startsWith("refs/remotes/")) {
          const log = data.remoteLogs[ref];
          if (!log) throw gitError("not-found");
          return page(log);
        }
        const named = ref ? data.log.findIndex((c) => c.oid === ref) : -1;
        return page(named > 0 ? data.log.slice(named) : data.log);
      }),
    diff: (options) => call("diff", [options], () => data.diffs[`${options.from}>${options.to ?? "now"}`] ?? []),
    changedSince: (ref) => call("changedSince", [ref], () => data.changedSince[ref] ?? []),
    readPhoto: (ref, id) => call("readPhoto", [ref, id], () => data.photos[`${ref}:${id}`] ?? null),
    readWorkspace: (ref) => call("readWorkspace", [ref], () => data.workspaces[ref] ?? null),
    checkout: (options) => call("checkout", [options], () => data.checkout),
    branches: {
      list: () => call("branches.list", [], () => data.branches),
      create: (name, from) => call("branches.create", [name, from], () => undefined),
      switch: (name) => call("branches.switch", [name], () => data.checkout),
      rename: (from, to) => call("branches.rename", [from, to], () => undefined),
      remove: (name) => call("branches.remove", [name], () => undefined),
    },
    merge: (ref, options) => call("merge", [ref, options], () => data.merge),
    resolve: (picks) => call("resolve", [picks], () => data.checkout),
    tags: {
      list: () => call("tags.list", [], () => data.tags),
      create: (name, options) => call("tags.create", [name, options], () => undefined),
      remove: (name) => call("tags.remove", [name], () => undefined),
    },
    remotes: {
      list: () => call("remotes.list", [], () => data.remotes),
      add: (name, url) => call("remotes.add", [name, url], () => undefined),
      remove: (name) => call("remotes.remove", [name], () => undefined),
      fetch: (name, options) => call("remotes.fetch", [name, options], () => undefined),
      push: (name, options) => call("remotes.push", [name, options?.branch], () => undefined),
      pull: (name, options) => call("remotes.pull", [name, options], () => data.merge),
    },
    objects: {
      pack: () => Promise.reject(new Error("not used")),
      unpack: () => Promise.reject(new Error("not used")),
    },
    head: () => call("head", [], () => ({ initialized: true, branch: status.getState().branch, head: status.getState().head })),
    onWillWriteBack: () => () => undefined,
    onDidWriteBack: () => () => undefined,
    onChange: (cb) => {
      listeners.add(cb);
      return () => void listeners.delete(cb);
    },
  };

  return {
    api,
    calls,
    status,
    data,
    reject: (method, code) => void rejections.set(method, code),
    changed: () => listeners.forEach((cb) => cb()),
  };
}

export const conflict = (photoId: string, setting: string, extra: Partial<GitConflict> = {}): GitConflict => ({
  photoId,
  setting,
  base: 0,
  ours: 1,
  theirs: 2,
  picked: "theirs",
  oursChangedAt: 1,
  theirsChangedAt: 2,
  ...extra,
});
