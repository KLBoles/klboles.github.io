/**
 * Site Studio — a local-only tool for adding content entries and committing them.
 *
 * Binds to 127.0.0.1 so it is never reachable from the network, and shells out
 * to git with argument arrays (never a shell string) so form input cannot be
 * interpreted as a command.
 */

import { createServer } from "node:http";
import { randomUUID, timingSafeEqual } from "node:crypto";
import { execFile } from "node:child_process";
import { readFile, writeFile, readdir, access } from "node:fs/promises";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

import { COLLECTIONS, BODY_HELP, buildMarkdown, buildFilename } from "./schema.mjs";

const run = promisify(execFile);
const STUDIO_DIR = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(STUDIO_DIR, "..");
const PORT = Number(process.env.STUDIO_PORT || 4477);

/** Filenames the studio is willing to create — no paths, no traversal. */
const SAFE_FILENAME = /^[a-z0-9][a-z0-9._-]*\.md$/;

/** When the remote was last consulted; the behind-count is only as fresh as this. */
let lastFetch = null;

const git = (...args) => run("git", args, { cwd: REPO, maxBuffer: 10 * 1024 * 1024 });

/**
 * Per-run secret handed to the page when it is served, and required back on
 * every API call. Without it, any site open in the browser could POST to this
 * server while it is running and commit or push on the user's behalf.
 */
const SESSION_TOKEN = randomUUID();
const ALLOWED_HOSTS = new Set([`localhost:${PORT}`, `127.0.0.1:${PORT}`]);
const ALLOWED_ORIGINS = new Set([`http://localhost:${PORT}`, `http://127.0.0.1:${PORT}`]);

function tokenMatches(received) {
	if (typeof received !== "string" || received.length !== SESSION_TOKEN.length) return false;
	return timingSafeEqual(Buffer.from(received), Buffer.from(SESSION_TOKEN));
}

/** Returns an error string when a request should be refused, or null to allow it. */
function rejectRequest(req, isApi) {
	// Host allowlist blocks DNS rebinding, where an attacker-controlled name
	// resolves to 127.0.0.1 and the browser treats it as same-origin.
	if (!ALLOWED_HOSTS.has(req.headers.host)) return "Forbidden host";

	// Origin is absent on same-origin GETs but present on every cross-origin
	// request a page can make, so an unexpected value means someone else's page.
	const origin = req.headers.origin;
	if (origin && !ALLOWED_ORIGINS.has(origin)) return "Forbidden origin";

	if (!isApi) return null;

	// Liveness probe for the launcher: no state, no data, so no token needed.
	if (req.method === "GET" && req.url === "/api/health") return null;

	// Requiring JSON means a plain HTML form cannot reach these routes at all:
	// forms can only send urlencoded, multipart, or text/plain.
	if (req.method === "POST") {
		const type = (req.headers["content-type"] || "").split(";")[0].trim();
		if (type !== "application/json") return "Expected application/json";
	}

	if (!tokenMatches(req.headers["x-studio-token"])) return "Missing or invalid session token";
	return null;
}

/** Rejects an unknown collection/type before any path or filename is built. */
function assertKnown(collectionName, typeName) {
	const collection = COLLECTIONS[collectionName];
	if (!collection) throw new Error(`Unknown collection: ${collectionName}`);
	if (typeName !== undefined && !collection.types[typeName]) {
		throw new Error(`Unknown ${collectionName} type: ${typeName}`);
	}
	return collection;
}

function resolveEntryPath(collectionName, filename) {
	const collection = assertKnown(collectionName);
	if (!SAFE_FILENAME.test(filename)) throw new Error(`Unsafe filename: ${filename}`);
	const full = resolve(REPO, collection.dir, filename);
	// Belt and braces: the resolved path must still sit inside the collection.
	if (!full.startsWith(resolve(REPO, collection.dir) + "/")) {
		throw new Error("Resolved path escaped the collection directory");
	}
	return full;
}

async function exists(path) {
	try {
		await access(path);
		return true;
	} catch {
		return false;
	}
}

/** Existing entries per collection, so the UI can warn about clashes and suggest an order. */
async function listEntries() {
	const out = {};
	for (const [name, collection] of Object.entries(COLLECTIONS)) {
		const files = await readdir(join(REPO, collection.dir));
		out[name] = files.filter((f) => f.endsWith(".md")).sort();
	}
	return out;
}

async function gitState() {
	const [{ stdout: status }, { stdout: branch }] = await Promise.all([
		git("status", "--porcelain"),
		git("rev-parse", "--abbrev-ref", "HEAD"),
	]);

	const files = status
		.split("\n")
		.filter(Boolean)
		.map((line) => ({ code: line.slice(0, 2).trim(), path: line.slice(3) }));

	let ahead = 0;
	let behind = 0;
	let tracking = true;
	try {
		// "behind<TAB>ahead" relative to the upstream, in one call.
		const { stdout } = await git("rev-list", "--left-right", "--count", "@{upstream}...HEAD");
		const [b, a] = stdout.trim().split(/\s+/).map(Number);
		behind = b;
		ahead = a;
	} catch {
		tracking = false;
	}

	return { branch: branch.trim(), files, ahead, behind, tracking, fetchedAt: lastFetch };
}

/** Runs the real Astro build, which is the authority on whether an entry validates. */
async function validate() {
	try {
		const { stdout } = await run("npm", ["run", "build"], { cwd: REPO, maxBuffer: 10 * 1024 * 1024 });
		return { ok: true, output: stdout.slice(-4000) };
	} catch (error) {
		const output = `${error.stdout || ""}\n${error.stderr || ""}`.trim();
		return { ok: false, output: output.slice(-4000) };
	}
}

const ROUTES = {
	"GET /api/health": async () => ({ ok: true }),

	"GET /api/config": async () => ({
		collections: COLLECTIONS,
		bodyHelp: BODY_HELP,
		entries: await listEntries(),
		repo: REPO,
	}),

	"POST /api/preview": async ({ collection, type, values, body }) => {
		assertKnown(collection, type);
		const filename = buildFilename(collection, values);
		const markdown = buildMarkdown(collection, type, values, body);
		const path = resolveEntryPath(collection, filename);
		return { filename, markdown, exists: await exists(path) };
	},

	"POST /api/save": async ({ collection, type, values, body, filename }) => {
		assertKnown(collection, type);
		const name = filename || buildFilename(collection, values);
		const path = resolveEntryPath(collection, name);
		const markdown = buildMarkdown(collection, type, values, body);
		await writeFile(path, markdown, "utf8");
		return { filename: name, relative: `${COLLECTIONS[collection].dir}/${name}` };
	},

	"POST /api/validate": async () => validate(),

	"GET /api/git/status": async () => gitState(),

	"POST /api/git/commit": async ({ message, paths }) => {
		if (!message || !message.trim()) throw new Error("A commit message is required");
		if (!paths || paths.length === 0) throw new Error("No files selected to commit");
		await git("add", "--", ...paths);
		await git("commit", "-m", message.trim());
		const { stdout } = await git("log", "-1", "--format=%h %s");
		return { committed: stdout.trim(), state: await gitState() };
	},

	"POST /api/git/fetch": async () => {
		await git("fetch", "--prune");
		lastFetch = Date.now();
		return { state: await gitState() };
	},

	"POST /api/git/pull": async () => {
		// --rebase keeps this additive workflow linear instead of producing a
		// merge commit per sync; --autostash protects a half-written entry.
		const { stdout, stderr } = await git("pull", "--rebase", "--autostash");
		lastFetch = Date.now();
		return { output: `${stdout}${stderr}`.trim(), state: await gitState() };
	},

	"POST /api/git/push": async () => {
		const { stdout, stderr } = await git("push");
		return { output: `${stdout}${stderr}`.trim(), state: await gitState() };
	},
};

function send(res, status, payload) {
	const body = JSON.stringify(payload);
	res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
	res.end(body);
}

const server = createServer(async (req, res) => {
	const url = new URL(req.url, `http://localhost:${PORT}`);
	const route = `${req.method} ${url.pathname}`;

	const isApi = url.pathname.startsWith("/api/");
	const refusal = rejectRequest(req, isApi);
	if (refusal) return send(res, 403, { error: refusal });

	if (route === "GET /" || route === "GET /index.html") {
		const html = await readFile(join(STUDIO_DIR, "index.html"), "utf8");
		res.writeHead(200, {
			"content-type": "text/html; charset=utf-8",
			"cache-control": "no-store",
			// The page is the only thing that ever learns the token.
			"referrer-policy": "no-referrer",
		});
		res.end(html.replace("__STUDIO_TOKEN__", SESSION_TOKEN));
		return;
	}

	const handler = ROUTES[route];
	if (!handler) return send(res, 404, { error: "Not found" });

	try {
		let payload = {};
		if (req.method === "POST") {
			const chunks = [];
			for await (const chunk of req) chunks.push(chunk);
			payload = chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {};
		}
		send(res, 200, await handler(payload));
	} catch (error) {
		// git failures carry their detail on stderr; surface that rather than the generic message.
		const detail = `${error.stderr || ""}`.trim() || error.message;
		send(res, 400, { error: detail });
	}
});

server.listen(PORT, "127.0.0.1", () => {
	console.log(`\n  Site Studio  →  http://localhost:${PORT}\n`);
	console.log(`  repo: ${REPO}`);
	console.log(`  press Control-C to stop\n`);
});
