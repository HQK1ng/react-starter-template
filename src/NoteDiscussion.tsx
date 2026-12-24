import { useEffect, useState, type FormEvent } from "react";
import type { NoteComment, NoteExtras, NoteImage } from "./content";

export default function NoteDiscussion({ id }: { id: string }) {
	const [images, setImages] = useState<NoteImage[]>([]);
	const [comments, setComments] = useState<NoteComment[]>([]);
	const [name, setName] = useState("");
	const [body, setBody] = useState("");
	const [message, setMessage] = useState("");
	const [loading, setLoading] = useState(true);
	const [sending, setSending] = useState(false);

	useEffect(() => {
		let active = true;
		fetch(`/api/notes/${encodeURIComponent(id)}`)
			.then((response) => {
				if (!response.ok) throw new Error("读取失败");
				return response.json() as Promise<NoteExtras>;
			})
			.then((data) => {
				if (active) {
					setImages(data.images);
					setComments(data.comments);
				}
			})
			.catch(() => { if (active) setMessage("暂时无法读取图片和留言，请刷新后重试。"); })
			.finally(() => { if (active) setLoading(false); });
		return () => { active = false; };
	}, [id]);

	async function submitComment(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!body.trim()) return;
		setSending(true);
		setMessage("");
		try {
			const response = await fetch(`/api/notes/${encodeURIComponent(id)}/comments`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ name, body }),
			});
			const data = await response.json() as NoteComment & { error?: string };
			if (!response.ok) throw new Error(data.error || "留言失败，请重试。");
			setComments((previous) => [data, ...previous]);
			setBody("");
			setMessage("留言已发表");
		} catch (error) {
			setMessage(error instanceof Error ? error.message : "连接失败，请重试。");
		} finally {
			setSending(false);
		}
	}

	return (
		<div className="note-extras">
			{images.length > 0 && <div className="note-image-gallery">
				{images.map((image) => <img key={image.id} src={`/api/notes/${encodeURIComponent(id)}/images/${image.id}`} alt={image.filename} loading="lazy" />)}
			</div>}
			<section className="note-discussion" aria-labelledby="discussion-title">
				<p className="eyebrow"><span className="section-index section-index--dark">03</span> COMMENTS</p>
				<h2 id="discussion-title">留言区</h2>
				<form className="note-comment-form" onSubmit={submitComment}>
					<label htmlFor="comment-name">昵称（可选）</label>
					<input id="comment-name" maxLength={40} value={name} onChange={(event) => setName(event.target.value)} placeholder="访客" />
					<label htmlFor="comment-body">写下你的留言</label>
					<textarea id="comment-body" maxLength={1000} value={body} onChange={(event) => setBody(event.target.value)} required placeholder="说点什么吧" />
					<button type="submit" disabled={sending || !body.trim()}>{sending ? "正在发表…" : "发表留言"}</button>
				</form>
				{message && <p className="note-comment-message" role="status">{message}</p>}
				{loading ? <p className="note-comment-empty">正在加载留言</p> : comments.length ? <div className="note-comment-list">
					{comments.map((comment) => <article key={comment.id}>
						<div><b>{comment.name}</b><time dateTime={new Date(comment.created_at * 1000).toISOString()}>{new Date(comment.created_at * 1000).toLocaleDateString("zh-CN")}</time></div>
						<p>{comment.body}</p>
					</article>)}
				</div> : <p className="note-comment-empty">还没有留言，来写第一条吧</p>}
			</section>
		</div>
	);
}
