// A stand-in Safelight API over real React and zustand, with only what this
// extension uses: reading any other member throws, naming it. The kit's
// controls are plain HTML stand-ins that show the props they were given: a
// list row's `selected`, `current` and `dimmed` as data attributes, its actions
// as buttons named by their label. Core's dialogue is a div that a test host
// renders; confirmDialog answers what the test says; notices are recorded.

import * as React from "react";
import { create } from "zustand";
import type {
  CatalogPhoto,
  DevelopControlInfo,
  DevelopState,
  DialogContentProps,
  GridFilterContribution,
  ListRowProps,
  NoticeOptions,
  PanelContribution,
  SafelightAPI,
  SettingsContribution,
  StylesheetContribution,
  ThumbnailBadgeContribution,
  KeyActionContribution,
  ParamDescriptor,
} from "../../src/safelight";
import { fakeGit, type FakeGit } from "./fake-git";
import ENGLISH_PLURALS from "../../locales/en.json";

export interface Notice {
  message: string;
  tone: string;
  progress?: number | null;
  project?: boolean;
  closed: boolean;
}

export interface Rig {
  api: SafelightAPI;
  git: FakeGit;
  panels: PanelContribution[];
  stylesheets: StylesheetContribution[];
  settings: SettingsContribution[];
  filters: GridFilterContribution[];
  badges: ThumbnailBadgeContribution[];
  keybindings: KeyActionContribution[];
  notices: Notice[];
  /** What each confirmDialog asked, in order, and what it answers next. */
  confirms: { title: string; message: string; confirmLabel?: string; variant?: string }[];
  answerConfirm(yes: boolean): void;
  develop: ReturnType<typeof createDevelop>;
  project: { setState(next: { root: object | null }): void };
  catalog: ReturnType<typeof createCatalog>;
  /** The shared variables, by name. */
  variables: Map<string, unknown>;
  /** The ids a command on "these photos" acts on. */
  targets: string[];
  /** Where the window is: "library" or "develop". */
  module: { current: string };
  personName: string[];
  /** Renders what openDialog was handed. */
  Dialogs(): React.JSX.Element;
  /** Every key the extension asked api.i18n for, in any language. */
  asked: Set<string>;
}

type Message = string | { one?: string; other: string };
type Values = Readonly<Record<string, string | number>>;

/** A message as core shows it: the plural form `count` picks in `language`,
 *  its `{name}` placeholders filled. */
function format(message: Message, values: Values | undefined, language: string): string {
  const count = values?.count;
  const text =
    typeof message === "string"
      ? message
      : typeof count === "number" && new Intl.PluralRules(language).select(count) === "one" && message.one !== undefined
        ? message.one
        : message.other;
  return text.replace(/\{(\w+)\}/g, (token, name: string) => (values?.[name] === undefined ? token : String(values[name])));
}

const createDevelop = () => create<Pick<DevelopState, "photoId" | "history" | "historyIndex">>()(() => ({ photoId: null, history: [], historyIndex: -1 }));
const createCatalog = (photos: CatalogPhoto[]) => create<{ photos: CatalogPhoto[] }>()(() => ({ photos }));

export const photo = (id: string, filename = `${id}.nef`): CatalogPhoto => ({ id, filename }) as CatalogPhoto;

const controlsFor: Record<string, DevelopControlInfo> = {
  exposure: { key: "exposure", label: "Exposure", group: "Basic", toolId: "safelight.basic", kind: "number", min: -5, max: 5, step: 0.05, decimals: 1, unit: "EV", default: 0 },
};

export function fakeApi({
  git = fakeGit(),
  photos = [photo("p1"), photo("p2")],
  descriptors = {},
  settings = {},
  language = "en",
  messages = {},
}: {
  git?: FakeGit;
  photos?: CatalogPhoto[];
  descriptors?: Record<string, Partial<ParamDescriptor>>;
  settings?: Record<string, unknown>;
  language?: string;
  messages?: Record<string, Message>;
} = {}): Rig {
  const asked = new Set<string>();
  const english: Record<string, Message> = ENGLISH_PLURALS;
  const t = (key: string, values?: Values): string => {
    asked.add(key);
    const own = messages[key];
    return own === undefined ? format(english[key] ?? key, values, "en") : format(own, values, language);
  };
  const panels: PanelContribution[] = [];
  const stylesheets: StylesheetContribution[] = [];
  const settingSections: SettingsContribution[] = [];
  const filters: GridFilterContribution[] = [];
  const badges: ThumbnailBadgeContribution[] = [];
  const keybindings: KeyActionContribution[] = [];
  const notices: Notice[] = [];
  const confirms: Rig["confirms"] = [];
  const stored = new Map(Object.entries(settings));
  const listeners = new Set<(key: string, value: unknown) => void>();
  const variables = new Map<string, unknown>();
  const variableListeners = new Map<string, Set<(snapshot: { value: unknown }) => void>>();
  const dialogs = create<{ list: { id: number; component: React.ComponentType<DialogContentProps> }[] }>()(() => ({ list: [] }));
  const module = { current: "library" };
  const personName: string[] = [];
  let answer = true;
  let nextDialog = 0;
  const develop = createDevelop();
  const catalogStore = createCatalog(photos);
  const project = create<{ root: object | null }>()(() => ({ root: {} }));
  const rig: Partial<Rig> = { targets: [] };

  const Button = ({ variant, size, full, children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: string; size?: string; full?: boolean }) => (
    <button type="button" data-variant={variant} data-size={size} {...rest}>
      {children}
    </button>
  );
  const TextInput = ({ onChange, value, ...rest }: React.InputHTMLAttributes<HTMLInputElement> & { onChange: (v: string) => void; value: string }) => (
    <input value={value} onChange={(e) => onChange(e.target.value)} {...rest} />
  );
  const Select = ({ value, onChange, options = [], ariaLabel, disabled, title }: { value: string; onChange: (v: string) => void; options?: { value: string; label: string }[]; ariaLabel?: string; disabled?: boolean; title?: string }) => (
    <select aria-label={ariaLabel} title={title} disabled={disabled} value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
  const Section = ({ title, right, children, collapsible, open, onOpenChange }: { title: React.ReactNode; right?: React.ReactNode; children: React.ReactNode; collapsible?: boolean; open?: boolean; onOpenChange?: (open: boolean) => void }) => (
    <section aria-label={typeof title === "string" ? title : undefined}>
      <h3>{collapsible ? <button type="button" aria-expanded={open} onClick={() => onOpenChange?.(!open)}>{title}</button> : title}</h3>
      {right}
      {collapsible && !open ? null : children}
    </section>
  );
  const ListGroup = ({ title, children }: { title: React.ReactNode; children: React.ReactNode }) => (
    <li data-group>
      <h4>{title}</h4>
      <ul>{children}</ul>
    </li>
  );
  const List = ({ ariaLabel, children }: { ariaLabel?: string; children: React.ReactNode }) => <ul aria-label={ariaLabel}>{children}</ul>;
  const ListRow = ({ label, detail, selected, current, dimmed, actions, onRemove, removeLabel, title, onClick, onRename }: ListRowProps) => (
    <li data-row data-selected={selected || undefined} data-current={current || undefined} data-dimmed={dimmed || undefined}>
      <button type="button" title={title} onClick={onClick}>
        <span data-part="label">{label}</span>
        <span data-part="detail">{detail}</span>
      </button>
      {actions?.map((a) => (
        <button key={a.label} type="button" aria-label={a.label} aria-pressed={a.pressed} disabled={a.disabled} onClick={a.onClick}>
          {a.icon ?? a.label}
        </button>
      ))}
      {onRename && (
        <button type="button" aria-label={`Rename ${label}`} onClick={() => onRename("Warm look 2")}>
          ✎
        </button>
      )}
      {onRemove && (
        <button type="button" aria-label={removeLabel ?? "Remove"} onClick={onRemove}>
          ✕
        </button>
      )}
    </li>
  );
  const Text = ({ children, title, role }: { children: React.ReactNode; title?: string; role?: "status" | "alert" }) => (
    <span title={title} role={role}>
      {children}
    </span>
  );
  const Box = ({ children }: { children: React.ReactNode }) => <div>{children}</div>;
  const Dialog = ({ title, onClose, onSubmit, footer, children }: { title?: React.ReactNode; onClose: () => void; onSubmit?: () => void; footer?: React.ReactNode; children: React.ReactNode }) => (
    <div
      role="dialog"
      aria-label={typeof title === "string" ? title : undefined}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
        if (e.key === "Enter") onSubmit?.();
      }}
    >
      {children}
      {footer}
    </div>
  );

  const members = {
    version: 1,
    extensionId: "git-history",
    react: React,
    git: git.api,
    registerPanel: (c: PanelContribution) => void panels.push(c),
    registerStylesheet: (c: StylesheetContribution) => void stylesheets.push(c),
    registerSettings: (c: SettingsContribution) => void settingSections.push(c),
    registerGridFilter: (c: GridFilterContribution) => {
      const at = filters.findIndex((f) => f.id === c.id);
      if (at >= 0) filters[at] = c;
      else filters.push(c);
    },
    registerThumbnailBadge: (c: ThumbnailBadgeContribution) => void badges.push(c),
    registerKeybinding: (c: KeyActionContribution) => void keybindings.push(c),
    settings: {
      get: <T,>(key: string, fallback: T): T => (stored.has(key) ? (stored.get(key) as T) : fallback),
      set: (key: string, value: unknown) => {
        stored.set(key, value);
        listeners.forEach((cb) => cb(key, value));
      },
      onChange: (cb: (key: string, value: unknown) => void) => {
        listeners.add(cb);
        return () => void listeners.delete(cb);
      },
    },
    components: {
      Panel: ({ title, children }: { title: string; children: React.ReactNode }) => <div data-panel={title}>{children}</div>,
      ThumbnailBadge: ({ children, title, fixed }: { children: React.ReactNode; title?: string; fixed?: boolean }) => <span data-badge data-fixed={fixed || undefined} title={title}>{children}</span>,
      Dialog,
    },
    ui: {
      Button,
      TextInput,
      Select,
      Section,
      List,
      ListGroup,
      ListRow,
      Text,
      Callout: ({ children }: { children: React.ReactNode }) => <div role="status">{children}</div>,
      Badge: ({ children }: { children: React.ReactNode }) => <span data-badge-chip>{children}</span>,
      Field: ({ label, children }: { label?: React.ReactNode; children: React.ReactNode }) => (
        <label>
          <span>{label}</span>
          {children}
        </label>
      ),
      Row: Box,
      Stack: Box,
      notify: (notice: string | NoticeOptions) => {
        const options = typeof notice === "string" ? { message: notice } : notice;
        const record: Notice = { message: options.message, tone: options.tone ?? "info", progress: options.progress, closed: false, project: options.project };
        notices.push(record);
        return {
          update: (next: Partial<NoticeOptions>) => void Object.assign(record, next),
          close: () => void (record.closed = true),
        };
      },
      confirmDialog: (options: Rig["confirms"][number]) => {
        confirms.push(options);
        return Promise.resolve(answer);
      },
      openDialog: (component: React.ComponentType<DialogContentProps>) => {
        const id = nextDialog++;
        dialogs.setState((s) => ({ list: [...s.list, { id, component }] }));
        const close = () => dialogs.setState((s) => ({ list: s.list.filter((d) => d.id !== id) }));
        return close;
      },
    },
    stores: {
      create,
      useDevelopStore: develop,
      useCatalogStore: catalogStore,
      useProjectStore: project,
    },
    params: {
      get: (key: string) => (descriptors[key] ? ({ qualifiedKey: key, localKey: key.split(".").pop(), ...descriptors[key] } as ParamDescriptor) : undefined),
      format: (key: string, value: number, options?: { change?: boolean }) => `${key.split(".").pop()}:${options?.change ? "Δ" : ""}${value}`,
    },
    develop: { controls: { get: (key: string) => controlsFor[key] } },
    navigation: { useCurrent: () => module.current },
    catalog: { targetIds: () => rig.targets ?? [] },
    appSettings: { update: (patch: { personName?: string }) => void (patch.personName && personName.push(patch.personName)) },
    i18n: {
      t,
      useT: () => t,
      language: () => language,
      useLanguage: () => language,
      onChange: () => () => {},
    },
    variables: {
      subscribe: (name: string, cb: (snapshot: { value: unknown }) => void) => {
        const set = variableListeners.get(name) ?? new Set();
        variableListeners.set(name, set);
        set.add(cb);
        if (variables.has(name)) cb({ value: variables.get(name) });
        return () => void set.delete(cb);
      },
      update: (name: string, fn: (current: unknown) => unknown) => {
        const value = fn(variables.get(name) ?? null);
        variables.set(name, value);
        variableListeners.get(name)?.forEach((cb) => cb({ value }));
        return { ok: true, value };
      },
    },
  };

  function Dialogs() {
    const list = dialogs((s) => s.list);
    return (
      <>
        {list.map(({ id, component: Component }) => (
          <Component key={id} close={() => dialogs.setState((s) => ({ list: s.list.filter((d) => d.id !== id) }))} />
        ))}
      </>
    );
  }

  Object.assign(rig, {
    api: strict(members, "api") as unknown as SafelightAPI,
    git,
    panels,
    stylesheets,
    settings: settingSections,
    filters,
    badges,
    keybindings,
    notices,
    confirms,
    answerConfirm: (yes: boolean) => void (answer = yes),
    develop,
    project,
    catalog: catalogStore,
    variables,
    module,
    personName,
    Dialogs,
    asked,
  });
  return rig as Rig;
}

/** Wraps a plain object so reading a member it lacks throws, naming the member. */
function strict<T extends object>(target: T, path: string): T {
  return new Proxy(target, {
    get(obj, key, receiver) {
      if (typeof key === "symbol" || key === "then" || key === "toJSON") return Reflect.get(obj, key, receiver);
      if (!(key in obj)) throw new Error(`The fake API has no ${path}.${key}. Add it to test/support/fake-api.tsx.`);
      const value: unknown = Reflect.get(obj, key, receiver);
      const isPlainObject = typeof value === "object" && value !== null && Object.getPrototypeOf(value) === Object.prototype;
      return isPlainObject && key !== "react" && key !== "git" ? strict(value, `${path}.${key}`) : value;
    },
  });
}
