export type ContentKind = "game" | "project" | "note";

export interface ContentItem {
	id: string;
	kind: ContentKind;
	title: string;
	summary: string;
	url: string;
	created_at: number;
	updated_at: number;
}

export const contentKindLabels: Record<ContentKind, string> = {
	game: "小游戏",
	project: "小项目",
	note: "随想",
};

export interface NoteImage {
	id: string;
	filename: string;
}

export interface NoteComment {
	id: string;
	name: string;
	body: string;
	created_at: number;
}

export interface NoteExtras {
	images: NoteImage[];
	comments: NoteComment[];
}
