import "./App.css";
import { useEffect, useState } from "react";
import Admin from "./Admin";
import NoteDiscussion from "./NoteDiscussion";
import ContentImages from "./ContentImages";
import { contentKindLabels, type ContentItem } from "./content";

const topics = [
	{
		number: "01",
		label: "小游戏",
		title: "能玩的灵感",
		body: "我做的小游戏和试玩入口会放在这里，记录一个想法变成可玩作品的过程",
		className: "topic-card--game",
		icon: "↗",
	},
	{
		number: "02",
		label: "小项目",
		title: "边做边学的小实验",
		body: "收录我做过的小工具、网页和其他有趣尝试，慢慢补上介绍与链接",
		className: "topic-card--project",
		icon: "↗",
	},
];

function App() {
	const path = window.location.pathname.replace(/\/+$/, "") || "/";
	if (path === "/admin") return <Admin />;
	if (path === "/notes") return <ContentListPage kind="note" />;
	if (path === "/games") return <ContentListPage kind="game" />;
	if (path === "/projects") return <ContentListPage kind="project" />;
	if (path === "/works") return <ContentListPage kind="works" />;
	const contentMatch = path.match(/^\/(notes|works)\/([^/]+)$/);
	if (contentMatch) return <ContentPage id={decodeURIComponent(contentMatch[2])} section={contentMatch[1] === "notes" ? "notes" : "works"} />;
	return <HomePage />;
}

function ContentPage({ id, section }: { id: string; section: "notes" | "works" }) {
	const [item, setItem] = useState<ContentItem | null>(null);
	const [loading, setLoading] = useState(true);
	const [failed, setFailed] = useState(false);

	useEffect(() => {
		let active = true;
		fetch("/api/content")
			.then((response) => response.ok ? response.json() as Promise<ContentItem[]> : Promise.reject(new Error("Unable to load note")))
			.then((items) => {
				if (!active) return;
				const found = items.find((contentItem) => contentItem.id === id
					&& (section === "notes" ? contentItem.kind === "note" : contentItem.kind !== "note"));
				setItem(found ?? null);
			})
			.catch(() => { if (active) setFailed(true); })
			.finally(() => { if (active) setLoading(false); });
		return () => { active = false; };
	}, [id, section]);

	const collectionHref = section === "notes"
		? "/notes"
		: item?.kind === "game" ? "/games" : item?.kind === "project" ? "/projects" : "/works";
	const collectionLabel = section === "notes"
		? "所有随想"
		: item?.kind === "game" ? "所有小游戏" : item?.kind === "project" ? "所有小项目" : "所有作品";
	const eyebrowLabel = section === "notes" ? "SMALL NOTES" : "SELECTED WORK";

	return (
		<div className="site-shell note-detail-shell">
			<header className="site-header">
				<a className="brand" href="/" aria-label="HQZero 首页">
					<span className="brand-mark">HQ</span>
					<span className="brand-name">HQZero<span className="brand-dot">.</span></span>
				</a>
				<a className="header-link" href="/">回到主页 <span aria-hidden="true">↗</span></a>
			</header>
			<main className="note-detail-main">
				<a className="note-detail-back" href={collectionHref}>← {collectionLabel}</a>
				<article className="note-detail-card">
					<p className="eyebrow"><span className="section-index section-index--dark">{section === "notes" ? "02" : "01"}</span> {eyebrowLabel}</p>
					{loading ? <p className="note-detail-status">正在打开内容</p> : failed ? <p className="note-detail-status">暂时无法读取内容，稍后再试</p> : item ? (
						<>
							<h1>{item.title}</h1>
							<p className="note-detail-body">{item.summary || (section === "notes" ? "这条随想还没有补充正文" : "这个作品还没有介绍")}</p>
							{item.url && <a className="note-detail-link" href={item.url} target="_blank" rel="noreferrer">{section === "notes" ? "打开相关链接" : "打开作品"} ↗</a>}
						</>
					) : <p className="note-detail-status">没有找到这条内容</p>}
				</article>
				{section === "notes" && item && <NoteDiscussion key={item.id} id={item.id} />}
				{section === "works" && item && <ContentImages key={item.id} id={item.id} />}
			</main>
			<footer className="site-footer">
				<a className="footer-brand" href="/">HQZero<span>.</span></a>
				<p>记录想法，也记录生活<span>© 2026 HQZero</span></p>
				<a className="back-top" href={collectionHref}>回到{collectionLabel} ↑</a>
			</footer>
		</div>
	);
}

function ContentListPage({ kind }: { kind: "note" | "game" | "project" | "works" }) {
	const [items, setItems] = useState<ContentItem[]>([]);
	const [loading, setLoading] = useState(true);
	const [failed, setFailed] = useState(false);
	const isWorks = kind === "works";
	const title = kind === "note" ? "所有随想" : kind === "game" ? "所有小游戏" : kind === "project" ? "所有小项目" : "所有作品";
	const eyebrow = kind === "note" ? "SMALL NOTES" : isWorks ? "SELECTED WORK" : kind === "game" ? "GAMES" : "PROJECTS";
	const description = kind === "note"
		? "记下做东西时的念头，也收好生活里的小发现"
		: kind === "game" ? "这里收着我做过和正在整理的小游戏"
			: kind === "project" ? "这里收着我做过的小工具、网页和其他尝试"
				: "从小游戏到小实验，慢慢看看我做过的东西";

	useEffect(() => {
		let active = true;
		fetch("/api/content")
			.then((response) => response.ok ? response.json() as Promise<ContentItem[]> : Promise.reject(new Error("Unable to load content")))
			.then((content) => {
				if (!active) return;
				setItems(content.filter((item) => kind === "works" ? item.kind !== "note" : item.kind === kind));
			})
			.catch(() => { if (active) setFailed(true); })
			.finally(() => { if (active) setLoading(false); });
		return () => { active = false; };
	}, [kind]);

	return (
		<div className="site-shell note-detail-shell">
			<header className="site-header">
				<a className="brand" href="/" aria-label="HQZero 首页">
					<span className="brand-mark">HQ</span>
					<span className="brand-name">HQZero<span className="brand-dot">.</span></span>
				</a>
				<a className="header-link" href="/">回到主页 <span aria-hidden="true">↗</span></a>
			</header>
			<main className="content-list-main">
				<a className="note-detail-back" href="/">← 回到主页</a>
				<div className="content-list-heading">
					<p className="eyebrow"><span className={`section-index${kind === "note" ? " section-index--dark" : ""}`}>{kind === "note" ? "02" : "01"}</span> {eyebrow}</p>
					<h1>{title}</h1>
					<p>{description}</p>
				</div>
				{loading ? <p className="content-list-status">正在加载内容</p> : failed ? <p className="content-list-status">暂时无法读取内容，稍后再试</p> : items.length ? (
					<div className="content-list-grid">
						{items.map((item, index) => (
							<a className="content-list-card" href={item.kind === "note" ? `/notes/${encodeURIComponent(item.id)}` : `/works/${encodeURIComponent(item.id)}`} key={item.id}>
								<div className="content-list-card-top"><span>{String(index + 1).padStart(2, "0")} / {contentKindLabels[item.kind]}</span><span aria-hidden="true">↗</span></div>
								<div><h2>{item.title}</h2><p>{item.summary || (item.kind === "note" ? "这条随想还没有补充正文" : "这个作品还没有介绍")}</p></div>
							</a>
						))}
					</div>
				) : <div className="content-list-empty"><span className="content-list-empty-mark" aria-hidden="true" /><p>这里还没有内容</p><small>新的内容发布后会出现在这里</small></div>}
			</main>
			<footer className="site-footer">
				<a className="footer-brand" href="/">HQZero<span>.</span></a>
				<p>记录想法，也记录生活<span>© 2026 HQZero</span></p>
				<a className="back-top" href="/">回到主页 ↑</a>
			</footer>
		</div>
	);
}

function HomePage() {
	const [content, setContent] = useState<ContentItem[]>([]);
	useEffect(() => {
		let active = true;
		fetch("/api/content")
			.then((response) => response.ok ? response.json() as Promise<ContentItem[]> : [])
			.then((items) => { if (active && Array.isArray(items)) setContent(items); })
			.catch(() => undefined);
		return () => { active = false; };
	}, []);

	const workItems = content.filter((item) => item.kind === "game" || item.kind === "project");
	const notes = content.filter((item) => item.kind === "note");

	return (
		<div className="site-shell">
			<header className="site-header">
				<a className="brand" href="#top" aria-label="HQZero 首页">
					<span className="brand-mark">HQ</span>
					<span className="brand-name">HQZero<span className="brand-dot">.</span></span>
				</a>
				<nav className="main-nav" aria-label="主导航">
					<a href="#works">作品</a>
					<a href="#notes">随想</a>
					<a href="#about">关于</a>
				</nav>
				<a className="header-link" href="https://github.com/HQK1ng" target="_blank" rel="noreferrer">
					GitHub <span aria-hidden="true">↗</span>
				</a>
			</header>

			<main id="top">
				<section className="hero" aria-labelledby="hero-title">
					<div className="hero-copy">
						<p className="eyebrow hero-eyebrow"><span className="live-dot" /> 个人创作空间 · 不定期更新</p>
						<h1 id="hero-title">把脑海里的<br />想法做成<br /><span>能玩的东西</span></h1>
						<p className="hero-description">你好！我是HQK1ng<br />这里有我做的小游戏、小项目<br />偶尔记下生活里的灵感和片刻</p>
						<div className="hero-actions">
							<a className="button button--lime" href="#works">看看我的作品 <span aria-hidden="true">↘</span></a>
							<a className="text-link text-link--light" href="#about">认识一下 <span aria-hidden="true">↗</span></a>
						</div>
						<div className="hero-footnote"><span>MAKE · PLAY · NOTE</span><span>欢迎来到我的小角落</span></div>
					</div>

					<div className="hero-art" aria-hidden="true">
						<div className="art-glow" />
						<div className="art-orbit art-orbit--one" />
						<div className="art-orbit art-orbit--two" />
						<div className="art-window">
							<div className="window-top"><span /><span /><span /><b>tiny world.exe</b></div>
							<div className="pixel-world">
								<div className="pixel-sun" />
								<div className="pixel-cloud pixel-cloud--one" />
								<div className="pixel-cloud pixel-cloud--two" />
								<div className="pixel-hill pixel-hill--back" />
								<div className="pixel-hill pixel-hill--front" />
								<div className="pixel-character"><i /><i /></div>
							</div>
							<div className="window-bottom"><span>LEVEL 01</span><span>PRESS START</span></div>
						</div>
						<div className="art-chip art-chip--top">JUST AN IDEA</div>
						<div className="art-chip art-chip--bottom">IDEA <b>→</b> MADE</div>
					</div>
				</section>

				<section className="works-section section-block" id="works" aria-labelledby="works-title">
					<div className="section-heading">
						<div>
							<p className="eyebrow"><span className="section-index">01</span> SELECTED CORNER</p>
							<h2 id="works-title">作品，慢慢上架</h2>
						</div>
						<div className="section-heading-side">
							<p className="section-intro">从小游戏到小实验，<br />每件作品都是一次动手的理由</p>
						</div>
					</div>
					<div className="topic-grid">
						{workItems.length === 0 ? topics.map((topic) => (
							<a className={`topic-card ${topic.className}`} href={topic.label === "小游戏" ? "/games" : "/projects"} key={topic.number} aria-label={`查看所有${topic.label}`}>
								<div className="topic-card-top"><span className="topic-number">{topic.number} / {topic.label}</span><span className="topic-icon" aria-hidden="true">{topic.icon}</span></div>
								<div className="topic-card-body">
									<p className="topic-status"><span /> 正在整理</p>
									<h3>{topic.title}</h3>
									<p>{topic.body}</p>
								</div>
								<div className="topic-card-bottom"><span>新内容会在这里出现</span></div>
							</a>
						)) : workItems.map((item, index) => (
							<a className={`topic-card ${item.kind === "game" ? "topic-card--game" : "topic-card--project"}`} href={item.kind === "game" ? "/games" : "/projects"} key={item.id} aria-label={`打开所有${contentKindLabels[item.kind]}`}>
								<div className="topic-card-top">
									<span className="topic-number">{String(index + 1).padStart(2, "0")} / {contentKindLabels[item.kind]}</span>
									<span className="topic-icon" aria-hidden="true">↗</span>
								</div>
								<div className="topic-card-body">
									<p className="topic-status"><span /> {contentKindLabels[item.kind]}</p>
									<h3>{item.title}</h3>
									<p>{item.summary || "这个作品还没有介绍"}</p>
								</div>
							</a>
						))}
					</div>
				</section>

				<section className="notes-section section-block" id="notes" aria-labelledby="notes-title">
					<div className="notes-card">
						<div className="notes-copy">
							<p className="eyebrow"><span className="section-index section-index--dark">02</span> SMALL NOTES</p>
							<h2 id="notes-title">日常里，也有<br /><span>值得记下的事</span></h2>
							<p>有时是做东西时冒出的念头，有时只是今天的一点小发现，这里会不定期更新</p>
							{notes.length === 0 ? <div className="note-coming"><span className="note-pencil">✎</span><span><b>第一条随想</b><small>正在路上，敬请期待</small></span><span className="note-arrow" aria-hidden="true">↗</span></div> : (
								<div className="note-list">
									{notes.slice(0, 4).map((note) => <a className="note-coming" href={`/notes/${encodeURIComponent(note.id)}`} key={note.id}><span className="note-pencil" aria-hidden="true">✎</span><span><b>{note.title}</b><small>{note.summary || "点开阅读这条随想"}</small></span><span className="note-arrow" aria-hidden="true">↗</span></a>)}
								</div>
							)}
							<a className="note-all-link" href="/notes">所有随想 ↗</a>
						</div>
						<div className="notes-art" aria-hidden="true">
							<div className="note-paper note-paper--back"><span>IDEA / 02</span><small>keep a little<br />room for wonder</small></div>
							<div className="note-paper note-paper--front"><span>小记</span><div className="note-lines"><i /><i /><i /></div><b>今天也做了<br />一点点</b><div className="note-stamp">HQ</div></div>
						</div>
					</div>
				</section>

				<section className="about-section section-block" id="about" aria-labelledby="about-title">
					<div className="about-symbol" aria-hidden="true"><span>H</span></div>
					<div className="about-copy">
						<p className="eyebrow"><span className="section-index">03</span> A LITTLE ABOUT ME</p>
						<h2 id="about-title">我是HQK1ng</h2>
						<p>喜欢把有趣的想法做成小游戏和小项目，也想把创作过程里的日常片段留在这里，谢谢你来逛逛</p>
						<a className="text-link" href="https://github.com/HQK1ng" target="_blank" rel="noreferrer">在 GitHub 找到我 <span aria-hidden="true">↗</span></a>
					</div>
					<div className="about-sticker" aria-hidden="true">MADE<br />WITH<br /><span>HQ</span></div>
				</section>
			</main>

			<footer className="site-footer">
				<a className="footer-brand" href="#top">HQZero<span>.</span></a>
				<p>记录想法，也记录生活<span>© 2026 HQZero</span></p>
				<a className="back-top" href="#top">回到顶部 ↑</a>
			</footer>
		</div>
	);
}

export default App;
