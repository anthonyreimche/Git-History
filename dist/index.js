//#region locales/en.json
var e = {
	"{count} photos changed": {
		one: "{count} photo changed",
		other: "{count} photos changed"
	},
	"{count} photos changed, other data changed": {
		one: "{count} photo changed, other data changed",
		other: "{count} photos changed, other data changed"
	},
	"{count} photos differ from “{title}”.": {
		one: "{count} photo differ from “{title}”.",
		other: "{count} photos differ from “{title}”."
	},
	"Apply {count} choices": {
		one: "Apply {count} choice",
		other: "Apply {count} choices"
	},
	"Changed {count} photos": {
		one: "Changed {count} photo",
		other: "Changed {count} photos"
	},
	"{count} commits to push": {
		one: "{count} commit to push",
		other: "{count} commits to push"
	},
	"{count} commits to pull": {
		one: "{count} commit to pull",
		other: "{count} commits to pull"
	},
	"{count} extensions": {
		one: "{count} extension",
		other: "{count} extensions"
	},
	"{count} extensions, the same versions as the latest commit": {
		one: "{count} extension, the same versions as the latest commit",
		other: "{count} extensions, the same versions as the latest commit"
	},
	"{count} extensions; these differ from the latest commit: {list}": {
		one: "{count} extension; these differ from the latest commit: {list}",
		other: "{count} extensions; these differ from the latest commit: {list}"
	},
	"{count} keywords": {
		one: "{count} keyword",
		other: "{count} keywords"
	},
	"{count} photos restored.": {
		one: "{count} photo restored.",
		other: "{count} photos restored."
	},
	"{count} extension data files left as they are.": {
		one: "{count} extension data file left as they are.",
		other: "{count} extension data files left as they are."
	},
	"{count} photos in the commit aren't in this project and were left.": {
		one: "{count} photo in the commit aren't in this project and were left.",
		other: "{count} photos in the commit aren't in this project and were left."
	},
	"{count} photos weren't in the commit and were left as they are.": {
		one: "{count} photo weren't in the commit and were left as they are.",
		other: "{count} photos weren't in the commit and were left as they are."
	},
	"{count} selected photos go back to how “{title}” had them.": {
		one: "{count} selected photo goes back to how “{title}” had it.",
		other: "{count} selected photos go back to how “{title}” had them."
	},
	"Your {count} changed photos are saved to the history first, so nothing is lost.": {
		one: "Your {count} changed photo is saved to the history first, so nothing is lost.",
		other: "Your {count} changed photos are saved to the history first, so nothing is lost."
	},
	"Your {count} changed photos are saved to “{branch}” first, so nothing is lost.": {
		one: "Your {count} changed photo is saved to “{branch}” first, so nothing is lost.",
		other: "Your {count} changed photos are saved to “{branch}” first, so nothing is lost."
	},
	"Your {count} changed photos are saved to the branch you are on first, so nothing is lost.": {
		one: "Your {count} changed photo is saved to the branch you are on first, so nothing is lost.",
		other: "Your {count} changed photos are saved to the branch you are on first, so nothing is lost."
	},
	"Merged into “{into}”. {count} settings changed on both sides: the newer change was kept. Review them in the panel.": {
		one: "Merged into “{into}”. {count} setting changed on both sides: the newer change was kept. Review them in the panel.",
		other: "Merged into “{into}”. {count} settings changed on both sides: the newer change was kept. Review them in the panel."
	}
}, t = (e, t) => e.replace(/\{(\w+)\}/g, (e, n) => t?.[n] === void 0 ? e : String(t[n])), n = e, r = new Intl.PluralRules("en"), i = (e, i) => {
	let a = n[e], o = i?.count;
	return t(!a || typeof o != "number" ? e : r.select(o) === "one" ? a.one : a.other, i);
}, a = (e, t) => e.filter(Boolean).join(t.startsWith("zh") ? "" : " "), o = (e) => e.auto !== void 0, s = (e) => e.split("\n", 1)[0].trim(), c = (e) => e.slice(0, 7), l = (e) => s(e.message) || c(e.oid), u = 60, d = 3600, f = 24 * d;
function p(e, t = Date.now() / 1e3, n = i) {
	let r = t - e;
	return r < u ? n("just now") : r < d ? n("{count} min ago", { count: Math.floor(r / u) }) : r < f ? n("{count} h ago", { count: Math.floor(r / d) }) : r < 2 * f ? n("Yesterday") : r < 7 * f ? n("{count} days ago", { count: Math.floor(r / f) }) : (/* @__PURE__ */ new Date(e * 1e3)).toLocaleDateString("en-CA");
}
var m = (e, t = "en") => (/* @__PURE__ */ new Date(e * 1e3)).toLocaleString(t === "en" ? "en-CA" : t), h = (e) => typeof e == "object" && !!e && !Array.isArray(e);
function g(e) {
	let t = e?.layout?.lock;
	if (!h(t) || t.mode !== "record" && t.mode !== "lock" || !h(t.extensions)) return null;
	let n = [];
	for (let [e, r] of Object.entries(t.extensions)) h(r) && typeof r.version == "string" && n.push({
		id: e,
		name: typeof r.name == "string" ? r.name : e,
		version: r.version
	});
	return n.sort((e, t) => e.name.localeCompare(t.name)), {
		app: h(t.recorded) && typeof t.recorded.app == "string" ? t.recorded.app : null,
		mode: t.mode,
		extensions: n
	};
}
function _(e, t, n = i) {
	if (!e) return null;
	let r = new Map(t?.extensions.map((e) => [e.id, e.version])), a = e.extensions.filter((e) => r.get(e.id) !== e.version), o = v(e), s = [...e.app && e.app !== t?.app ? [`Safelight ${e.app}`] : [], ...(t ? a : []).map((e) => `${e.name} ${e.version}`)], c = e.extensions.length;
	return {
		text: t ? s.length === 0 ? n("{count} extensions, the same versions as the latest commit", { count: c }) : n("{count} extensions; these differ from the latest commit: {list}", {
			count: c,
			list: s.join(", ")
		}) : n("{count} extensions", { count: c }),
		full: o.join("\n")
	};
}
function v(e) {
	return e ? [...e.app ? [`Safelight ${e.app}`] : [], ...e.extensions.map((e) => `${e.name} ${e.version}`)] : [];
}
function y(e, t) {
	let n = new Set(e), r = new Set(t), i = e.findIndex((e) => r.has(e)), a = t.findIndex((e) => n.has(e));
	return i < 0 || a < 0 ? null : {
		ahead: i,
		behind: a
	};
}
async function b(e, t = 200, n = 51200) {
	for (let r = t;; r *= 2) {
		let [t, i] = [await e("local", r), await e("remote", r)], a = y(t, i);
		if (a) return a;
		if (t.length < r && i.length < r || r >= n) return {
			ahead: t.length,
			behind: i.length
		};
	}
}
//#endregion
//#region src/errors.ts
var x = {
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
}, S = (e) => e instanceof Error && typeof e.code == "string";
function ee(e, t = i) {
	return S(e) && e.code in x ? t(x[e.code]) : e instanceof Error && e.message ? e.message : t("Something went wrong with the history.");
}
var te = (e) => S(e) && e.code === "cancelled", ne = (e) => S(e) && e.code === "author-needed";
function C(e, t = i) {
	return t(x[e]);
}
var re = (e) => S(e) && [
	"no-project",
	"not-open",
	"not-initialized",
	"unavailable"
].includes(e.code);
//#endregion
//#region src/names.ts
function w(e) {
	return e.trim().replace(/[\s_]+/g, "-").replace(/[\u0000-\u001f\u007f~^:?*[\]\<>|"'`!@#$%&(){};,=+]/g, "").replace(/\.{2,}/g, ".").replace(/\/{2,}/g, "/").replace(/-{2,}/g, "-").replace(/^[-./]+|[-./]+$/g, "").replace(/\.lock$/i, "");
}
function ie(e, t, n = i) {
	let r = w(e);
	return r ? t.some((e) => e.toLowerCase() === r.toLowerCase()) ? n("There is already one named “{name}”.", { name: r }) : null : n("Use some letters or numbers.");
}
//#endregion
//#region src/rt.ts
var T, E;
function ae(e) {
	E = e, T = e.react;
}
//#endregion
//#region src/prompts.tsx
function D(e) {
	return new Promise((t) => {
		let n = !1, r = (e) => {
			n || (n = !0, t(e));
		};
		function i({ close: t }) {
			let { Dialog: n } = E.components, { Button: i, Field: a, TextInput: o } = E.ui, s = E.i18n.useT(), [c, l] = T.useState(() => e.fields.map((e) => e.initial ?? "")), [u, d] = T.useState(null), f = e.fields.every((e, t) => !e.required || c[t].trim() !== ""), p = () => {
				r(null), t();
			}, m = () => {
				if (!f) return;
				let n = c.map((e) => e.trim()), i = e.validate?.(n) ?? null;
				d(i), !i && (r(n), t());
			};
			return /* @__PURE__ */ T.createElement(n, {
				title: e.title,
				onClose: p,
				onSubmit: m,
				footer: /* @__PURE__ */ T.createElement(T.Fragment, null, /* @__PURE__ */ T.createElement(i, {
					variant: "secondary",
					onClick: p
				}, s("Cancel")), /* @__PURE__ */ T.createElement(i, {
					variant: "primary",
					disabled: !f,
					onClick: m
				}, e.confirm))
			}, /* @__PURE__ */ T.createElement(E.ui.Stack, { gap: 8 }, e.fields.map((e, t) => /* @__PURE__ */ T.createElement(a, {
				key: e.label,
				label: e.label,
				title: e.title
			}, /* @__PURE__ */ T.createElement(o, {
				autoFocus: t === 0,
				"aria-label": e.label,
				placeholder: e.placeholder,
				value: c[t],
				onChange: (e) => {
					d(null), l(c.map((n, r) => r === t ? e : n));
				}
			}))), u && /* @__PURE__ */ T.createElement(E.ui.Text, {
				tone: "danger",
				size: "sm",
				role: "alert"
			}, u)));
		}
		E.ui.openDialog(i);
	});
}
var oe = () => D({
	title: E.i18n.t("Name your commits"),
	confirm: E.i18n.t("Save"),
	fields: [{
		label: E.i18n.t("Your name"),
		placeholder: E.i18n.t("Who the commits are made as"),
		title: E.i18n.t("Shown beside each commit. You can change it later in Preferences ▸ Previews ▸ Your name"),
		required: !0
	}]
}).then((e) => e?.[0] ?? null), se = "compare.reference", ce = {
	selected: null,
	since: null,
	changed: /* @__PURE__ */ new Set(),
	conflicts: [],
	choices: {},
	busy: 0,
	canCompare: !1,
	reference: null,
	open: {}
}, O = null;
function k() {
	if (!O) throw Error("[git-history] store used before activate()");
	return O;
}
function le() {
	return O = E.stores.create()(() => ({ ...ce })), O;
}
var A = (e) => `${e.photoId}\0${e.setting}`, j = (e, t) => E.i18n.t(e, t), M = (...e) => a(e, E.i18n.language());
function N() {
	if (!E.git) throw Error(j("Git History can't reach the project's history. Check that the extension may use it."));
	return E.git;
}
var P = (e, t = "info") => void E.ui.notify({
	message: e,
	tone: t,
	project: !0
});
function ue(e) {
	te(e) || P(ee(e, j), "error");
}
async function F(e) {
	let t = k();
	t.setState((e) => ({ busy: e.busy + 1 }));
	try {
		try {
			return await e(N());
		} catch (t) {
			if (!ne(t)) throw t;
			let n = await oe();
			return n ? (E.appSettings.update({ personName: n }), await e(N())) : void 0;
		}
	} catch (e) {
		ue(e);
		return;
	} finally {
		t.setState((e) => ({ busy: e.busy - 1 }));
	}
}
var I = async (e) => await F(async (t) => (await e(t), !0)) === !0, L = (e, t, n, r = !1) => E.ui.confirmDialog({
	title: j(e),
	message: t,
	confirmLabel: j(n),
	variant: r ? "danger" : "default"
}), de = (e) => E.stores.useCatalogStore.getState().photos.find((t) => t.id === e)?.filename ?? e;
async function fe() {
	await F((e) => e.init()) && P(j("History started: every photo's settings are saved in its first commit."), "success");
}
async function pe(e) {
	let t = e.trim(), n = await F((e) => e.commit(t || void 0));
	return n === void 0 ? "failed" : n === null ? (P(j("Nothing has changed since the last commit.")), "unchanged") : (P(j("Committed “{title}”.", { title: l(n) }), "success"), "committed");
}
async function me() {
	let e = await F((e) => e.status());
	if (!e) return;
	if (e.readOnly) return P(ee(Object.assign(/* @__PURE__ */ Error(), { code: e.readOnly }), j), "warning");
	if (!e.initialized) return P(j("This project has no history yet. Open the Git History panel to start one."), "warning");
	let t = await D({
		title: j("Commit to history"),
		confirm: j("Commit"),
		fields: [{
			label: j("Message"),
			placeholder: j("What this version is, such as “Warmer, softer skin”")
		}]
	});
	t && await pe(t[0]);
}
function R(e) {
	return e.restored.length === 0 && !e.leftOut.length && !e.notInCatalogue.length && !e.notInCommit.length ? j("Nothing changed here.") : M(j("{count} photos restored.", { count: e.restored.length }), e.leftOut.length ? j("{count} extension data files left as they are.", { count: e.leftOut.length }) : "", e.notInCatalogue.length ? j("{count} photos in the commit aren't in this project and were left.", { count: e.notInCatalogue.length }) : "", e.notInCommit.length ? j("{count} photos weren't in the commit and were left as they are.", { count: e.notInCommit.length }) : "");
}
async function he(e, t) {
	let n = t === "selected" ? E.catalog.targetIds() : void 0;
	if (n && n.length === 0) return P(j("Select photos in the grid, or open one in Develop, first."), "warning");
	let r = await F(async (t) => ({
		status: await t.status(),
		workspace: await t.readWorkspace(e.oid)
	}));
	if (!r) return;
	let i = l(e), a = r.status.changedPhotos;
	if (!await L("Check out this commit?", M(n ? j("{count} selected photos go back to how “{title}” had them.", {
		count: n.length,
		title: i
	}) : j("Every photo goes back to how “{title}” had it.", { title: i }), a > 0 ? j("Your {count} changed photos are saved to the history first, so nothing is lost.", { count: a }) : "", t === "all" && g(r.workspace) ? j("Extensions use the versions this commit was made with, if your workspace keeps them.") : ""), "Check out")) return;
	let o = await F((t) => t.checkout({
		ref: e.oid,
		photoIds: n
	}));
	o && P(R(o), "success");
}
async function ge(e) {
	let t = await F(async (e) => (await e.branches.list()).map((e) => e.name));
	if (!t) return;
	let n = await D({
		title: j("Branch from here"),
		confirm: j("Create and switch"),
		fields: [{
			label: j("Branch name"),
			placeholder: j("Warm look"),
			required: !0,
			title: j("Spaces become dashes")
		}],
		validate: ([e]) => ie(e, t, j)
	});
	if (!n) return;
	let r = [w(n[0])], i = !1, a = await F(async (t) => (await t.branches.create(r[0], e.oid), i = !0, t.branches.switch(r[0])));
	!a && i ? await F((e) => e.branches.remove(r[0])) : a && P(M(j("On “{name}” now.", { name: r[0] }), R(a)), "success");
}
async function _e(e, t) {
	let n = w(t);
	n && n !== e && await I((t) => t.branches.rename(e, n)) && P(j("Renamed “{from}” to “{to}”.", {
		from: e,
		to: n
	}), "success");
}
async function ve(e) {
	let t = await F((e) => e.status());
	if (!t) return;
	if (t.changedPhotos > 0) {
		let n = t.changedPhotos;
		if (!await L("Switch branch?", M(j("Photos change to how “{name}” has them.", { name: e }), t.branch ? j("Your {count} changed photos are saved to “{branch}” first, so nothing is lost.", {
			count: n,
			branch: t.branch
		}) : j("Your {count} changed photos are saved to the branch you are on first, so nothing is lost.", { count: n })), "Switch")) return;
	}
	let n = await F((t) => t.branches.switch(e));
	if (!n) return;
	let r = n.savedFirst ? j("Your changes were saved to the branch you left first.") : "";
	P(M(j("On “{name}” now.", { name: e }), R(n), r), "success");
}
async function ye(e) {
	await L("Throw this branch away?", j("“{name}” and the looks only it has are removed from the history. Commits another branch or tag holds stay.", { name: e }), "Throw away", !0) && await I((t) => t.branches.remove(e)) && P(j("Removed “{name}”.", { name: e }), "success");
}
function be(e, t) {
	if (k().setState({
		conflicts: e.conflicts,
		choices: {}
	}), e.kind === "up-to-date") return P(j("Already up to date: there was nothing to bring in."));
	if (e.conflicts.length > 0) {
		let n = e.conflicts.length;
		return P(j("Merged into “{into}”. {count} settings changed on both sides: the newer change was kept. Review them in the panel.", {
			into: t,
			count: n
		}), "warning");
	}
	P(M(j("Merged into “{into}”.", { into: t }), R(e)), "success");
}
async function xe(e, t) {
	if (!await L("Merge this branch?", j("“{name}” is brought into “{into}”, setting by setting. Where both changed the same setting, the newer change is kept and listed for you to review.", {
		name: e,
		into: t
	}), "Merge")) return;
	let n = await F((t) => t.merge(e));
	n && be(n, t);
}
async function Se() {
	let { conflicts: e, choices: t } = k().getState(), n = e.filter((e) => (t[A(e)] ?? e.picked) !== e.picked).map((e) => ({
		photoId: e.photoId,
		setting: e.setting,
		take: t[A(e)]
	}));
	if (n.length === 0) return z();
	let r = await F((e) => e.resolve(n));
	r && (P(M(j("Your choices are committed."), R(r)), "success"), z());
}
var z = () => k().setState({
	conflicts: [],
	choices: {}
});
function Ce(e, t, n) {
	k().setState((r) => ({ choices: {
		...r.choices,
		[A({
			photoId: e,
			setting: t
		})]: n
	} }));
}
async function we(e) {
	let t = await F(async (e) => (await e.tags.list()).map((e) => e.name));
	if (!t) return;
	let n = await D({
		title: j("Tag this commit"),
		confirm: j("Tag"),
		fields: [{
			label: j("Tag name"),
			placeholder: j("Sent to client"),
			required: !0,
			title: j("Spaces become dashes. What you type is kept as the tag's label")
		}, {
			label: j("Note"),
			placeholder: j("Optional"),
			title: j("What this version was for")
		}],
		validate: ([e]) => ie(e, t, j)
	});
	if (!n) return;
	let [r, i] = n, a = w(r), o = i || (a === r ? void 0 : r);
	await I((t) => t.tags.create(a, {
		ref: e.oid,
		message: o
	})) && P(j("Tagged “{name}”.", { name: r }), "success");
}
async function Te(e) {
	await L("Remove this tag?", j("“{name}” is removed. The commit it marked stays in the history.", { name: e }), "Remove", !0) && await I((t) => t.tags.remove(e)) && P(j("Removed the tag “{name}”.", { name: e }), "success");
}
async function Ee(e, t) {
	let n = await I((n) => n.remotes.add(e.trim(), t.trim()));
	return n && P(j("Added the remote “{name}”.", { name: e.trim() }), "success"), n;
}
async function De(e) {
	await L("Remove this remote?", j("“{name}” is forgotten here. Nothing on the remote itself changes.", { name: e }), "Remove", !0) && await I((t) => t.remotes.remove(e)) && P(j("Removed the remote “{name}”.", { name: e }), "success");
}
async function B(e, t) {
	let n = E.ui.notify({
		message: e,
		progress: 0,
		project: !0
	});
	try {
		return await F(async (r) => ({ value: await t(r, { onProgress: ({ phase: t, loaded: r, total: i }) => n.update({
			message: j("{action} ({phase})", {
				action: e,
				phase: t
			}),
			progress: i ? Math.min(1, r / i) : null
		}) }) }));
	} finally {
		n.close();
	}
}
async function Oe(e) {
	await B(j("Fetching from “{name}”", { name: e }), (t, n) => t.remotes.fetch(e, n)) && P(j("Fetched from “{name}”.", { name: e }), "success");
}
async function ke(e, t) {
	await B(j("Pushing to “{name}”", { name: e }), (n, r) => n.remotes.push(e, {
		...r,
		branch: t ?? void 0
	})) && P(j("Pushed to “{name}”.", { name: e }), "success");
}
async function Ae(e, t) {
	let n = t ?? j("this branch");
	if (!await L("Pull from this remote?", j("What “{name}” has is fetched and merged into “{into}”, setting by setting. Where both changed the same setting, the newer change is kept and listed for you to review.", {
		name: e,
		into: n
	}), "Pull")) return;
	let r = await B(j("Pulling from “{name}”", { name: e }), (t, n) => t.remotes.pull(e, n));
	r && be(r.value, n);
}
async function je(e) {
	let t = k();
	if (t.getState().since?.oid === e.oid) return V();
	let n = await F((t) => t.changedSince(e.oid));
	n && (t.setState({
		since: {
			oid: e.oid,
			title: l(e)
		},
		changed: new Set(n)
	}), n.length === 0 && P(j("No photo differs from “{title}”.", { title: l(e) })));
}
var V = () => k().setState({
	since: null,
	changed: /* @__PURE__ */ new Set()
});
async function Me() {
	let e = k(), t = e.getState().since;
	if (t) try {
		let n = await N().changedSince(t.oid);
		e.getState().since?.oid === t.oid && e.setState({ changed: new Set(n) });
	} catch {
		V();
	}
}
var H = null, U = (e, t, n) => !!e && e.source === "git-history" && e.photoId === t && (n === void 0 || e.id === n);
function Ne(e, t) {
	return e && t && U(e, t) ? e.id : null;
}
async function Pe(e) {
	let t = E.stores.useDevelopStore.getState().photoId;
	if (!t) return P(j("Open a photo in Develop to compare it with a commit."), "warning");
	if (!k().getState().canCompare) return P(j("Install Image Comparison to compare a photo with a commit."), "warning");
	if (U(k().getState().reference, t, e.oid)) return W();
	let n = await F((n) => n.readPhoto(e.oid, t));
	if (n === void 0 || E.stores.useDevelopStore.getState().photoId !== t) return;
	if (!n?.edit) return P(j("That commit holds no edit of this photo to compare with."), "info");
	let { params: r, paramBag: i } = n.edit, a = `${l(e)} (${c(e.oid)})`;
	E.variables.update("compare.reference", () => ({
		photoId: t,
		source: "git-history",
		id: e.oid,
		label: a,
		params: r,
		paramBag: i
	})).ok ? H = {
		photoId: t,
		oid: e.oid
	} : P(j("Image Comparison couldn't take that version. Try again."), "warning");
}
function W() {
	let e = H;
	e && (H = null, E.variables.update(se, (t) => U(t, e.photoId, e.oid) ? null : t));
}
//#endregion
//#region src/data.ts
function Fe() {
	let [e, t] = T.useState(0);
	return T.useEffect(() => E.git?.onChange(() => t((e) => e + 1)), []), e;
}
var G = "";
function K(e, t) {
	let [n, r] = T.useState();
	return T.useEffect(() => {
		let t = !0, n = E.git;
		if (n) return e(n).then((e) => {
			t && (G = "", r(e));
		}, (e) => {
			if (!t) return;
			r(void 0);
			let n = e instanceof Error ? e.message : String(e);
			n !== G && !re(e) && ue(e), G = n;
		}), () => {
			t = !1;
		};
	}, t), n;
}
var Ie = (e, t) => K((e) => e.log({ limit: t }), [e, t]), Le = (e, t) => K(async (n) => e && !t ? (await n.log({
	ref: e,
	limit: 1
}))[0] ?? null : null, [e, t]), q = /* @__PURE__ */ new Map(), Re = () => q.clear();
function ze(e) {
	let [, t] = T.useState(0);
	return T.useEffect(() => {
		let n = !0, r = E.git;
		if (r && e) return (async () => {
			for (let i of e.slice(0, 40)) {
				if (!n) return;
				if (q.has(i.oid)) continue;
				let e = i.parents[0];
				try {
					q.set(i.oid, e ? (await r.diff({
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
	}, [e]), q;
}
var Be = (e) => K(async (t) => e ? t.readWorkspace(e) : null, [e]), Ve = (e, t, n) => K(async (n) => e && t ? (await n.diff({
	from: e,
	photoIds: [t]
}))[0] ?? null : null, [
	e,
	t,
	n
]), He = (e, t, n) => K(async (n) => {
	let r = /* @__PURE__ */ new Map();
	if (!e || !t) return r;
	for (let i of e) try {
		r.set(i, await b(async (e, r) => (await n.log({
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
]), Ue = /* @__PURE__ */ new Set([
	"hsl",
	"nr",
	"wb",
	"ev",
	"lut",
	"rgb",
	"ca"
]), We = {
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
function J(e) {
	let t = e.replace(/([a-z\d])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2").split(/[\s_-]+/).filter(Boolean).map((e) => Ue.has(e.toLowerCase()) ? e.toUpperCase() : e.toLowerCase()).map((e) => e.replace(/^colo(?=r)/, "colou")).join(" ");
	return t.charAt(0).toUpperCase() + t.slice(1);
}
function Y(e, t) {
	return e.startsWith("paramBag.") ? t.describe(e.slice(9)) : void 0;
}
var Ge = (e, t) => e.startsWith("params.") ? t.control(e.slice(7)) : void 0;
function Ke(e, t, n = !1) {
	let r = e.decimals ?? (Number.isInteger(e.step ?? 1) ? 0 : 2), i = String(Number(t.toFixed(r))), a = (n || (e.min ?? 0) < 0) && t > 0 ? `+${i}` : i;
	return e.unit === "K" || e.unit === "°" ? `${a}${e.unit}` : a;
}
function qe(e, t, n = i) {
	if (e in We) return n(We[e]);
	let r = Y(e, t);
	if (e.startsWith("paramBag.")) {
		let t = e.slice(9);
		if (!r) return J(t.slice(t.lastIndexOf(".") + 1));
		let n = r.label ?? J(r.localKey);
		return n.startsWith(r.stageName) ? n : `${r.stageName} › ${n}`;
	}
	return e.startsWith("params.") ? Ge(e, t)?.label ?? J(e.slice(7)) : J(e);
}
function X(e, t, n) {
	if (e == null) return "—";
	if (typeof e == "number") return n ? n(e) : String(Math.round(e * 100) / 100);
	if (typeof e == "boolean") return t(e ? "On" : "Off");
	if (typeof e == "string") return e.length <= 24 ? e || "—" : null;
	if (Array.isArray(e) && e.every((e) => typeof e == "string")) {
		let n = e.join(", ");
		return n.length <= 40 ? n || "—" : t("{count} keywords", { count: e.length });
	}
	return null;
}
function Je(e, t) {
	return e.setting.startsWith("paramBag.") ? [e.before ?? t?.default, e.after ?? t?.default] : [e.before, e.after];
}
function Ye(e, t) {
	return !e.setting.startsWith("paramBag.") || !Y(e.setting, t)?.computed;
}
function Xe(e, t) {
	let n = Y(e, t);
	if (n) return (e, r) => t.format(n.qualifiedKey, e, r);
	let r = Ge(e, t);
	return r?.kind === "number" ? (e) => Ke(r, e) : void 0;
}
function Ze(e, t, n) {
	let r = Y(e.setting, t), i = Xe(e.setting, t), [a, o] = Je(e, r);
	return [X(a, n, i), X(o, n, i)];
}
function Qe(e, t, n = i) {
	let r = qe(e.setting, t, n), [a, o] = Ze(e, t, n);
	return a === null || o === null ? n("{name} edited", { name: r }) : n("{name}: {before} → {after}", {
		name: r,
		before: a,
		after: o
	});
}
var $e = (e) => e === "edit" || e.startsWith("params.") || e.startsWith("paramBag.");
function et(e, t, n = i) {
	let r = e.find((e) => e.setting === "edit"), a = e.filter((e) => !$e(e.setting)).map((e) => Qe(e, t, n));
	if (r && (r.before === null || r.before === void 0)) return [n("No edit in that commit"), ...a];
	if (r && (r.after === null || r.after === void 0)) return [n("No edit on this photo now"), ...a];
	let o = e.filter((e) => $e(e.setting) && Ye(e, t)).filter((e) => {
		let [r, i] = Ze(e, t, n);
		return r === null || i === null || r !== i;
	});
	return [...a, ...o.map((e) => Qe(e, t, n))];
}
function Z(e) {
	return e.startsWith("file:") ? e.slice(5) : null;
}
function tt(e, t = i) {
	let n = /^sections\/([^/]+)\//.exec(e);
	return n ? t("{id} project data", { id: n[1] }) : e.startsWith("blobs/") ? t("Extension data for a photo") : e;
}
function nt(e, t, n, r = i) {
	let a = Y(e, n), o = e.startsWith("paramBag.") ? a?.default : void 0;
	return X(t ?? o, r, Xe(e, n)) ?? r("edited");
}
//#endregion
//#region src/lookup.ts
var rt = () => ({
	describe: (e) => E.params.get(e),
	control: (e) => E.develop.controls.get(e),
	format: (e, t, n) => E.params.format(e, t, n)
}), it = "hideAutomatic", at = {
	title: "Git History",
	fields: [{
		key: it,
		label: "Hide automatic commits",
		hint: "Safelight commits by itself when you close a project and before it changes many photos at once. They show dimmer in the log; turn this on to leave them out.",
		type: "boolean",
		default: !1
	}]
};
function ot(e, t) {
	return T.useSyncExternalStore((t) => E.settings.onChange((n) => n === e && t()), () => E.settings.get(e, t));
}
//#endregion
//#region src/Panel.tsx
var st = "Git History", ct = "git-history-list", lt = "git-history-note", ut = `
:where(.${ct}) { max-height: 16rem; overflow-y: auto; }
:where(.${lt}) { margin-block: 0.25rem; }
:where(.git-history-form) { display: flex; flex-direction: column; gap: 0.25rem; margin-block-start: 0.25rem; }
`;
function dt() {
	let { Panel: e } = E.components, t = E.i18n.useT();
	return /* @__PURE__ */ T.createElement(e, {
		id: st,
		title: t(st)
	}, /* @__PURE__ */ T.createElement(mt, null));
}
function ft(e) {
	let t = k();
	return {
		collapsible: !0,
		open: t((t) => t.open[e] ?? !1),
		onOpenChange: (n) => t.setState((t) => ({ open: {
			...t.open,
			[e]: n
		} }))
	};
}
var pt = (e) => e.message && w(e.message) === e.name ? e.message : e.name;
function Q({ children: e }) {
	return /* @__PURE__ */ T.createElement("div", { className: lt }, /* @__PURE__ */ T.createElement(E.ui.Text, {
		tone: "muted",
		size: "sm"
	}, e));
}
function mt() {
	let e = E.git, t = e?.useStatus(), n = E.i18n.useT();
	return !e || !t ? /* @__PURE__ */ T.createElement(Q, null, n("Git History needs permission to use the project's history.")) : t.available ? t.initialized ? /* @__PURE__ */ T.createElement(_t, { status: t }) : /* @__PURE__ */ T.createElement(ht, { status: t }) : /* @__PURE__ */ T.createElement(Q, null, n("Project history works in the desktop app, with a project open."));
}
function ht({ status: e }) {
	let { Button: t } = E.ui, n = k()((e) => e.busy > 0), r = E.i18n.useT(), i = e.readOnly !== !1;
	return /* @__PURE__ */ T.createElement(T.Fragment, null, /* @__PURE__ */ T.createElement(Q, null, r("No history yet.")), i && /* @__PURE__ */ T.createElement(gt, { status: e }), /* @__PURE__ */ T.createElement(t, {
		variant: "primary",
		full: !0,
		disabled: n || i,
		title: e.readOnly ? C(e.readOnly, r) : r("Save every photo's settings as the first commit, made as the name in Preferences ▸ Previews ▸ Your name. Then you can try a look on a branch, compare, and keep it or throw it away"),
		onClick: () => void fe()
	}, r("Start history")));
}
function gt({ status: e }) {
	let t = E.i18n.useT();
	return e.readOnly ? /* @__PURE__ */ T.createElement(E.ui.Callout, { tone: "warning" }, t({
		"read-only-folder": "This folder is read-only, so its history can be looked at but not changed.",
		"read-only-open": "This project was opened read-only, so its history can be looked at but not changed.",
		"main-window-only": "This is a pop-out window. Only the main window can change the history."
	}[e.readOnly])) : null;
}
function _t({ status: e }) {
	let t = Fe(), n = k(), r = n((e) => e.selected), i = n((e) => e.since), a = n((e) => e.conflicts), [o, s] = T.useState(200), c = Ie(t, o), u = c?.find((e) => e.oid === r) ?? null, d = Le(r, u !== null), f = u ?? d ?? null, p = E.i18n.useT(), m = e.readOnly === !1, h = e.readOnly ? C(e.readOnly, p) : void 0, g = f ? {
		oid: f.oid,
		title: l(f)
	} : i ? {
		oid: i.oid,
		title: i.title
	} : null;
	return /* @__PURE__ */ T.createElement(T.Fragment, null, !m && /* @__PURE__ */ T.createElement(gt, { status: e }), /* @__PURE__ */ T.createElement(vt, {
		status: e,
		writable: m
	}), /* @__PURE__ */ T.createElement(yt, {
		status: e,
		revision: t,
		writable: m
	}), i && /* @__PURE__ */ T.createElement(bt, null), a.length > 0 && /* @__PURE__ */ T.createElement(xt, null), /* @__PURE__ */ T.createElement(St, {
		commits: c,
		status: e,
		more: c !== void 0 && c.length >= o ? () => s(o + 200) : void 0
	}), f && /* @__PURE__ */ T.createElement(Ct, {
		commit: f,
		head: e.head,
		writable: m,
		why: h
	}), g && /* @__PURE__ */ T.createElement(wt, {
		against: g,
		status: e
	}), /* @__PURE__ */ T.createElement(Tt, {
		status: e,
		revision: t,
		writable: m
	}), /* @__PURE__ */ T.createElement(Et, {
		revision: t,
		writable: m
	}), /* @__PURE__ */ T.createElement(Dt, {
		status: e,
		revision: t,
		writable: m,
		why: h
	}));
}
function vt({ status: e, writable: t }) {
	let { Button: n, Row: r, Text: i, TextInput: a } = E.ui, [o, s] = T.useState(""), c = k()((e) => e.busy > 0), l = E.i18n.useT(), u = async () => {
		await pe(o) !== "failed" && s("");
	}, d = e.changedPhotos, f = e.changedOther.length > 0, p = d > 0 && f ? l("{count} photos changed, other data changed", { count: d }) : d > 0 ? l("{count} photos changed", { count: d }) : l(f ? "other data changed" : "Nothing changed since the last commit");
	return /* @__PURE__ */ T.createElement(T.Fragment, null, /* @__PURE__ */ T.createElement(r, { gap: 4 }, /* @__PURE__ */ T.createElement(a, {
		"aria-label": l("Commit message"),
		placeholder: l("Message"),
		value: o,
		disabled: !t,
		onChange: s,
		onKeyDown: (e) => e.key === "Enter" && t && !c && void u()
	}), /* @__PURE__ */ T.createElement(n, {
		variant: "primary",
		size: "sm",
		disabled: !t || c,
		title: e.readOnly ? C(e.readOnly, l) : l("Commit every photo's settings as they are now"),
		onClick: () => void u()
	}, l("Commit"))), /* @__PURE__ */ T.createElement(i, {
		tone: "muted",
		size: "xs"
	}, p));
}
function yt({ status: e, revision: t, writable: n }) {
	let { Select: r, Row: i } = E.ui, a = K((e) => e.branches.list(), [t]), o = k()((e) => e.busy > 0), s = E.i18n.useT();
	return !a || a.length === 0 ? null : /* @__PURE__ */ T.createElement(i, { gap: 4 }, /* @__PURE__ */ T.createElement(r, {
		ariaLabel: s("Branch"),
		title: e.readOnly ? C(e.readOnly, s) : s("The branch you are on. Choosing another puts its photos' settings back, after saving yours"),
		value: e.branch ?? "",
		disabled: !n || o,
		placeholder: s("Detached"),
		options: a.map((e) => ({
			value: e.name,
			label: e.name
		})),
		onChange: (t) => t !== e.branch && void ve(t)
	}));
}
function bt() {
	let e = k()((e) => e.since), t = k()((e) => e.changed), { Button: n, Callout: r } = E.ui, i = E.i18n.useT();
	return e ? /* @__PURE__ */ T.createElement(r, {
		tone: "info",
		role: "status"
	}, i("{count} photos differ from “{title}”.", {
		count: t.size,
		title: e.title
	}), " ", /* @__PURE__ */ T.createElement(n, {
		variant: "ghost",
		size: "sm",
		onClick: V
	}, i("Show all photos"))) : null;
}
function xt() {
	let e = k(), t = e((e) => e.conflicts), n = e((e) => e.choices), r = rt(), i = E.i18n.useT(), { Button: a, List: o, ListGroup: s, ListRow: c, Section: l } = E.ui, u = (e) => Z(e.setting) ?? e.photoId, d = (e) => Z(e) === null && e !== "" && !e.includes("/") ? de(e) : tt(e, i), f = t.filter((e) => (n[A(e)] ?? e.picked) !== e.picked).length;
	return /* @__PURE__ */ T.createElement(l, {
		title: i("Merge conflicts"),
		titleTip: i("Both sides changed these. The newer change was kept; choose another if you'd rather"),
		right: /* @__PURE__ */ T.createElement(a, {
			variant: "ghost",
			size: "sm",
			onClick: z
		}, i("Done"))
	}, /* @__PURE__ */ T.createElement(o, { ariaLabel: i("Merge conflicts") }, [...new Set(t.map(u))].map((e) => /* @__PURE__ */ T.createElement(s, {
		key: e,
		title: d(e)
	}, t.filter((t) => u(t) === e).map((e) => {
		let t = n[A(e)] ?? e.picked, a = Z(e.setting), o = a === null ? nt(e.setting, e.ours, r, i) : i("my copy"), s = a === null ? nt(e.setting, e.theirs, r, i) : i("their copy");
		return /* @__PURE__ */ T.createElement(c, {
			key: A(e),
			label: a === null ? qe(e.setting, r, i) : i("Whole file"),
			detail: a === null ? t === "ours" ? o : s : i(t === "ours" ? "mine" : "theirs"),
			title: a === null ? i("{photo}\nMine: {mine}\nTheirs: {theirs}", {
				photo: de(e.photoId),
				mine: o,
				theirs: s
			}) : i("The whole file {file}: keep mine or take theirs", { file: a }),
			actions: [{
				label: i("Mine"),
				title: i("Keep {value}", { value: o }),
				pressed: t === "ours",
				onClick: () => Ce(e.photoId, e.setting, "ours")
			}, {
				label: i("Theirs"),
				title: i("Take {value}", { value: s }),
				pressed: t === "theirs",
				onClick: () => Ce(e.photoId, e.setting, "theirs")
			}]
		});
	})))), f > 0 && /* @__PURE__ */ T.createElement(a, {
		variant: "primary",
		size: "sm",
		full: !0,
		onClick: () => void Se()
	}, i("Apply {count} choices", { count: f })));
}
function St({ commits: e, status: t, more: n }) {
	let { Button: r, List: i, ListRow: a } = E.ui, s = k(), u = s((e) => e.selected), d = s((e) => e.since), f = s((e) => e.reference), h = ot(it, !1), g = ze(e), _ = E.navigation.useCurrent() === "develop", v = E.stores.useDevelopStore((e) => e.photoId), y = Ne(f, v), b = E.i18n.useT(), x = E.i18n.useLanguage();
	if (!e) return /* @__PURE__ */ T.createElement(Q, null, b("Reading the history…"));
	let S = e.filter((e) => !(h && o(e)));
	return S.length === 0 ? /* @__PURE__ */ T.createElement(Q, null, b("No commits to show.")) : /* @__PURE__ */ T.createElement("div", { className: ct }, /* @__PURE__ */ T.createElement(i, { ariaLabel: b("Commits") }, S.map((e) => {
		let n = g.get(e.oid), r = [p(e.author.timestamp, void 0, b)].filter(Boolean).join(" · "), i = [{
			label: b("Photos changed since this commit"),
			icon: "≠",
			pressed: d?.oid === e.oid,
			onClick: () => void je(e)
		}, ..._ && v ? [{
			label: b("Compare this photo with this commit"),
			icon: "⇆",
			pressed: y === e.oid,
			onClick: () => void Pe(e)
		}] : []];
		return /* @__PURE__ */ T.createElement(a, {
			key: e.oid,
			label: l(e),
			detail: r,
			selected: u === e.oid,
			current: t.head === e.oid,
			dimmed: o(e),
			title: [
				e.message.trim() || l(e),
				`${e.author.name}, ${m(e.author.timestamp, x)}`,
				...n == null ? [] : [b("Changed {count} photos", { count: n })],
				c(e.oid)
			].join("\n"),
			actions: i,
			onClick: () => s.setState({ selected: u === e.oid ? null : e.oid })
		});
	})), n && /* @__PURE__ */ T.createElement(r, {
		variant: "ghost",
		size: "sm",
		full: !0,
		title: b("Read the next older commits"),
		onClick: n
	}, b("Show older commits")));
}
function Ct({ commit: e, head: t, writable: n, why: r }) {
	let { Badge: i, Button: a, Row: o, Section: s, Stack: l, Text: u } = E.ui, d = E.i18n.useT(), f = E.i18n.useLanguage(), p = Be(e.oid), h = Be(t), v = _(g(p ?? null), t === e.oid ? null : g(h ?? null), d), y = K((e) => e.tags.list(), [Fe()])?.filter((t) => t.target === e.oid), b = k()((e) => e.busy > 0);
	return /* @__PURE__ */ T.createElement(s, {
		title: d("Commit {id}", { id: c(e.oid) }),
		titleTip: e.oid
	}, /* @__PURE__ */ T.createElement(l, { gap: 4 }, /* @__PURE__ */ T.createElement(u, null, e.message.trim() || c(e.oid)), /* @__PURE__ */ T.createElement(u, {
		tone: "muted",
		size: "xs"
	}, `${e.author.name}, ${m(e.author.timestamp, f)}`), y && y.length > 0 && /* @__PURE__ */ T.createElement(o, {
		gap: 4,
		wrap: !0
	}, y.map((e) => /* @__PURE__ */ T.createElement(i, { key: e.name }, pt(e)))), v && /* @__PURE__ */ T.createElement(u, {
		tone: "muted",
		size: "xs",
		title: d("The Safelight and extension versions this commit's workspace recorded:\n{versions}", { versions: v.full })
	}, d("Made with {versions}", { versions: v.text })), /* @__PURE__ */ T.createElement(o, {
		gap: 4,
		wrap: !0
	}, /* @__PURE__ */ T.createElement(a, {
		size: "sm",
		disabled: !n || b,
		title: r ?? d("Put every photo back as this commit had it. Your changes are saved first"),
		onClick: () => void he(e, "all")
	}, d("Check out all")), /* @__PURE__ */ T.createElement(a, {
		size: "sm",
		disabled: !n || b,
		title: r ?? d("Put only the selected photos (or the open one) back as this commit had them"),
		onClick: () => void he(e, "selected")
	}, d("Check out selected"))), /* @__PURE__ */ T.createElement(o, {
		gap: 4,
		wrap: !0
	}, /* @__PURE__ */ T.createElement(a, {
		size: "sm",
		disabled: !n || b,
		title: r ?? d("Start a branch at this commit and switch to it"),
		onClick: () => void ge(e)
	}, d("Branch from here")), /* @__PURE__ */ T.createElement(a, {
		size: "sm",
		disabled: !n || b,
		title: r ?? d("Mark this commit, such as “Sent to client”"),
		onClick: () => void we(e)
	}, d("Tag")))));
}
function wt({ against: e, status: t }) {
	let { List: n, ListRow: r, Section: i, Text: a } = E.ui, o = E.navigation.useCurrent() === "develop", s = E.stores.useDevelopStore((e) => e.photoId), c = E.stores.useDevelopStore((e) => `${e.history.length}:${e.historyIndex}`), l = Ve(o ? e.oid : null, s, `${t.head}${t.changedPhotos}${c}`), u = E.i18n.useT();
	if (!o || !s || l === void 0) return null;
	let d = l ? et(l.changes, rt(), u) : [];
	return /* @__PURE__ */ T.createElement(i, {
		title: u("Changed in this photo"),
		titleTip: u("Since “{title}”", { title: e.title })
	}, d.length === 0 ? /* @__PURE__ */ T.createElement(a, {
		tone: "muted",
		size: "sm"
	}, u("Same as this commit.")) : /* @__PURE__ */ T.createElement(n, { ariaLabel: u("Settings changed since this commit") }, d.map((e) => /* @__PURE__ */ T.createElement(r, {
		key: e,
		label: e
	}))));
}
function Tt({ status: e, revision: t, writable: n }) {
	let r = ft("Branches"), { List: i, ListRow: a, Section: o } = E.ui, s = K((e) => e.branches.list(), [t]), l = k()((e) => e.busy > 0), u = E.i18n.useT();
	if (!s) return null;
	let d = e.branch ?? u("this branch");
	return /* @__PURE__ */ T.createElement(o, {
		title: u("Branches"),
		...r
	}, /* @__PURE__ */ T.createElement(i, { ariaLabel: u("Branches") }, s.map((e) => /* @__PURE__ */ T.createElement(a, {
		key: e.name,
		label: e.name,
		detail: c(e.head),
		current: e.current,
		title: e.current ? u("The branch you are on") : u(n ? "Double-click to rename" : "Only the branch you are on can be looked at here"),
		onRename: n ? (t) => void _e(e.name, t) : void 0,
		actions: e.current || !n ? [] : [{
			label: u("Switch to {name}", { name: e.name }),
			icon: "→",
			disabled: l,
			onClick: () => void ve(e.name)
		}, {
			label: u("Merge {name} into {into}", {
				name: e.name,
				into: d
			}),
			icon: "⇉",
			onClick: () => void xe(e.name, d)
		}],
		onRemove: e.current || !n ? void 0 : () => void ye(e.name),
		removeLabel: u("Throw away branch {name}", { name: e.name })
	}))));
}
function Et({ revision: e, writable: t }) {
	let n = ft("Tags"), { List: r, ListRow: i, Section: a, Text: o } = E.ui, s = K((e) => e.tags.list(), [e]), l = k(), u = E.i18n.useT();
	return s ? /* @__PURE__ */ T.createElement(a, {
		title: u("Tags"),
		...n
	}, s.length === 0 ? /* @__PURE__ */ T.createElement(o, {
		tone: "muted",
		size: "sm",
		title: u("Tag a commit to mark a delivery")
	}, u("No tags")) : /* @__PURE__ */ T.createElement(r, { ariaLabel: u("Tags") }, s.map((e) => /* @__PURE__ */ T.createElement(i, {
		key: e.name,
		label: pt(e),
		detail: e.message && w(e.message) !== e.name ? e.message : c(e.target),
		title: `${e.name}${e.message ? `\n${e.message}` : ""}\n${c(e.target)}`,
		onClick: () => l.setState({ selected: e.target }),
		onRemove: t ? () => void Te(e.name) : void 0,
		removeLabel: u("Remove tag {name}", { name: e.name })
	})))) : null;
}
function Dt({ status: e, revision: t, writable: n, why: r }) {
	let i = ft("Remotes"), { Button: a, List: o, ListRow: s, Section: c, Text: l, TextInput: u } = E.ui, d = K((e) => e.remotes.list(), [t]), f = He(d?.map((e) => e.name), e.branch, t), [p, m] = T.useState(""), [h, g] = T.useState(""), _ = k()((e) => e.busy > 0), v = E.i18n.useT();
	if (!d) return null;
	let y = async () => {
		await Ee(p, h) && (m(""), g(""));
	};
	return /* @__PURE__ */ T.createElement(c, {
		title: v("Remotes"),
		...i
	}, d.length === 0 && /* @__PURE__ */ T.createElement(l, {
		tone: "muted",
		size: "sm",
		title: v("A remote keeps a copy somewhere else, such as a private repository on a hosting site")
	}, v("No remotes")), /* @__PURE__ */ T.createElement(o, { ariaLabel: v("Remotes") }, d.map((t) => {
		let i = f?.get(t.name), a = t.usable ? i === void 0 ? "" : i === null ? v("not fetched") : `↑${i.ahead} ↓${i.behind}` : v("https only");
		return /* @__PURE__ */ T.createElement(s, {
			key: t.name,
			label: t.name,
			detail: a,
			dimmed: !t.usable,
			title: [t.url, ...i ? [v("{count} commits to push", { count: i.ahead }), v("{count} commits to pull", { count: i.behind })] : []].join("\n"),
			actions: t.usable ? [
				{
					label: v("Fetch from {name}", { name: t.name }),
					icon: "↻",
					disabled: _,
					onClick: () => void Oe(t.name)
				},
				{
					label: v("Push to {name}", { name: t.name }),
					title: r,
					icon: "↑",
					disabled: _ || !n,
					onClick: () => void ke(t.name, e.branch)
				},
				{
					label: v("Pull from {name}", { name: t.name }),
					title: r,
					icon: "↓",
					disabled: _ || !n,
					onClick: () => void Ae(t.name, e.branch)
				}
			] : [],
			onRemove: n ? () => void De(t.name) : void 0,
			removeLabel: v("Remove remote {name}", { name: t.name })
		});
	})), n && /* @__PURE__ */ T.createElement("div", { className: "git-history-form" }, /* @__PURE__ */ T.createElement(u, {
		"aria-label": v("Remote name"),
		placeholder: v("Name, such as origin"),
		value: p,
		onChange: m
	}), /* @__PURE__ */ T.createElement(u, {
		"aria-label": v("Remote address"),
		placeholder: "https://…",
		value: h,
		onChange: g
	}), /* @__PURE__ */ T.createElement(a, {
		size: "sm",
		disabled: _ || !p.trim() || !h.trim(),
		onClick: () => void y()
	}, v("Add remote"))));
}
//#endregion
//#region src/index.tsx
var $ = "git-history", Ot = `${$}.panel`, kt = `${$}.styles`, At = `${$}.since`, jt = `${$}.changed`, Mt = 400, Nt = `${$}.commit`, Pt = null;
function Ft(e) {
	ae(e);
	let t = le(), n = ({ since: t, changed: n }) => e.registerGridFilter({
		id: At,
		test: (e) => !t || n.has(e.id),
		reads: [],
		onClear: V
	});
	n(t.getState());
	let r = t.subscribe((e, t) => {
		(e.since !== t.since || e.changed !== t.changed) && n(e);
	});
	function i({ photo: n }) {
		let { ThumbnailBadge: r } = e.components, i = e.i18n.useT(), a = t((e) => e.since && e.changed.has(n.id) ? e.since.title : null);
		return a === null ? null : /* @__PURE__ */ T.createElement(r, {
			fixed: !0,
			title: i("Differs from “{title}”", { title: a })
		}, "Δ");
	}
	e.registerThumbnailBadge({
		id: jt,
		component: i
	});
	let a = e.variables.subscribe(se, (e) => t.setState({
		canCompare: !0,
		reference: e.value
	})), o = e.stores.useDevelopStore.subscribe((e, t) => {
		e.photoId !== t.photoId && W();
	}), s, c = () => {
		t.getState().since && (clearTimeout(s), s = setTimeout(() => void Me(), 400));
	}, l = e.git?.onChange(c), u = e.stores.useProjectStore.subscribe((e, t) => {
		e.root !== t.root && (clearTimeout(s), V());
	}), d = e.stores.useCatalogStore.subscribe((e, t) => e.photos !== t.photos && c()), f = e.stores.useDevelopStore.subscribe((e, t) => e.params !== t.params && c());
	e.registerStylesheet({
		id: kt,
		css: ut
	}), e.registerSettings(at), e.registerPanel({
		id: Ot,
		title: st,
		component: dt,
		defaultDock: {
			module: "library",
			direction: "right",
			order: 6,
			width: 260
		},
		modules: ["library", "develop"]
	}), e.registerKeybinding({
		id: Nt,
		label: "Commit to history",
		category: "General",
		defaultCombo: "Ctrl+Alt+S",
		handler: () => void me()
	}), Pt = () => {
		W(), V(), Re(), r(), a(), o(), l?.(), d(), u(), f(), clearTimeout(s);
	};
}
function It() {
	Pt?.(), Pt = null;
}
//#endregion
export { jt as BADGE_ID, Nt as COMMIT_ACTION, $ as EXTENSION_ID, At as FILTER_ID, Ot as PANEL_ID, Mt as REFRESH_MS, kt as STYLESHEET_ID, Ft as activate, It as deactivate };

//# sourceMappingURL=index.js.map