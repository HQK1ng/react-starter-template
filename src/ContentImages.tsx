import { useEffect, useState } from "react";
import type { NoteImage } from "./content";

export default function ContentImages({ id }: { id: string }) {
	const [images, setImages] = useState<NoteImage[]>([]);
	const [failed, setFailed] = useState(false);

	useEffect(() => {
		let active = true;
		fetch(`/api/content/${encodeURIComponent(id)}/images`)
			.then((response) => {
				if (!response.ok) throw new Error("读取失败");
				return response.json() as Promise<NoteImage[]>;
			})
			.then((data) => { if (active) setImages(data); })
			.catch(() => { if (active) setFailed(true); });
		return () => { active = false; };
	}, [id]);

	if (failed) return <p className="content-list-status">暂时无法读取图片，请刷新后重试</p>;
	if (!images.length) return null;
	return <div className="note-extras">
		<div className="note-image-gallery">
			{images.map((image) => <img key={image.id} src={`/api/content/${encodeURIComponent(id)}/images/${image.id}`} alt={image.filename} loading="lazy" />)}
		</div>
	</div>;
}
