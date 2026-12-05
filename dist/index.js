//#region src/commits.ts
var e = (e) => e.auto !== void 0, t = (e) => e.split("\n", 1)[0].trim(), n = (e) => e.slice(0, 7), r = (e) => t(e.message) || n(e.oid), i = 60, a = 3600, o = 24 * a;
function s(e, t = Date.now() / 1e3) {
	let n = t - e;
	return n < i ? "just now" : n < a ? `${Math.floor(n / i)} min ago` : n < o ? `${Math.floor(n / a)} h ago` : n < 2 * o ? "Yesterday" : n < 7 * o ? `${Math.floor(n / o)} days ago` : (/* @__PURE__ */ new Date(e * 1e3)).toLocaleDateString("en-CA");
}
var c = (e) => (/* @__PURE__ */ new Date(e * 1e3)).toLocaleString("en-CA"), l = (e) => typeof e == "object" && !!e && !Array.isArray(e);
function u(e) {
	let t = e?.layout?.lock;
	if (!l(t) || t.mode !== "record" && t.mode !== "lock" || !l(t.extensions)) return null;
	let n = [];
	for (let [e, r] of Object.entries(t.extensions)) l(r) && typeof r.version == "string" && n.push({
		id: e,
		name: typeof r.name == "string" ? r.name : e,
		version: r.version
	});
	return n.sort((e, t) => e.name.localeCompare(t.name)), {
		app: l(t.recorded) && typeof t.recorded.app == "string" ? t.recorded.app : null,
		mode: t.mode,
		extensions: n
	};
}
function d(e, t) {
	if (!e) return null;
	let n = new Map(t?.extensions.map((e) => [e.id, e.version])), r = e.extensions.filter((e) => n.get(e.id) !== e.version), i = f(e), a = [...e.app && e.app !== t?.app ? [`Safelight ${e.app}`] : [], ...(t ? r : []).map((e) => `${e.name} ${e.version}`)], o = h(e.extensions.length, "extension");
	return {
		text: t ? a.length === 0 ? `${o}, the same versions as the latest commit` : `${o}; these differ from the latest commit: ${a.join(", ")}` : o,
		full: i.join("\n")
	};
}
function f(e) {
	return e ? [...e.app ? [`Safelight ${e.app}`] : [], ...e.extensions.map((e) => `${e.name} ${e.version}`)] : [];
}
function p(e, t) {
	let n = new Set(e), r = new Set(t), i = e.findIndex((e) => r.has(e)), a = t.findIndex((e) => n.has(e));
	return i < 0 || a < 0 ? null : {
		ahead: i,
		behind: a
	};
}
async function m(e, t = 200, n = 51200) {
	for (let r = t;; r *= 2) {
		let [t, i] = [await e("local", r), await e("remote", r)], a = p(t, i);
		if (a) return a;
		if (t.length < r && i.length < r || r >= n) return {
			ahead: t.length,
			behind: i.length
		};
	}
}
var h = (e, t, n = `${t}s`) => `${e} ${e === 1 ? t : n}`, g = {
	unavailable: "Project history works in the desktop app only.",
	"no-project": "Open a project first.",
	"not-initialized": "This project has no history yet. Start one first.",
	"not-open": "The history isn't open yet. Try again in a moment.",
	"read-only-folder": "This folder is read-only, so its history can be looked at but not changed.",
	"read-only-open": "This project was opened read-only, so its history can be looked at but not changed.",
	"main-window-only": "Only the main window can change the history. Switch to the main window and try again.",
	"author-needed": "Give your name first, in Preferences ▸ Previews ▸ Your name.",
	"not-found": "That commit, branch or tag is no longer in the history.",
	"name-taken": "That name is already in use.",
	"bad-name": "That name can't be used. Use letters, numbers and dashes, with no spaces.",
	"bad-path": "That name can't be used in a folder name.",
	moved: "The history changed while this was running. Try again.",
	"too-new": "This history was made by a newer Safelight. Update Safelight to change it.",
	"too-large": "That is too large for the history to hold.",
	damaged: "The history looks damaged and couldn't be read.",
	"auth-required": "The remote wanted a user name and password, and none was given.",
	"remote-refused": "You didn't allow Git History to use that remote. Try again and choose Allow when asked.",
	"remote-rejected": "The remote refused the change. Pull first to bring in what it has, then try again.",
	"remote-unsupported": "Only https addresses work for remotes so far.",
	network: "Couldn't reach the remote. Check the connection and the address.",
	cancelled: "Cancelled.",
	"not-yet": "That isn't available yet."
}, _ = (e) => e instanceof Error && typeof e.code == "string";
function v(e) {
	return _(e) && e.code in g ? g[e.code] : e instanceof Error && e.message ? e.message : "Something went wrong with the history.";
}
var y = (e) => _(e) && e.code === "cancelled", ee = (e) => _(e) && e.code === "author-needed";
function b(e) {
	return g[e];
}
var te = (e) => _(e) && [
	"no-project",
	"not-open",
	"not-initialized",
	"unavailable"
].includes(e.code);
//#endregion
//#region src/names.ts
function x(e) {
	return e.trim().replace(/[\s_]+/g, "-").replace(/[\u0000-\u001f\u007f~^:?*[\]\<>|"'`!@#$%&(){};,=+]/g, "").replace(/\.{2,}/g, ".").replace(/\/{2,}/g, "/").replace(/-{2,}/g, "-").replace(/^[-./]+|[-./]+$/g, "").replace(/\.lock$/i, "");
}
function ne(e, t) {
	let n = x(e);
	return n ? t.some((e) => e.toLowerCase() === n.toLowerCase()) ? `There is already one named “${n}”.` : null : "Use some letters or numbers.";
}
//#endregion
//#region src/rt.ts
var S, C;
function re(e) {
	C = e, S = e.react;
}
//#endregion
//#region src/prompts.tsx
function w(e) {
	return new Promise((t) => {
		let n = !1, r = (e) => {
			n || (n = !0, t(e));
		};
		function i({ close: t }) {
			let { Dialog: n } = C.components, { Button: i, Field: a, TextInput: o } = C.ui, [s, c] = S.useState(() => e.fields.map((e) => e.initial ?? "")), [l, u] = S.useState(null), d = e.fields.every((e, t) => !e.required || s[t].trim() !== ""), f = () => {
				r(null), t();
			}, p = () => {
				if (!d) return;
				let n = s.map((e) => e.trim()), i = e.validate?.(n) ?? null;
				u(i), !i && (r(n), t());
			};
			return /* @__PURE__ */ S.createElement(n, {
				title: e.title,
				onClose: f,
				onSubmit: p,
				footer: /* @__PURE__ */ S.createElement(S.Fragment, null, /* @__PURE__ */ S.createElement(i, {
					variant: "secondary",
					onClick: f
				}, "Cancel"), /* @__PURE__ */ S.createElement(i, {
					variant: "primary",
					disabled: !d,
					onClick: p
				}, e.confirm))
			}, /* @__PURE__ */ S.createElement(C.ui.Stack, { gap: 8 }, e.fields.map((e, t) => /* @__PURE__ */ S.createElement(a, {
				key: e.label,
				label: e.label,
				title: e.title
			}, /* @__PURE__ */ S.createElement(o, {
				autoFocus: t === 0,
				"aria-label": e.label,
				placeholder: e.placeholder,
				value: s[t],
				onChange: (e) => {
					u(null), c(s.map((n, r) => r === t ? e : n));
				}
			}))), l && /* @__PURE__ */ S.createElement(C.ui.Text, {
				tone: "danger",
				size: "sm",
				role: "alert"
			}, l)));
		}
		C.ui.openDialog(i);
	});
}
var ie = () => w({
	title: "Name your commits",
	confirm: "Save",
	fields: [{
		label: "Your name",
		placeholder: "Who the commits are made as",
		title: "Shown beside each commit. You can change it later in Preferences ▸ Previews ▸ Your name",
		required: !0
	}]
}).then((e) => e?.[0] ?? null), ae = "compare.reference", oe = {
	selected: null,
	since: null,
	changed: /* @__PURE__ */ new Set(),
	conflicts: [],
	choices: {},
	busy: 0,
	canCompare: !1,
	reference: null,
	open: {}
}, T = null;
function E() {
	if (!T) throw Error("[git-history] store used before activate()");
	return T;
}
function se() {
	return T = C.stores.create()(() => ({ ...oe })), T;
}
var D = (e) => `${e.photoId}\0${e.setting}`;
//#endregion
//#region src/actions.ts
function O() {
	if (!C.git) throw Error("Git History can't reach the project's history. Check that the extension may use it.");
	return C.git;
}
var k = (e, t = "info") => void C.ui.notify({
	message: e,
	tone: t,
	project: !0
});
function A(e) {
	y(e) || k(v(e), "error");
}
async function j(e) {
	let t = E();
	t.setState((e) => ({ busy: e.busy + 1 }));
	try {
		try {
			return await e(O());
		} catch (t) {
			if (!ee(t)) throw t;
			let n = await ie();
			return n ? (C.appSettings.update({ personName: n }), await e(O())) : void 0;
		}
	} catch (e) {
		A(e);
		return;
	} finally {
		t.setState((e) => ({ busy: e.busy - 1 }));
	}
}
var M = async (e) => await j(async (t) => (await e(t), !0)) === !0, N = (e, t, n, r = !1) => C.ui.confirmDialog({
	title: e,
	message: t,
	confirmLabel: n,
	variant: r ? "danger" : "default"
}), ce = (e) => C.stores.useCatalogStore.getState().photos.find((t) => t.id === e)?.filename ?? e;
async function le() {
	await j((e) => e.init()) && k("History started: every photo's settings are saved in its first commit.", "success");
}
async function ue(e) {
	let t = e.trim(), n = await j((e) => e.commit(t || void 0));
	return n === void 0 ? "failed" : n === null ? (k("Nothing has changed since the last commit."), "unchanged") : (k(`Committed “${r(n)}”.`, "success"), "committed");
}
async function de() {
	let e = await j((e) => e.status());
	if (!e) return;
	if (e.readOnly) return k(v(Object.assign(/* @__PURE__ */ Error(), { code: e.readOnly })), "warning");
	if (!e.initialized) return k("This project has no history yet. Open the Git History panel to start one.", "warning");
	let t = await w({
		title: "Commit to history",
		confirm: "Commit",
		fields: [{
			label: "Message",
			placeholder: "What this version is, such as “Warmer, softer skin”"
		}]
	});
	t && await ue(t[0]);
}
function P(e) {
	if (e.restored.length === 0 && !e.leftOut.length && !e.notInCatalogue.length && !e.notInCommit.length) return "Nothing changed here.";
	let t = [`${h(e.restored.length, "photo")} restored`];
	return e.leftOut.length && t.push(`${h(e.leftOut.length, "extension data file")} left as they are`), e.notInCatalogue.length && t.push(`${h(e.notInCatalogue.length, "photo")} in the commit aren't in this project and were left`), e.notInCommit.length && t.push(`${h(e.notInCommit.length, "photo")} weren't in the commit and were left as they are`), t.join("; ") + ".";
}
async function fe(e, t) {
	let n = t === "selected" ? C.catalog.targetIds() : void 0;
	if (n && n.length === 0) return k("Select photos in the grid, or open one in Develop, first.", "warning");
	let i = await j(async (t) => ({
		status: await t.status(),
		workspace: await t.readWorkspace(e.oid)
	}));
	if (!i) return;
	let a = r(e), o = i.status.changedPhotos > 0 ? ` Your ${h(i.status.changedPhotos, "changed photo")} ${i.status.changedPhotos === 1 ? "is" : "are"} saved to the history first, so nothing is lost.` : "", s = t === "all" && u(i.workspace) ? " Extensions use the versions this commit was made with, if your workspace keeps them." : "";
	if (!await N("Check out this commit?", (n ? `${h(n.length, "selected photo")} ${n.length === 1 ? "goes" : "go"} back to how “${a}” ${n.length === 1 ? "had it" : "had them"}.` : `Every photo goes back to how “${a}” had it.`) + o + s, "Check out")) return;
	let c = await j((t) => t.checkout({
		ref: e.oid,
		photoIds: n
	}));
	c && k(P(c), "success");
}
async function pe(e) {
	let t = await j(async (e) => (await e.branches.list()).map((e) => e.name));
	if (!t) return;
	let n = await w({
		title: "Branch from here",
		confirm: "Create and switch",
		fields: [{
			label: "Branch name",
			placeholder: "Warm look",
			required: !0,
			title: "Spaces become dashes"
		}],
		validate: ([e]) => ne(e, t)
	});
	if (!n) return;
	let r = [x(n[0])], i = !1, a = await j(async (t) => (await t.branches.create(r[0], e.oid), i = !0, t.branches.switch(r[0])));
	!a && i ? await j((e) => e.branches.remove(r[0])) : a && k(`On “${r[0]}” now. ${P(a)}`, "success");
}
async function me(e, t) {
	let n = x(t);
	n && n !== e && await M((t) => t.branches.rename(e, n)) && k(`Renamed “${e}” to “${n}”.`, "success");
}
async function he(e) {
	let t = await j((e) => e.status());
	if (!t) return;
	if (t.changedPhotos > 0) {
		let n = t.branch ? `“${t.branch}”` : "the branch you are on";
		if (!await N("Switch branch?", `Photos change to how “${e}” has them. Your ${h(t.changedPhotos, "changed photo")} ${t.changedPhotos === 1 ? "is" : "are"} saved to ${n} first, so nothing is lost.`, "Switch")) return;
	}
	let n = await j((t) => t.branches.switch(e));
	if (!n) return;
	let r = n.savedFirst ? " Your changes were saved to the branch you left first." : "";
	k(`On “${e}” now. ${P(n)}${r}`, "success");
}
async function ge(e) {
	await N("Throw this branch away?", `“${e}” and the looks only it has are removed from the history. Commits another branch or tag holds stay.`, "Throw away", !0) && await M((t) => t.branches.remove(e)) && k(`Removed “${e}”.`, "success");
}
function _e(e, t) {
	if (E().setState({
		conflicts: e.conflicts,
		choices: {}
	}), e.kind === "up-to-date") return k("Already up to date: there was nothing to bring in.");
	if (e.conflicts.length > 0) return k(`Merged into “${t}”. ${h(e.conflicts.length, "setting")} changed on both sides: the newer change was kept. Review them in the panel.`, "warning");
	k(`Merged into “${t}”. ${P(e)}`, "success");
}
async function ve(e, t) {
	if (!await N("Merge this branch?", `“${e}” is brought into “${t}”, setting by setting. Where both changed the same setting, the newer change is kept and listed for you to review.`, "Merge")) return;
	let n = await j((t) => t.merge(e));
	n && _e(n, t);
}
async function ye() {
	let { conflicts: e, choices: t } = E().getState(), n = e.filter((e) => (t[D(e)] ?? e.picked) !== e.picked).map((e) => ({
		photoId: e.photoId,
		setting: e.setting,
		take: t[D(e)]
	}));
	if (n.length === 0) return F();
	let r = await j((e) => e.resolve(n));
	r && (k(`Your choices are committed. ${P(r)}`, "success"), F());
}
var F = () => E().setState({
	conflicts: [],
	choices: {}
});
function be(e, t, n) {
	E().setState((r) => ({ choices: {
		...r.choices,
		[D({
			photoId: e,
			setting: t
		})]: n
	} }));
}
async function xe(e) {
	let t = await j(async (e) => (await e.tags.list()).map((e) => e.name));
	if (!t) return;
	let n = await w({
		title: "Tag this commit",
		confirm: "Tag",
		fields: [{
			label: "Tag name",
			placeholder: "Sent to client",
			required: !0,
			title: "Spaces become dashes. What you type is kept as the tag's label"
		}, {
			label: "Note",
			placeholder: "Optional",
			title: "What this version was for"
		}],
		validate: ([e]) => ne(e, t)
	});
	if (!n) return;
	let [r, i] = n, a = x(r), o = i || (a === r ? void 0 : r);
	await M((t) => t.tags.create(a, {
		ref: e.oid,
		message: o
	})) && k(`Tagged “${r}”.`, "success");
}
async function Se(e) {
	await N("Remove this tag?", `“${e}” is removed. The commit it marked stays in the history.`, "Remove", !0) && await M((t) => t.tags.remove(e)) && k(`Removed the tag “${e}”.`, "success");
}
async function Ce(e, t) {
	let n = await M((n) => n.remotes.add(e.trim(), t.trim()));
	return n && k(`Added the remote “${e.trim()}”.`, "success"), n;
}
async function we(e) {
	await N("Remove this remote?", `“${e}” is forgotten here. Nothing on the remote itself changes.`, "Remove", !0) && await M((t) => t.remotes.remove(e)) && k(`Removed the remote “${e}”.`, "success");
}
async function I(e, t) {
	let n = C.ui.notify({
		message: e,
		progress: 0,
		project: !0
	});
	try {
		return await j(async (r) => ({ value: await t(r, { onProgress: ({ phase: t, loaded: r, total: i }) => n.update({
			message: `${e} (${t})`,
			progress: i ? Math.min(1, r / i) : null
		}) }) }));
	} finally {
		n.close();
	}
}
async function Te(e) {
	await I(`Fetching from “${e}”`, (t, n) => t.remotes.fetch(e, n)) && k(`Fetched from “${e}”.`, "success");
}
async function Ee(e, t) {
	await I(`Pushing to “${e}”`, (n, r) => n.remotes.push(e, {
		...r,
		branch: t ?? void 0
	})) && k(`Pushed to “${e}”.`, "success");
}
async function De(e, t) {
	if (!await N("Pull from this remote?", `What “${e}” has is fetched and merged into “${t ?? "this branch"}”, setting by setting. Where both changed the same setting, the newer change is kept and listed for you to review.`, "Pull")) return;
	let n = await I(`Pulling from “${e}”`, (t, n) => t.remotes.pull(e, n));
	n && _e(n.value, t ?? "this branch");
}
async function Oe(e) {
	let t = E();
	if (t.getState().since?.oid === e.oid) return L();
	let n = await j((t) => t.changedSince(e.oid));
	n && (t.setState({
		since: {
			oid: e.oid,
			title: r(e)
		},
		changed: new Set(n)
	}), n.length === 0 && k(`No photo differs from “${r(e)}”.`));
}
var L = () => E().setState({
	since: null,
	changed: /* @__PURE__ */ new Set()
});
async function ke() {
	let e = E(), t = e.getState().since;
	if (t) try {
		let n = await O().changedSince(t.oid);
		e.getState().since?.oid === t.oid && e.setState({ changed: new Set(n) });
	} catch {
		L();
	}
}
var R = null, z = (e, t, n) => !!e && e.source === "git-history" && e.photoId === t && (n === void 0 || e.id === n);
function Ae(e, t) {
	return e && t && z(e, t) ? e.id : null;
}
async function je(e) {
	let t = C.stores.useDevelopStore.getState().photoId;
	if (!t) return k("Open a photo in Develop to compare it with a commit.", "warning");
	if (!E().getState().canCompare) return k("Install Image Comparison to compare a photo with a commit.", "warning");
	if (z(E().getState().reference, t, e.oid)) return B();
	let i = await j((n) => n.readPhoto(e.oid, t));
	if (i === void 0 || C.stores.useDevelopStore.getState().photoId !== t) return;
	if (!i?.edit) return k("That commit holds no edit of this photo to compare with.", "info");
	let { params: a, paramBag: o } = i.edit, s = `${r(e)} (${n(e.oid)})`;
	C.variables.update("compare.reference", () => ({
		photoId: t,
		source: "git-history",
		id: e.oid,
		label: s,
		params: a,
		paramBag: o
	})).ok ? R = {
		photoId: t,
		oid: e.oid
	} : k("Image Comparison couldn't take that version. Try again.", "warning");
}
function B() {
	let e = R;
	e && (R = null, C.variables.update(ae, (t) => z(t, e.photoId, e.oid) ? null : t));
}
//#endregion
//#region src/data.ts
function Me() {
	let [e, t] = S.useState(0);
	return S.useEffect(() => C.git?.onChange(() => t((e) => e + 1)), []), e;
}
var V = "";
function H(e, t) {
	let [n, r] = S.useState();
	return S.useEffect(() => {
		let t = !0, n = C.git;
		if (n) return e(n).then((e) => {
			t && (V = "", r(e));
		}, (e) => {
			if (!t) return;
			r(void 0);
			let n = e instanceof Error ? e.message : String(e);
			n !== V && !te(e) && A(e), V = n;
		}), () => {
			t = !1;
		};
	}, t), n;
}
var Ne = (e, t) => H((e) => e.log({ limit: t }), [e, t]), Pe = (e, t) => H(async (n) => e && !t ? (await n.log({
	ref: e,
	limit: 1
}))[0] ?? null : null, [e, t]), U = /* @__PURE__ */ new Map(), Fe = () => U.clear();
function Ie(e) {
	let [, t] = S.useState(0);
	return S.useEffect(() => {
		let n = !0, r = C.git;
		if (r && e) return (async () => {
			for (let i of e.slice(0, 40)) {
				if (!n) return;
				if (U.has(i.oid)) continue;
				let e = i.parents[0];
				try {
					U.set(i.oid, e ? (await r.diff({
						from: e,
						to: i.oid
					})).length : null);
				} catch {
					return;
				}
				n && t((e) => e + 1);
			}
		})(), () => {
			n = !1;
		};
	}, [e]), U;
}
var W = (e) => H(async (t) => e ? t.readWorkspace(e) : null, [e]), Le = (e, t, n) => H(async (n) => e && t ? (await n.diff({
	from: e,
	photoIds: [t]
}))[0] ?? null : null, [
	e,
	t,
	n
]), Re = (e, t, n) => H(async (n) => {
	let r = /* @__PURE__ */ new Map();
	if (!e || !t) return r;
	for (let i of e) try {
		r.set(i, await m(async (e, r) => (await n.log({
			ref: e === "local" ? t : `refs/remotes/${i}/${t}`,
			limit: r
		})).map((e) => e.oid)));
	} catch {
		r.set(i, null);
	}
	return r;
}, [
	e?.join("\n"),
	t,
	n
]), ze = /* @__PURE__ */ new Set([
	"hsl",
	"nr",
	"wb",
	"ev",
	"lut",
	"rgb",
	"ca"
]), Be = {
	rating: "Rating",
	flag: "Flag",
	colorLabel: "Colour label",
	keywords: "Keywords",
	rotation: "Rotation",
	stack: "Stack",
	copyName: "Copy name",
	inputProfile: "Input profile",
	edit: "Edit"
};
function G(e) {
	let t = e.replace(/([a-z\d])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2").split(/[\s_-]+/).filter(Boolean).map((e) => ze.has(e.toLowerCase()) ? e.toUpperCase() : e.toLowerCase()).map((e) => e.replace(/^colo(?=r)/, "colou")).join(" ");
	return t.charAt(0).toUpperCase() + t.slice(1);
}
function K(e, t) {
	return e.startsWith("paramBag.") ? t.describe(e.slice(9)) : void 0;
}
var Ve = (e, t) => e.startsWith("params.") ? t.control(e.slice(7)) : void 0;
function He(e, t, n = !1) {
	let r = e.decimals ?? (Number.isInteger(e.step ?? 1) ? 0 : 2), i = String(Number(t.toFixed(r))), a = (n || (e.min ?? 0) < 0) && t > 0 ? `+${i}` : i;
	return e.unit === "K" || e.unit === "°" ? `${a}${e.unit}` : a;
}
function Ue(e, t) {
	if (e in Be) return Be[e];
	let n = K(e, t);
	if (e.startsWith("paramBag.")) {
		let t = e.slice(9);
		if (!n) return G(t.slice(t.lastIndexOf(".") + 1));
		let r = n.label ?? G(n.localKey);
		return r.startsWith(n.stageName) ? r : `${n.stageName} › ${r}`;
	}
	return e.startsWith("params.") ? Ve(e, t)?.label ?? G(e.slice(7)) : G(e);
}
function q(e, t) {
	if (e == null) return "—";
	if (typeof e == "number") return t ? t(e) : String(Math.round(e * 100) / 100);
	if (typeof e == "boolean") return e ? "On" : "Off";
	if (typeof e == "string") return e.length <= 24 ? e || "—" : null;
	if (Array.isArray(e) && e.every((e) => typeof e == "string")) {
		let t = e.join(", ");
		return t.length <= 40 ? t || "—" : `${e.length} keywords`;
	}
	return null;
}
function We(e, t) {
	return e.setting.startsWith("paramBag.") ? [e.before ?? t?.default, e.after ?? t?.default] : [e.before, e.after];
}
function Ge(e, t) {
	return !e.setting.startsWith("paramBag.") || !K(e.setting, t)?.computed;
}
function Ke(e, t) {
	let n = K(e, t);
	if (n) return (e, r) => t.format(n.qualifiedKey, e, r);
	let r = Ve(e, t);
	return r?.kind === "number" ? (e) => He(r, e) : void 0;
}
function J(e, t) {
	let n = K(e.setting, t), r = Ke(e.setting, t), [i, a] = We(e, n);
	return [q(i, r), q(a, r)];
}
function qe(e, t) {
	let n = Ue(e.setting, t), [r, i] = J(e, t);
	return r === null || i === null ? `${n} edited` : `${n}: ${r} → ${i}`;
}
var Je = (e) => e === "edit" || e.startsWith("params.") || e.startsWith("paramBag.");
function Ye(e, t) {
	let n = e.find((e) => e.setting === "edit"), r = e.filter((e) => !Je(e.setting)).map((e) => qe(e, t));
	if (n && (n.before === null || n.before === void 0)) return ["No edit in that commit", ...r];
	if (n && (n.after === null || n.after === void 0)) return ["No edit on this photo now", ...r];
	let i = e.filter((e) => Je(e.setting) && Ge(e, t)).filter((e) => {
		let [n, r] = J(e, t);
		return n === null || r === null || n !== r;
	});
	return [...r, ...i.map((e) => qe(e, t))];
}
function Y(e) {
	return e.startsWith("file:") ? e.slice(5) : null;
}
function Xe(e) {
	let t = /^sections\/([^/]+)\//.exec(e);
	return t ? `${t[1]} project data` : e.startsWith("blobs/") ? "Extension data for a photo" : e;
}
function Ze(e, t, n) {
	let r = K(e, n), i = e.startsWith("paramBag.") ? r?.default : void 0;
	return q(t ?? i, Ke(e, n)) ?? "edited";
}
//#endregion
//#region src/lookup.ts
var Qe = () => ({
	describe: (e) => C.params.get(e),
	control: (e) => C.develop.controls.get(e),
	format: (e, t, n) => C.params.format(e, t, n)
}), $e = "hideAutomatic", et = {
	title: "Git History",
	fields: [{
		key: $e,
		label: "Hide automatic commits",
		hint: "Safelight commits by itself when you close a project and before it changes many photos at once. They show dimmer in the log; turn this on to leave them out.",
		type: "boolean",
		default: !1
	}]
};
function tt(e, t) {
	return S.useSyncExternalStore((t) => C.settings.onChange((n) => n === e && t()), () => C.settings.get(e, t));
}
//#endregion
//#region src/Panel.tsx
var nt = "Git History", rt = "git-history-list", it = "git-history-note", at = `
:where(.${rt}) { max-height: 16rem; overflow-y: auto; }
:where(.${it}) { margin-block: 0.25rem; }
:where(.git-history-form) { display: flex; flex-direction: column; gap: 0.25rem; margin-block-start: 0.25rem; }
`;
function ot() {
	let { Panel: e } = C.components;
	return /* @__PURE__ */ S.createElement(e, { title: nt }, /* @__PURE__ */ S.createElement(ct, null));
}
function X(e) {
	let t = E();
	return {
		collapsible: !0,
		open: t((t) => t.open[e] ?? !1),
		onOpenChange: (n) => t.setState((t) => ({ open: {
			...t.open,
			[e]: n
		} }))
	};
}
var st = (e) => e.message && x(e.message) === e.name ? e.message : e.name;
function Z({ children: e }) {
	return /* @__PURE__ */ S.createElement("div", { className: it }, /* @__PURE__ */ S.createElement(C.ui.Text, {
		tone: "muted",
		size: "sm"
	}, e));
}
function ct() {
	let e = C.git, t = e?.useStatus();
	return !e || !t ? /* @__PURE__ */ S.createElement(Z, null, "Git History needs permission to use the project's history.") : t.available ? t.initialized ? /* @__PURE__ */ S.createElement(dt, { status: t }) : /* @__PURE__ */ S.createElement(lt, { status: t }) : /* @__PURE__ */ S.createElement(Z, null, "Project history works in the desktop app, with a project open.");
}
function lt({ status: e }) {
	let { Button: t } = C.ui, n = E()((e) => e.busy > 0), r = e.readOnly !== !1;
	return /* @__PURE__ */ S.createElement(S.Fragment, null, /* @__PURE__ */ S.createElement(Z, null, "No history yet."), r && /* @__PURE__ */ S.createElement(ut, { status: e }), /* @__PURE__ */ S.createElement(t, {
		variant: "primary",
		full: !0,
		disabled: n || r,
		title: e.readOnly ? b(e.readOnly) : "Save every photo's settings as the first commit, made as the name in Preferences ▸ Previews ▸ Your name. Then you can try a look on a branch, compare, and keep it or throw it away",
		onClick: () => void le()
	}, "Start history"));
}
function ut({ status: e }) {
	return e.readOnly ? /* @__PURE__ */ S.createElement(C.ui.Callout, { tone: "warning" }, {
		"read-only-folder": "This folder is read-only, so its history can be looked at but not changed.",
		"read-only-open": "This project was opened read-only, so its history can be looked at but not changed.",
		"main-window-only": "This is a pop-out window. Only the main window can change the history."
	}[e.readOnly]) : null;
}
function dt({ status: e }) {
	let t = Me(), n = E(), i = n((e) => e.selected), a = n((e) => e.since), o = n((e) => e.conflicts), [s, c] = S.useState(200), l = Ne(t, s), u = l?.find((e) => e.oid === i) ?? null, d = Pe(i, u !== null), f = u ?? d ?? null, p = e.readOnly === !1, m = e.readOnly ? b(e.readOnly) : void 0, h = f ? {
		oid: f.oid,
		title: r(f)
	} : a ? {
		oid: a.oid,
		title: a.title
	} : null;
	return /* @__PURE__ */ S.createElement(S.Fragment, null, !p && /* @__PURE__ */ S.createElement(ut, { status: e }), /* @__PURE__ */ S.createElement(ft, {
		status: e,
		writable: p
	}), /* @__PURE__ */ S.createElement(pt, {
		status: e,
		revision: t,
		writable: p
	}), a && /* @__PURE__ */ S.createElement(mt, null), o.length > 0 && /* @__PURE__ */ S.createElement(ht, null), /* @__PURE__ */ S.createElement(gt, {
		commits: l,
		status: e,
		more: l !== void 0 && l.length >= s ? () => c(s + 200) : void 0
	}), f && /* @__PURE__ */ S.createElement(_t, {
		commit: f,
		head: e.head,
		writable: p,
		why: m
	}), h && /* @__PURE__ */ S.createElement(vt, {
		against: h,
		status: e
	}), /* @__PURE__ */ S.createElement(yt, {
		status: e,
		revision: t,
		writable: p
	}), /* @__PURE__ */ S.createElement(bt, {
		revision: t,
		writable: p
	}), /* @__PURE__ */ S.createElement(xt, {
		status: e,
		revision: t,
		writable: p,
		why: m
	}));
}
function ft({ status: e, writable: t }) {
	let { Button: n, Row: r, Text: i, TextInput: a } = C.ui, [o, s] = S.useState(""), c = E()((e) => e.busy > 0), l = async () => {
		await ue(o) !== "failed" && s("");
	}, u = e.changedPhotos > 0 || e.changedOther.length > 0 ? [e.changedPhotos > 0 ? `${h(e.changedPhotos, "photo")} changed` : "", e.changedOther.length ? "other data changed" : ""].filter(Boolean).join(", ") : "Nothing changed since the last commit";
	return /* @__PURE__ */ S.createElement(S.Fragment, null, /* @__PURE__ */ S.createElement(r, { gap: 4 }, /* @__PURE__ */ S.createElement(a, {
		"aria-label": "Commit message",
		placeholder: "Message",
		value: o,
		disabled: !t,
		onChange: s,
		onKeyDown: (e) => e.key === "Enter" && t && !c && void l()
	}), /* @__PURE__ */ S.createElement(n, {
		variant: "primary",
		size: "sm",
		disabled: !t || c,
		title: e.readOnly ? b(e.readOnly) : "Commit every photo's settings as they are now",
		onClick: () => void l()
	}, "Commit")), /* @__PURE__ */ S.createElement(i, {
		tone: "muted",
		size: "xs"
	}, u));
}
function pt({ status: e, revision: t, writable: n }) {
	let { Select: r, Row: i } = C.ui, a = H((e) => e.branches.list(), [t]), o = E()((e) => e.busy > 0);
	return !a || a.length === 0 ? null : /* @__PURE__ */ S.createElement(i, { gap: 4 }, /* @__PURE__ */ S.createElement(r, {
		ariaLabel: "Branch",
		title: e.readOnly ? b(e.readOnly) : "The branch you are on. Choosing another puts its photos' settings back, after saving yours",
		value: e.branch ?? "",
		disabled: !n || o,
		placeholder: "Detached",
		options: a.map((e) => ({
			value: e.name,
			label: e.name
		})),
		onChange: (t) => t !== e.branch && void he(t)
	}));
}
function mt() {
	let e = E()((e) => e.since), t = E()((e) => e.changed), { Button: n, Callout: r } = C.ui;
	return e ? /* @__PURE__ */ S.createElement(r, {
		tone: "info",
		role: "status"
	}, h(t.size, "photo"), " differ from “", e.title, "”.", " ", /* @__PURE__ */ S.createElement(n, {
		variant: "ghost",
		size: "sm",
		onClick: L
	}, "Show all photos")) : null;
}
function ht() {
	let e = E(), t = e((e) => e.conflicts), n = e((e) => e.choices), r = Qe(), { Button: i, List: a, ListGroup: o, ListRow: s, Section: c } = C.ui, l = (e) => Y(e.setting) ?? e.photoId, u = (e) => Y(e) === null && e !== "" && !e.includes("/") ? ce(e) : Xe(e), d = t.filter((e) => (n[D(e)] ?? e.picked) !== e.picked).length;
	return /* @__PURE__ */ S.createElement(c, {
		title: "Merge conflicts",
		titleTip: "Both sides changed these. The newer change was kept; choose another if you'd rather",
		right: /* @__PURE__ */ S.createElement(i, {
			variant: "ghost",
			size: "sm",
			onClick: F
		}, "Done")
	}, /* @__PURE__ */ S.createElement(a, { ariaLabel: "Merge conflicts" }, [...new Set(t.map(l))].map((e) => /* @__PURE__ */ S.createElement(o, {
		key: e,
		title: u(e)
	}, t.filter((t) => l(t) === e).map((e) => {
		let t = n[D(e)] ?? e.picked, i = Y(e.setting), a = i === null ? Ze(e.setting, e.ours, r) : "my copy", o = i === null ? Ze(e.setting, e.theirs, r) : "their copy";
		return /* @__PURE__ */ S.createElement(s, {
			key: D(e),
			label: i === null ? Ue(e.setting, r) : "Whole file",
			detail: i === null ? t === "ours" ? a : o : t === "ours" ? "mine" : "theirs",
			title: i === null ? `${ce(e.photoId)}
Mine: ${a}
Theirs: ${o}` : `The whole file ${i}: keep mine or take theirs`,
			actions: [{
				label: "Mine",
				title: `Keep ${a}`,
				pressed: t === "ours",
				onClick: () => be(e.photoId, e.setting, "ours")
			}, {
				label: "Theirs",
				title: `Take ${o}`,
				pressed: t === "theirs",
				onClick: () => be(e.photoId, e.setting, "theirs")
			}]
		});
	})))), d > 0 && /* @__PURE__ */ S.createElement(i, {
		variant: "primary",
		size: "sm",
		full: !0,
		onClick: () => void ye()
	}, `Apply ${h(d, "choice")}`));
}
function gt({ commits: t, status: i, more: a }) {
	let { Button: o, List: l, ListRow: u } = C.ui, d = E(), f = d((e) => e.selected), p = d((e) => e.since), m = d((e) => e.reference), g = tt($e, !1), _ = Ie(t), v = C.navigation.useCurrent() === "develop", y = C.stores.useDevelopStore((e) => e.photoId), ee = Ae(m, y);
	if (!t) return /* @__PURE__ */ S.createElement(Z, null, "Reading the history…");
	let b = t.filter((t) => !(g && e(t)));
	return b.length === 0 ? /* @__PURE__ */ S.createElement(Z, null, "No commits to show.") : /* @__PURE__ */ S.createElement("div", { className: rt }, /* @__PURE__ */ S.createElement(l, { ariaLabel: "Commits" }, b.map((t) => {
		let a = _.get(t.oid), o = [s(t.author.timestamp)].filter(Boolean).join(" · "), l = [{
			label: "Photos changed since this commit",
			icon: "≠",
			pressed: p?.oid === t.oid,
			onClick: () => void Oe(t)
		}, ...v && y ? [{
			label: "Compare this photo with this commit",
			icon: "⇆",
			pressed: ee === t.oid,
			onClick: () => void je(t)
		}] : []];
		return /* @__PURE__ */ S.createElement(u, {
			key: t.oid,
			label: r(t),
			detail: o,
			selected: f === t.oid,
			current: i.head === t.oid,
			dimmed: e(t),
			title: `${t.message.trim() || r(t)}
${t.author.name}, ${c(t.author.timestamp)}${a == null ? "" : `
Changed ${h(a, "photo")}`}
${n(t.oid)}`,
			actions: l,
			onClick: () => d.setState({ selected: f === t.oid ? null : t.oid })
		});
	})), a && /* @__PURE__ */ S.createElement(o, {
		variant: "ghost",
		size: "sm",
		full: !0,
		title: "Read the next older commits",
		onClick: a
	}, "Show older commits"));
}
function _t({ commit: e, head: t, writable: r, why: i }) {
	let { Badge: a, Button: o, Row: s, Section: l, Stack: f, Text: p } = C.ui, m = W(e.oid), h = W(t), g = d(u(m ?? null), t === e.oid ? null : u(h ?? null)), _ = H((e) => e.tags.list(), [Me()])?.filter((t) => t.target === e.oid), v = E()((e) => e.busy > 0);
	return /* @__PURE__ */ S.createElement(l, {
		title: `Commit ${n(e.oid)}`,
		titleTip: e.oid
	}, /* @__PURE__ */ S.createElement(f, { gap: 4 }, /* @__PURE__ */ S.createElement(p, null, e.message.trim() || n(e.oid)), /* @__PURE__ */ S.createElement(p, {
		tone: "muted",
		size: "xs"
	}, `${e.author.name}, ${c(e.author.timestamp)}`), _ && _.length > 0 && /* @__PURE__ */ S.createElement(s, {
		gap: 4,
		wrap: !0
	}, _.map((e) => /* @__PURE__ */ S.createElement(a, { key: e.name }, st(e)))), g && /* @__PURE__ */ S.createElement(p, {
		tone: "muted",
		size: "xs",
		title: `The Safelight and extension versions this commit's workspace recorded:
${g.full}`
	}, `Made with ${g.text}`), /* @__PURE__ */ S.createElement(s, {
		gap: 4,
		wrap: !0
	}, /* @__PURE__ */ S.createElement(o, {
		size: "sm",
		disabled: !r || v,
		title: i ?? "Put every photo back as this commit had it. Your changes are saved first",
		onClick: () => void fe(e, "all")
	}, "Check out all"), /* @__PURE__ */ S.createElement(o, {
		size: "sm",
		disabled: !r || v,
		title: i ?? "Put only the selected photos (or the open one) back as this commit had them",
		onClick: () => void fe(e, "selected")
	}, "Check out selected")), /* @__PURE__ */ S.createElement(s, {
		gap: 4,
		wrap: !0
	}, /* @__PURE__ */ S.createElement(o, {
		size: "sm",
		disabled: !r || v,
		title: i ?? "Start a branch at this commit and switch to it",
		onClick: () => void pe(e)
	}, "Branch from here"), /* @__PURE__ */ S.createElement(o, {
		size: "sm",
		disabled: !r || v,
		title: i ?? "Mark this commit, such as “Sent to client”",
		onClick: () => void xe(e)
	}, "Tag"))));
}
function vt({ against: e, status: t }) {
	let { List: n, ListRow: r, Section: i, Text: a } = C.ui, o = C.navigation.useCurrent() === "develop", s = C.stores.useDevelopStore((e) => e.photoId), c = C.stores.useDevelopStore((e) => `${e.history.length}:${e.historyIndex}`), l = Le(o ? e.oid : null, s, `${t.head}${t.changedPhotos}${c}`);
	if (!o || !s || l === void 0) return null;
	let u = l ? Ye(l.changes, Qe()) : [];
	return /* @__PURE__ */ S.createElement(i, {
		title: "Changed in this photo",
		titleTip: `Since “${e.title}”`
	}, u.length === 0 ? /* @__PURE__ */ S.createElement(a, {
		tone: "muted",
		size: "sm"
	}, "Same as this commit.") : /* @__PURE__ */ S.createElement(n, { ariaLabel: "Settings changed since this commit" }, u.map((e) => /* @__PURE__ */ S.createElement(r, {
		key: e,
		label: e
	}))));
}
function yt({ status: e, revision: t, writable: r }) {
	let i = X("Branches"), { List: a, ListRow: o, Section: s } = C.ui, c = H((e) => e.branches.list(), [t]), l = E()((e) => e.busy > 0);
	return c ? /* @__PURE__ */ S.createElement(s, {
		title: "Branches",
		...i
	}, /* @__PURE__ */ S.createElement(a, { ariaLabel: "Branches" }, c.map((t) => /* @__PURE__ */ S.createElement(o, {
		key: t.name,
		label: t.name,
		detail: n(t.head),
		current: t.current,
		title: t.current ? "The branch you are on" : r ? "Double-click to rename" : "Only the branch you are on can be looked at here",
		onRename: r ? (e) => void me(t.name, e) : void 0,
		actions: t.current || !r ? [] : [{
			label: `Switch to ${t.name}`,
			icon: "→",
			disabled: l,
			onClick: () => void he(t.name)
		}, {
			label: `Merge ${t.name} into ${e.branch ?? "this branch"}`,
			icon: "⇉",
			onClick: () => void ve(t.name, e.branch ?? "this branch")
		}],
		onRemove: t.current || !r ? void 0 : () => void ge(t.name),
		removeLabel: `Throw away branch ${t.name}`
	})))) : null;
}
function bt({ revision: e, writable: t }) {
	let r = X("Tags"), { List: i, ListRow: a, Section: o, Text: s } = C.ui, c = H((e) => e.tags.list(), [e]), l = E();
	return c ? /* @__PURE__ */ S.createElement(o, {
		title: "Tags",
		...r
	}, c.length === 0 ? /* @__PURE__ */ S.createElement(s, {
		tone: "muted",
		size: "sm",
		title: "Tag a commit to mark a delivery"
	}, "No tags") : /* @__PURE__ */ S.createElement(i, { ariaLabel: "Tags" }, c.map((e) => /* @__PURE__ */ S.createElement(a, {
		key: e.name,
		label: st(e),
		detail: e.message && x(e.message) !== e.name ? e.message : n(e.target),
		title: `${e.name}${e.message ? `\n${e.message}` : ""}\n${n(e.target)}`,
		onClick: () => l.setState({ selected: e.target }),
		onRemove: t ? () => void Se(e.name) : void 0,
		removeLabel: `Remove tag ${e.name}`
	})))) : null;
}
function xt({ status: e, revision: t, writable: n, why: r }) {
	let i = X("Remotes"), { Button: a, List: o, ListRow: s, Section: c, Text: l, TextInput: u } = C.ui, d = H((e) => e.remotes.list(), [t]), f = Re(d?.map((e) => e.name), e.branch, t), [p, m] = S.useState(""), [g, _] = S.useState(""), v = E()((e) => e.busy > 0);
	if (!d) return null;
	let y = async () => {
		await Ce(p, g) && (m(""), _(""));
	};
	return /* @__PURE__ */ S.createElement(c, {
		title: "Remotes",
		...i
	}, d.length === 0 && /* @__PURE__ */ S.createElement(l, {
		tone: "muted",
		size: "sm",
		title: "A remote keeps a copy somewhere else, such as a private repository on a hosting site"
	}, "No remotes"), /* @__PURE__ */ S.createElement(o, { ariaLabel: "Remotes" }, d.map((t) => {
		let i = f?.get(t.name), a = t.usable ? i === void 0 ? "" : i === null ? "not fetched" : `↑${i.ahead} ↓${i.behind}` : "https only";
		return /* @__PURE__ */ S.createElement(s, {
			key: t.name,
			label: t.name,
			detail: a,
			dimmed: !t.usable,
			title: `${t.url}${i ? `\n${h(i.ahead, "commit")} to push, ${h(i.behind, "commit")} to pull` : ""}`,
			actions: t.usable ? [
				{
					label: `Fetch from ${t.name}`,
					icon: "↻",
					disabled: v,
					onClick: () => void Te(t.name)
				},
				{
					label: `Push to ${t.name}`,
					title: r,
					icon: "↑",
					disabled: v || !n,
					onClick: () => void Ee(t.name, e.branch)
				},
				{
					label: `Pull from ${t.name}`,
					title: r,
					icon: "↓",
					disabled: v || !n,
					onClick: () => void De(t.name, e.branch)
				}
			] : [],
			onRemove: n ? () => void we(t.name) : void 0,
			removeLabel: `Remove remote ${t.name}`
		});
	})), n && /* @__PURE__ */ S.createElement("div", { className: "git-history-form" }, /* @__PURE__ */ S.createElement(u, {
		"aria-label": "Remote name",
		placeholder: "Name, such as origin",
		value: p,
		onChange: m
	}), /* @__PURE__ */ S.createElement(u, {
		"aria-label": "Remote address",
		placeholder: "https://…",
		value: g,
		onChange: _
	}), /* @__PURE__ */ S.createElement(a, {
		size: "sm",
		disabled: v || !p.trim() || !g.trim(),
		onClick: () => void y()
	}, "Add remote")));
}
//#endregion
//#region src/index.tsx
var Q = "git-history", St = `${Q}.panel`, Ct = `${Q}.styles`, wt = `${Q}.since`, Tt = `${Q}.changed`, Et = 400, Dt = `${Q}.commit`, $ = null;
function Ot(e) {
	re(e);
	let t = se(), n = ({ since: t, changed: n }) => e.registerGridFilter({
		id: wt,
		test: (e) => !t || n.has(e.id),
		reads: [],
		onClear: L
	});
	n(t.getState());
	let r = t.subscribe((e, t) => {
		(e.since !== t.since || e.changed !== t.changed) && n(e);
	});
	function i({ photo: n }) {
		let { ThumbnailBadge: r } = e.components, i = t((e) => e.since && e.changed.has(n.id) ? e.since.title : null);
		return i === null ? null : /* @__PURE__ */ S.createElement(r, {
			fixed: !0,
			title: `Differs from “${i}”`
		}, "Δ");
	}
	e.registerThumbnailBadge({
		id: Tt,
		component: i
	});
	let a = e.variables.subscribe(ae, (e) => t.setState({
		canCompare: !0,
		reference: e.value
	})), o = e.stores.useDevelopStore.subscribe((e, t) => {
		e.photoId !== t.photoId && B();
	}), s, c = () => {
		t.getState().since && (clearTimeout(s), s = setTimeout(() => void ke(), 400));
	}, l = e.git?.onChange(c), u = e.stores.useProjectStore.subscribe((e, t) => {
		e.root !== t.root && (clearTimeout(s), L());
	}), d = e.stores.useCatalogStore.subscribe((e, t) => e.photos !== t.photos && c()), f = e.stores.useDevelopStore.subscribe((e, t) => e.params !== t.params && c());
	e.registerStylesheet({
		id: Ct,
		css: at
	}), e.registerSettings(et), e.registerPanel({
		id: St,
		title: nt,
		component: ot,
		defaultDock: {
			module: "library",
			direction: "right",
			order: 6,
			width: 260
		},
		modules: ["library", "develop"]
	}), e.registerKeybinding({
		id: Dt,
		label: "Commit to history",
		category: "General",
		defaultCombo: "Ctrl+Alt+S",
		handler: () => void de()
	}), $ = () => {
		B(), L(), Fe(), r(), a(), o(), l?.(), d(), u(), f(), clearTimeout(s);
	};
}
function kt() {
	$?.(), $ = null;
}
//#endregion
export { Tt as BADGE_ID, Dt as COMMIT_ACTION, Q as EXTENSION_ID, wt as FILTER_ID, St as PANEL_ID, Et as REFRESH_MS, Ct as STYLESHEET_ID, Ot as activate, kt as deactivate };

//# sourceMappingURL=index.js.map