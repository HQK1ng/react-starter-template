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
