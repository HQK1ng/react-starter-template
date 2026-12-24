import { handleAdminNote, handlePublicNote } from "./note-features.js";

type ContentKind = "game" | "project" | "note";

interface ContentRecord {
	id: string;
	kind: ContentKind;
	title: string;
	summary: string;
	url: string;
	created_at: number;
	updated_at: number;
}

interface ContentInput {
	kind: ContentKind;
	title: string;
	summary: string;
	url: string;
}

export interface AdminEnv {
	DB?: D1Database;
	ADMIN_PASSWORD?: string;
}

const SESSION_COOKIE = "hqzero_admin";
const SESSION_SECONDS = 12 * 60 * 60;
const LOGIN_WINDOW_SECONDS = 15 * 60;
const LOGIN_LIMIT = 8;
const encoder = new TextEncoder();

function json(data: unknown, status = 200, headers?: HeadersInit): Response {
	const responseHeaders = new Headers(headers);
	responseHeaders.set("Content-Type", "application/json; charset=utf-8");
	responseHeaders.set("Cache-Control", "no-store");
	responseHeaders.set("X-Content-Type-Options", "nosniff");
	return Response.json(data, { status, headers: responseHeaders });
}

function sameOrigin(request: Request): boolean {
	return request.headers.get("Origin") === new URL(request.url).origin;
}

function getCookie(request: Request, name: string): string | undefined {
	const cookie = request.headers.get("Cookie");
	if (!cookie) return undefined;
	for (const part of cookie.split(";")) {
		const [key, ...value] = part.trim().split("=");
		if (key === name) return value.join("=");
	}
	return undefined;
}

function toBase64Url(bytes: Uint8Array): string {
	let binary = "";
	for (const byte of bytes) binary += String.fromCharCode(byte);
	return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function fromBase64Url(value: string): Uint8Array | null {
	try {
		const normalized = value.replaceAll("-", "+").replaceAll("_", "/");
		const binary = atob(normalized + "=".repeat((4 - (normalized.length % 4)) % 4));
		return Uint8Array.from(binary, (char) => char.charCodeAt(0));
	} catch {
		return null;
	}
}

async function sessionKey(secret: string): Promise<CryptoKey> {
	const digest = await crypto.subtle.digest("SHA-256", encoder.encode(secret));
	return crypto.subtle.importKey("raw", digest, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

async function createSession(secret: string): Promise<string> {
	const expiresAt = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
	const payload = `${expiresAt}.${crypto.randomUUID()}`;
	const key = await sessionKey(secret);
	const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(payload));
	return `${toBase64Url(encoder.encode(payload))}.${toBase64Url(new Uint8Array(signature))}`;
}

async function hasValidSession(request: Request, secret: string): Promise<boolean> {
	const token = getCookie(request, SESSION_COOKIE);
	if (!token) return false;
	const [encodedPayload, encodedSignature, extra] = token.split(".");
	if (!encodedPayload || !encodedSignature || extra) return false;
	const payloadBytes = fromBase64Url(encodedPayload);
	const signature = fromBase64Url(encodedSignature);
	if (!payloadBytes || !signature) return false;
	const payload = new TextDecoder().decode(payloadBytes);
	const expiresAt = Number(payload.split(".", 1)[0]);
	if (!Number.isInteger(expiresAt) || expiresAt <= Math.floor(Date.now() / 1000)) return false;
	const key = await sessionKey(secret);
	return crypto.subtle.verify("HMAC", key, signature, encoder.encode(payload));
}

function cookieHeader(value: string, maxAge: number): string {
	return `${SESSION_COOKIE}=${value}; Path=/api/admin; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict`;
}

async function sha256Hex(value: string): Promise<string> {
	const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
	return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function validContent(input: unknown): ContentInput | null {
	if (!input || typeof input !== "object") return null;
	const value = input as Record<string, unknown>;
	const kind = value.kind;
	const title = typeof value.title === "string" ? value.title.trim() : "";
	const summary = typeof value.summary === "string" ? value.summary.trim() : "";
	const url = typeof value.url === "string" ? value.url.trim() : "";
	if (kind !== "game" && kind !== "project" && kind !== "note") return null;
	if (!title || title.length > 120 || summary.length > 4000 || url.length > 500) return null;
	if (url) {
		try {
			const parsed = new URL(url);
			if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
		} catch {
			return null;
		}
	}
	return { kind, title, summary, url };
}

async function readJson(request: Request): Promise<unknown> {
	const length = Number(request.headers.get("Content-Length") ?? 0);
	if (length > 12_000) throw new Error("请求内容太大。");
	return request.json();
}

async function handleLogin(request: Request, env: AdminEnv): Promise<Response> {
	if (!sameOrigin(request)) return json({ error: "请求来源无效。" }, 403);
	if (!env.DB || !env.ADMIN_PASSWORD) {
		return json({ error: "管理员后台还没配置数据库或管理员密码。" }, 503);
	}

	let input: unknown;
	try {
		input = await readJson(request);
	} catch {
		return json({ error: "登录信息格式不正确。" }, 400);
	}
	const password = input && typeof input === "object" ? (input as Record<string, unknown>).password : undefined;
	if (typeof password !== "string" || password.length > 256) return json({ error: "密码不正确。" }, 401);

	const now = Math.floor(Date.now() / 1000);
	const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
	const ipHash = await sha256Hex(`${env.ADMIN_PASSWORD}\n${ip}`);
	const attempts = await env.DB.prepare("SELECT window_started_at, attempts FROM admin_attempts WHERE ip_hash = ?1")
		.bind(ipHash)
		.first<{ window_started_at: number; attempts: number }>();
	if (attempts && now - attempts.window_started_at < LOGIN_WINDOW_SECONDS && attempts.attempts >= LOGIN_LIMIT) {
		return json({ error: "尝试次数过多，请 15 分钟后再试。" }, 429);
	}

	const inputHash = await crypto.subtle.digest("SHA-256", encoder.encode(password));
	const expectedHash = await crypto.subtle.digest("SHA-256", encoder.encode(env.ADMIN_PASSWORD));
	const inputBytes = new Uint8Array(inputHash);
	const expectedBytes = new Uint8Array(expectedHash);
	let mismatch = 0;
	for (let index = 0; index < expectedBytes.length; index += 1) mismatch |= inputBytes[index] ^ expectedBytes[index];

	if (mismatch !== 0) {
		await env.DB.prepare(`
			INSERT INTO admin_attempts (ip_hash, window_started_at, attempts)
			VALUES (?1, ?2, 1)
			ON CONFLICT(ip_hash) DO UPDATE SET
				window_started_at = CASE WHEN admin_attempts.window_started_at < ?2 - ?3 THEN ?2 ELSE admin_attempts.window_started_at END,
				attempts = CASE WHEN admin_attempts.window_started_at < ?2 - ?3 THEN 1 ELSE admin_attempts.attempts + 1 END
		`)
			.bind(ipHash, now, LOGIN_WINDOW_SECONDS)
			.run();
		return json({ error: "密码不正确。" }, 401);
	}

	await env.DB.prepare("DELETE FROM admin_attempts WHERE ip_hash = ?1").bind(ipHash).run();
	const token = await createSession(env.ADMIN_PASSWORD);
	return json({ ok: true }, 200, { "Set-Cookie": cookieHeader(token, SESSION_SECONDS) });
}

async function handleAdminApi(request: Request, env: AdminEnv, url: URL): Promise<Response> {
	if (url.pathname === "/api/admin/login" && request.method === "POST") return handleLogin(request, env);

	if (url.pathname === "/api/admin/logout" && request.method === "POST") {
		if (!sameOrigin(request)) return json({ error: "请求来源无效。" }, 403);
		return json({ ok: true }, 200, { "Set-Cookie": cookieHeader("", 0) });
	}

	if (!env.DB || !env.ADMIN_PASSWORD) {
		return json({ error: "管理员后台还没配置数据库或管理员密码。" }, 503);
	}
	if (!(await hasValidSession(request, env.ADMIN_PASSWORD))) return json({ error: "请先登录。" }, 401);
	if (request.method !== "GET" && !sameOrigin(request)) return json({ error: "请求来源无效。" }, 403);

	const noteResponse = await handleAdminNote(request, env.DB, url.pathname);
	if (noteResponse) return noteResponse;

	if (url.pathname === "/api/admin/content" && request.method === "GET") {
		const result = await env.DB.prepare("SELECT * FROM content ORDER BY updated_at DESC, created_at DESC").all<ContentRecord>();
		return json(result.results);
	}

	if (url.pathname === "/api/admin/content" && request.method === "POST") {
		let input: unknown;
		try {
			input = await readJson(request);
		} catch {
			return json({ error: "内容格式不正确。" }, 400);
		}
		const content = validContent(input);
		if (!content) return json({ error: "请填写标题，并检查内容和链接格式。" }, 400);
		const now = Math.floor(Date.now() / 1000);
		const item: ContentRecord = { id: crypto.randomUUID(), ...content, created_at: now, updated_at: now };
		await env.DB.prepare(`
			INSERT INTO content (id, kind, title, summary, url, created_at, updated_at)
			VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
		`).bind(item.id, item.kind, item.title, item.summary, item.url, item.created_at, item.updated_at).run();
		return json(item, 201);
	}

	const itemMatch = url.pathname.match(/^\/api\/admin\/content\/([0-9a-f-]{36})$/i);
	if (itemMatch && request.method === "PUT") {
		let input: unknown;
		try {
			input = await readJson(request);
		} catch {
			return json({ error: "内容格式不正确。" }, 400);
		}
		const content = validContent(input);
		if (!content) return json({ error: "请填写标题，并检查内容和链接格式。" }, 400);
		const updatedAt = Math.floor(Date.now() / 1000);
		const result = await env.DB.prepare(`
			UPDATE content SET kind = ?1, title = ?2, summary = ?3, url = ?4, updated_at = ?5
			WHERE id = ?6
		`).bind(content.kind, content.title, content.summary, content.url, updatedAt, itemMatch[1]).run();
		if (!result.meta.changes) return json({ error: "这条内容不存在。" }, 404);
		return json({ id: itemMatch[1], ...content, updated_at: updatedAt });
	}

	if (itemMatch && request.method === "DELETE") {
		const result = await env.DB.prepare("DELETE FROM content WHERE id = ?1").bind(itemMatch[1]).run();
		if (!result.meta.changes) return json({ error: "这条内容不存在。" }, 404);
		return json({ ok: true });
	}

	return json({ error: "找不到这个管理接口。" }, 404);
}

export async function handleApiRequest(request: Request, env: AdminEnv): Promise<Response> {
	try {
		const url = new URL(request.url);
		if (url.pathname.startsWith("/api/notes/") || url.pathname.startsWith("/api/content/")) {
			if (!env.DB) return json({ error: "数据库尚未配置。" }, 503);
			const response = await handlePublicNote(request, env.DB, url.pathname);
			if (response) return response;
		}
		if (url.pathname === "/api/content" && request.method === "GET") {
			if (!env.DB) return json([]);
			const result = await env.DB.prepare("SELECT * FROM content ORDER BY updated_at DESC, created_at DESC").all<ContentRecord>();
			return json(result.results);
		}
		if (url.pathname.startsWith("/api/admin/")) return await handleAdminApi(request, env, url);
		return new Response(null, { status: 404 });
	} catch (error) {
		console.error("HQZero admin API error", error);
		return json({ error: "数据库还没初始化完成，请检查 D1 绑定并执行数据库初始化 SQL。" }, 503);
	}
}

export default {
	fetch: handleApiRequest,
} satisfies ExportedHandler<AdminEnv>;

