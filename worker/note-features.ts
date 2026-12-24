const noteIdPattern = "[0-9a-f-]{36}";
const imageTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const maxImageBytes = 1024 * 1024;

function reply(data: unknown, status = 200): Response {
	return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

async function isNote(db: D1Database, id: string): Promise<boolean> {
	return !!await db.prepare("SELECT id FROM content WHERE id = ?1 AND kind = 'note'").bind(id).first();
}

async function isContent(db: D1Database, id: string): Promise<boolean> {
	return !!await db.prepare("SELECT id FROM content WHERE id = ?1").bind(id).first();
}

export async function handlePublicNote(request: Request, db: D1Database, path: string): Promise<Response | null> {
	const imageMatch = path.match(new RegExp(`^/api/(notes|content)/(${noteIdPattern})/images/(${noteIdPattern})$`, "i"));
	if (imageMatch && request.method === "GET") {
		const image = await db.prepare(`
			SELECT i.media_type, i.data_base64 FROM note_images i
			JOIN content c ON c.id = i.note_id
			WHERE i.note_id = ?1 AND i.id = ?2 AND (?3 = 'content' OR c.kind = 'note')
		`).bind(imageMatch[2], imageMatch[3], imageMatch[1].toLowerCase()).first<{ media_type: string; data_base64: string }>();
		if (!image) return reply({ error: "找不到图片。" }, 404);
		const bytes = Uint8Array.from(atob(image.data_base64), (char) => char.charCodeAt(0));
		return new Response(bytes, { headers: { "Content-Type": image.media_type, "Cache-Control": "public, max-age=3600" } });
	}

	const imagesMatch = path.match(new RegExp(`^/api/content/(${noteIdPattern})/images$`, "i"));
	if (imagesMatch && request.method === "GET") {
		if (!await isContent(db, imagesMatch[1])) return reply({ error: "找不到这条内容。" }, 404);
		const images = await db.prepare("SELECT id, filename FROM note_images WHERE note_id = ?1 ORDER BY created_at, id").bind(imagesMatch[1]).all();
		return reply(images.results);
	}

	const match = path.match(new RegExp(`^/api/notes/(${noteIdPattern})(/comments)?$`, "i"));
	if (!match) return null;
	const id = match[1];
	if (!await isNote(db, id)) return reply({ error: "找不到这条随想。" }, 404);
	if (!match[2] && request.method === "GET") {
		const [images, comments] = await Promise.all([
			db.prepare("SELECT id, filename FROM note_images WHERE note_id = ?1 ORDER BY created_at, id").bind(id).all(),
			db.prepare("SELECT id, name, body, created_at FROM note_comments WHERE note_id = ?1 ORDER BY created_at DESC, id DESC LIMIT 200").bind(id).all(),
		]);
		return reply({ images: images.results, comments: comments.results });
	}
	if (match[2] && request.method === "POST") {
		let input: Record<string, unknown>;
		try {
			input = await request.json() as Record<string, unknown>;
		} catch {
			return reply({ error: "留言格式不正确。" }, 400);
		}
		const name = typeof input?.name === "string" ? input.name.trim() || "访客" : "访客";
		const body = typeof input?.body === "string" ? input.body.trim() : "";
		if (name.length > 40 || !body || body.length > 1000) return reply({ error: "请填写留言，昵称最多 40 字，留言最多 1000 字。" }, 400);
		const comment = { id: crypto.randomUUID(), name, body, created_at: Math.floor(Date.now() / 1000) };
		await db.prepare("INSERT INTO note_comments (id, note_id, name, body, created_at) VALUES (?1, ?2, ?3, ?4, ?5)")
			.bind(comment.id, id, name, body, comment.created_at).run();
		return reply(comment, 201);
	}
	return reply({ error: "不支持这个操作。" }, 405);
}

export async function handleAdminNote(request: Request, db: D1Database, path: string): Promise<Response | null> {
	const match = path.match(new RegExp(`^/api/admin/(notes|content)/(${noteIdPattern})/(images|comments)(?:/(${noteIdPattern}))?$`, "i"));
	if (!match) return null;
	const [, section, noteId, collection, entryId] = match;
	const exists = collection === "comments" || section === "notes" ? await isNote(db, noteId) : await isContent(db, noteId);
	if (!exists) return reply({ error: "找不到这条内容。" }, 404);
	if (collection === "comments" && section !== "notes") return reply({ error: "只有随想支持留言。" }, 404);
	if (collection === "images" && !entryId && request.method === "POST") {
		let file: string | File | null;
		try {
			file = (await request.formData()).get("image");
		} catch {
			return reply({ error: "图片上传格式不正确。" }, 400);
		}
		if (!(file instanceof File) || !imageTypes.has(file.type) || !file.size || file.size > maxImageBytes) {
			return reply({ error: "请选择不超过 1 MB 的 JPG、PNG、WebP 或 GIF 图片。" }, 400);
		}
		const count = await db.prepare("SELECT COUNT(*) AS total FROM note_images WHERE note_id = ?1").bind(noteId).first<{ total: number }>();
		if ((count?.total ?? 0) >= 4) return reply({ error: "每条内容最多上传 4 张图片。" }, 400);
		const bytes = new Uint8Array(await file.arrayBuffer());
		let binary = "";
		for (const byte of bytes) binary += String.fromCharCode(byte);
		const image = { id: crypto.randomUUID(), filename: file.name.slice(0, 120) || "图片" };
		await db.prepare("INSERT INTO note_images (id, note_id, filename, media_type, data_base64, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)")
			.bind(image.id, noteId, image.filename, file.type, btoa(binary), Math.floor(Date.now() / 1000)).run();
		return reply(image, 201);
	}
	if (entryId && request.method === "DELETE") {
		const statement = collection === "images"
			? "DELETE FROM note_images WHERE note_id = ?1 AND id = ?2"
			: "DELETE FROM note_comments WHERE note_id = ?1 AND id = ?2";
		const result = await db.prepare(statement).bind(noteId, entryId).run();
		return result.meta.changes ? reply({ ok: true }) : reply({ error: "内容不存在。" }, 404);
	}
	return reply({ error: "不支持这个操作。" }, 405);
}
