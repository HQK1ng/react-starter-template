import { useEffect, useState, type FormEvent } from "react";
import { contentKindLabels, type ContentItem, type ContentKind, type NoteComment, type NoteImage, type NoteExtras } from "./content";
import "./Admin.css";

interface EditorValues {
	kind: ContentKind;
	title: string;
	summary: string;
	url: string;
}

const emptyEditor: EditorValues = { kind: "game", title: "", summary: "", url: "" };

async function responseData(response: Response): Promise<Record<string, unknown>> {
	try {
		const text = await response.text();
		const data = JSON.parse(text) as unknown;
		return data && typeof data === "object" ? data as Record<string, unknown> : {};
	} catch {
		return { error: `后台接口返回非 JSON 响应（HTTP ${response.status}），请检查后端接口部署和路由。` };
	}
}

function Admin() {
	const [items, setItems] = useState<ContentItem[]>([]);
	const [authenticated, setAuthenticated] = useState(false);
	const [configured, setConfigured] = useState(true);
	const [password, setPassword] = useState("");
	const [message, setMessage] = useState("");
	const [busy, setBusy] = useState(false);
	const [editingId, setEditingId] = useState<string | null>(null);
	const [editor, setEditor] = useState<EditorValues>(emptyEditor);
	const [pendingImages, setPendingImages] = useState<File[]>([]);
	const [existingImages, setExistingImages] = useState<NoteImage[]>([]);
	const [removedImages, setRemovedImages] = useState<string[]>([]);
	const [comments, setComments] = useState<NoteComment[]>([]);

	async function loadItems() {
		try {
			const response = await fetch("/api/admin/content", { credentials: "same-origin" });
			const data = await responseData(response);
			if (response.ok) {
				setItems(Array.isArray(data) ? data as ContentItem[] : []);
				setAuthenticated(true);
				setConfigured(true);
				setMessage("");
				return;
			}
			if (response.status === 503) {
				setConfigured(false);
				setMessage(typeof data.error === "string" ? data.error : "管理员后台尚未配置完成。");
			} else if (response.status === 401) {
				setAuthenticated(false);
				setConfigured(true);
			} else {
				setMessage(typeof data.error === "string" ? data.error : "暂时无法读取内容。");
			}
		} catch {
			setMessage("连接失败，请检查网络后重试。");
		}
	}

	useEffect(() => {
		void loadItems();
	}, []);

	useEffect(() => {
		let active = true;
		if (!editingId) return;
		fetch(`/api/content/${editingId}/images`)
			.then((response) => {
				if (!response.ok) throw new Error("读取失败");
				return response.json() as Promise<NoteImage[]>;
			})
			.then((images) => { if (active) setExistingImages(images); })
			.catch(() => { if (active) setMessage("暂时无法读取图片，请稍后重新编辑。"); });
		if (editor.kind === "note") {
			fetch(`/api/notes/${editingId}`)
				.then((response) => {
					if (!response.ok) throw new Error("读取失败");
					return response.json() as Promise<NoteExtras>;
				})
				.then((data) => { if (active) setComments(data.comments); })
				.catch(() => { if (active) setMessage("暂时无法读取留言，请稍后重新编辑。"); });
		}
		return () => { active = false; };
	}, [editingId, editor.kind]);

	async function handleLogin(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setBusy(true);
		setMessage("");
		try {
			const response = await fetch("/api/admin/login", {
				method: "POST",
				credentials: "same-origin",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ password }),
			});
			const data = await responseData(response);
			if (!response.ok) {
				if (response.status === 503) setConfigured(false);
				setMessage(typeof data.error === "string" ? data.error : "登录失败，请重试。");
				return;
			}
			setPassword("");
			await loadItems();
		} catch {
			setMessage("连接失败，请检查网络后重试。");
		} finally {
			setBusy(false);
		}
	}

	async function handleLogout() {
		setBusy(true);
		setMessage("");
		try {
			const response = await fetch("/api/admin/logout", { method: "POST", credentials: "same-origin" });
			const data = await responseData(response);
			if (!response.ok) {
				setMessage(typeof data.error === "string" ? data.error : `退出登录失败（HTTP ${response.status}）。`);
				return;
			}
			setAuthenticated(false);
			setItems([]);
			setEditor(emptyEditor);
			setEditingId(null);
		} catch {
			setMessage("连接失败，退出登录未完成。");
		} finally {
			setBusy(false);
		}
	}

	function startEdit(item: ContentItem) {
		setPendingImages([]);
		setExistingImages([]);
		setRemovedImages([]);
		setComments([]);
		setEditingId(item.id);
		setEditor({ kind: item.kind, title: item.title, summary: item.summary, url: item.url });
		setMessage("");
	}

	function resetEditor() {
		setEditingId(null);
		setEditor(emptyEditor);
		setMessage("");
		setPendingImages([]);
		setExistingImages([]);
		setRemovedImages([]);
		setComments([]);
	}

	function selectImages(files: FileList | null) {
		if (!files) return;
		const incoming = Array.from(files);
		const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif"];
		if (incoming.some((file) => !allowed.includes(file.type) || file.size > 1024 * 1024 || !file.size)) {
			setMessage("请选择不超过 1 MB 的 JPG、PNG、WebP 或 GIF 图片。");
			return;
		}
		if (existingImages.length - removedImages.length + pendingImages.length + incoming.length > 4) {
			setMessage("每条内容最多上传 4 张图片。");
			return;
		}
		setMessage("");
		setPendingImages((previous) => [...previous, ...incoming]);
	}

	async function deleteComment(comment: NoteComment) {
		if (!editingId || !window.confirm("确定删除这条留言吗？")) return;
		setBusy(true);
		try {
			const response = await fetch(`/api/admin/notes/${editingId}/comments/${comment.id}`, { method: "DELETE" });
			const data = await responseData(response);
			if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "删除留言失败。");
			setComments((previous) => previous.filter((entry) => entry.id !== comment.id));
		} catch (error) {
			setMessage(error instanceof Error ? error.message : "删除留言失败。");
		} finally {
			setBusy(false);
		}
	}

	async function saveItem(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setBusy(true);
		setMessage("");
		let savedId = editingId;
		let uploaded = 0;
		try {
			const response = await fetch(editingId ? `/api/admin/content/${editingId}` : "/api/admin/content", {
				method: editingId ? "PUT" : "POST",
				credentials: "same-origin",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(editor),
			});
			const data = await responseData(response);
			if (!response.ok) {
				if (response.status === 401) setAuthenticated(false);
				setMessage(typeof data.error === "string" ? data.error : "保存失败，请重试。");
				return;
			}
			savedId = typeof data.id === "string" ? data.id : savedId;
			if (!savedId) throw new Error("无法读取已保存的内容编号。");
			{
				for (const imageId of removedImages) {
					const removal = await fetch(`/api/admin/content/${savedId}/images/${imageId}`, { method: "DELETE" });
					const result = await responseData(removal);
					if (!removal.ok) throw new Error(typeof result.error === "string" ? result.error : "删除图片失败。");
					setExistingImages((previous) => previous.filter((image) => image.id !== imageId));
					setRemovedImages((previous) => previous.filter((id) => id !== imageId));
				}
				for (const file of pendingImages) {
					const form = new FormData();
					form.append("image", file);
					const upload = await fetch(`/api/admin/content/${savedId}/images`, { method: "POST", body: form });
					const result = await responseData(upload);
					if (!upload.ok) throw new Error(typeof result.error === "string" ? result.error : "图片上传失败。");
					if (typeof result.id === "string" && typeof result.filename === "string") {
						const image = { id: result.id, filename: result.filename };
						setExistingImages((previous) => [...previous, image]);
					}
					uploaded += 1;
				}
			}
			resetEditor();
			await loadItems();
		} catch (error) {
			if (savedId) {
				setEditingId(savedId);
				setPendingImages((previous) => previous.slice(uploaded));
				await loadItems();
			}
			setMessage(error instanceof Error ? `保存未全部完成，${error.message}` : "保存未全部完成，请检查网络后重试。");
		} finally {
			setBusy(false);
		}
	}

	async function deleteItem(item: ContentItem) {
		if (!window.confirm(`确定删除「${item.title}」吗？`)) return;
		setBusy(true);
		setMessage("");
		try {
			const response = await fetch(`/api/admin/content/${item.id}`, {
				method: "DELETE",
				credentials: "same-origin",
			});
			const data = await responseData(response);
			if (!response.ok) {
				if (response.status === 401) setAuthenticated(false);
				setMessage(typeof data.error === "string" ? data.error : "删除失败，请重试。");
				return;
			}
			if (editingId === item.id) resetEditor();
			await loadItems();
		} catch {
			setMessage("连接失败，请检查网络后重试。");
		} finally {
			setBusy(false);
		}
	}

	return (
		<div className="admin-shell">
			<header className="admin-topbar">
				<a className="admin-brand" href="/">HQZero<span>.</span><small>ADMIN</small></a>
				<a className="admin-back" href="/">返回网站 ↗</a>
			</header>

			<main className="admin-main">
				{!configured ? (
					<section className="admin-card admin-setup-card">
						<p className="admin-kicker">ONE-TIME SETUP</p>
						<h1>后台还差一点配置</h1>
						<p>{message || "请在 Cloudflare 中绑定内容数据库，并设置管理员密码。"}</p>
						<div className="admin-setup-steps">
							<div><b>01</b><span>在 D1 创建 <code>hqzero-content</code> 数据库并绑定变量名 <code>DB</code></span></div>
							<div><b>02</b><span>在 Worker 变量和机密中新增 <code>ADMIN_PASSWORD</code> 机密</span></div>
							<div><b>03</b><span>在 D1 SQL 控制台执行项目里的 <code>migrations/0001_create_site_content.sql</code></span></div>
						</div>
						<p className="admin-setup-note">设置好后重新部署，再访问此页面登录。管理员密码只填在 Cloudflare 机密里，不要发到聊天或写进代码。</p>
					</section>
				) : !authenticated ? (
					<section className="admin-card admin-login-card">
						<div className="admin-mark">HQ</div>
						<p className="admin-kicker">PRIVATE WORKSPACE</p>
						<h1>管理员登录</h1>
						<p className="admin-lede">登录后可以管理主页上的小游戏、小项目和随想。</p>
						<form onSubmit={handleLogin} className="admin-form">
							<label htmlFor="admin-password">管理员密码</label>
							<input id="admin-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
							{message && <p className="admin-message" role="alert">{message}</p>}
							<button className="admin-primary-button" type="submit" disabled={busy}>{busy ? "正在登录…" : "登录管理后台"}</button>
						</form>
					</section>
				) : (
					<>
						<div className="admin-heading-row">
							<div><p className="admin-kicker">YOUR LITTLE CORNER</p><h1>内容管理</h1><p>新增或编辑后，内容会同步显示在主页。</p></div>
							<button className="admin-quiet-button" type="button" onClick={handleLogout} disabled={busy}>退出登录</button>
						</div>
						<div className="admin-layout">
							<section className="admin-card admin-editor-card">
								<div className="admin-card-heading"><div><p className="admin-kicker">EDITOR</p><h2>{editingId ? "编辑内容" : "添加内容"}</h2></div>{editingId && <button className="admin-quiet-button" type="button" onClick={resetEditor}>取消编辑</button>}</div>
								<form onSubmit={saveItem} className="admin-form">
									<label htmlFor="content-kind">内容类型</label>
									<select id="content-kind" value={editor.kind} onChange={(event) => setEditor({ ...editor, kind: event.target.value as ContentKind })}>
										<option value="game">小游戏</option><option value="project">小项目</option><option value="note">随想</option>
									</select>
									<label htmlFor="content-title">标题</label>
									<input id="content-title" maxLength={120} value={editor.title} onChange={(event) => setEditor({ ...editor, title: event.target.value })} required />
									<label htmlFor="content-summary">介绍或正文</label>
									<textarea id="content-summary" rows={5} maxLength={4000} value={editor.summary} onChange={(event) => setEditor({ ...editor, summary: event.target.value })} placeholder="写几句话介绍这个内容" />
									<label htmlFor="content-url">作品链接（可选）</label>
									<input id="content-url" type="url" maxLength={500} value={editor.url} onChange={(event) => setEditor({ ...editor, url: event.target.value })} placeholder="https://…" />
									<>
										<label htmlFor="content-images">{contentKindLabels[editor.kind]}图片（可选）</label>
										<input id="content-images" type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple onChange={(event) => { selectImages(event.target.files); event.target.value = ""; }} />
										<small className="admin-field-hint">最多 4 张，每张不超过 1 MB，支持 JPG、PNG、WebP 和 GIF</small>
										<div className="admin-image-list">
											{existingImages.filter((image) => !removedImages.includes(image.id)).map((image) => <div key={image.id}>
												<img src={`/api/content/${editingId}/images/${image.id}`} alt="" />
												<span>{image.filename}</span><button type="button" onClick={() => setRemovedImages((previous) => [...previous, image.id])}>移除</button>
											</div>)}
											{pendingImages.map((file, index) => <div key={`${file.name}-${index}`}>
												<span>{file.name}（待上传）</span><button type="button" onClick={() => setPendingImages((previous) => previous.filter((_, position) => position !== index))}>移除</button>
											</div>)}
										</div>
									</>
									{message && <p className="admin-message" role="alert">{message}</p>}
									<button className="admin-primary-button" type="submit" disabled={busy}>{busy ? "正在保存…" : editingId ? "保存修改" : "发布到主页"}</button>
								</form>
								{editingId && editor.kind === "note" && <div className="admin-comments">
									<h3>这条随想的留言</h3>
									{comments.length ? comments.map((comment) => <div key={comment.id}>
										<p><b>{comment.name}</b> · {new Date(comment.created_at * 1000).toLocaleDateString("zh-CN")}</p>
										<p>{comment.body}</p><button type="button" disabled={busy} onClick={() => void deleteComment(comment)}>删除留言</button>
									</div>) : <p>还没有留言</p>}
								</div>}
							</section>

							<section className="admin-card admin-list-card">
								<div className="admin-card-heading"><div><p className="admin-kicker">PUBLISHED</p><h2>已发布内容 <span>{items.length}</span></h2></div></div>
								{items.length === 0 ? <div className="admin-empty"><span className="admin-empty-mark" aria-hidden="true" /><p>还没有发布内容</p><small>从左侧表单添加第一条吧。</small></div> : (
									<div className="admin-item-list">
										{items.map((item) => (
											<article className="admin-item" key={item.id}>
												<div className="admin-item-copy"><span className={`admin-tag admin-tag--${item.kind}`}>{contentKindLabels[item.kind]}</span><h3>{item.title}</h3><p>{item.summary || "没有填写介绍"}</p>{item.url && <a href={item.url} target="_blank" rel="noreferrer">打开链接 ↗</a>}</div>
												<div className="admin-item-actions"><button type="button" onClick={() => startEdit(item)} disabled={busy}>编辑</button><button type="button" className="admin-delete-button" onClick={() => void deleteItem(item)} disabled={busy}>删除</button></div>
											</article>
										))}
									</div>
								)}
							</section>
						</div>
					</>
				)}
			</main>
			<footer className="admin-footer">HQZero · 管理后台</footer>
		</div>
	);
}

export default Admin;
