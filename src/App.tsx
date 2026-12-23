import "./App.css";
import { useEffect, useState } from "react";
import Admin from "./Admin";
import { contentKindLabels, type ContentItem } from "./content";

const topics = [
	{
		number: "01",
		label: "小游戏",
		title: "能玩的灵感",
		body: "我做的小游戏和试玩入口会放在这里，记录一个想法变成可玩作品的过程。",
		className: "topic-card--game",
		icon: "✳",
	},
	{
		number: "02",
		label: "小项目",
		title: "边做边学的小实验",
		body: "收录我做过的小工具、网页和其他有趣尝试，慢慢补上介绍与链接。",
		className: "topic-card--project",
		icon: "↗",
	},
];

function App() {
	const path = window.location.pathname.replace(/\/+$/, "") || "/";
	return path === "/admin" ? <Admin /> : <HomePage />;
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
						<h1 id="hero-title">把脑海里的<br />想法做成<br /><span>能玩的东西。</span></h1>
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
						<div className="art-spark art-spark--one">✳</div>
						<div className="art-spark art-spark--two">✦</div>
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
							<div className="window-bottom"><span>LEVEL 01</span><span>PRESS START <b>✦</b></span></div>
						</div>
						<div className="art-chip art-chip--top"><span>✦</span> JUST AN IDEA</div>
						<div className="art-chip art-chip--bottom">IDEA <b>→</b> MADE</div>
					</div>
				</section>

				<section className="works-section section-block" id="works" aria-labelledby="works-title">
					<div className="section-heading">
						<div>
							<p className="eyebrow"><span className="section-index">01</span> SELECTED CORNER</p>
							<h2 id="works-title">作品，慢慢上架<span className="heading-spark">✳</span></h2>
						</div>
						<p className="section-intro">从小游戏到小实验，<br />每件作品都是一次动手的理由。</p>
					</div>
					<div className="topic-grid">
						{workItems.length === 0 ? topics.map((topic) => (
							<article className={`topic-card ${topic.className}`} key={topic.number}>
								<div className="topic-card-top"><span className="topic-number">{topic.number} / {topic.label}</span><span className="topic-icon" aria-hidden="true">{topic.icon}</span></div>
								<div className="topic-card-body">
									<p className="topic-status"><span /> 正在整理</p>
									<h3>{topic.title}</h3>
									<p>{topic.body}</p>
								</div>
								<div className="topic-card-bottom"><span>新内容会在这里出现</span><span className="topic-arrow" aria-hidden="true">↗</span></div>
							</article>
						)) : workItems.map((item, index) => (
							<article className={`topic-card ${index % 2 === 0 ? "topic-card--game" : "topic-card--project"}`} key={item.id}>
								<div className="topic-card-top"><span className="topic-number">{String(index + 1).padStart(2, "0")} / {contentKindLabels[item.kind]}</span><span className="topic-icon" aria-hidden="true">{item.kind === "game" ? "✳" : "↗"}</span></div>
								<div className="topic-card-body">
									<p className="topic-status"><span /> {contentKindLabels[item.kind]}</p>
									<h3>{item.title}</h3>
									<p>{item.summary || "这个作品还没有介绍。"}</p>
								</div>
								<div className="topic-card-bottom"><span>{item.url ? <a href={item.url} target="_blank" rel="noreferrer">打开作品</a> : "HQZero 的作品"}</span><span className="topic-arrow" aria-hidden="true">↗</span></div>
							</article>
						))}
					</div>
				</section>

				<section className="notes-section section-block" id="notes" aria-labelledby="notes-title">
					<div className="notes-card">
						<div className="notes-copy">
							<p className="eyebrow"><span className="section-index section-index--dark">02</span> SMALL NOTES</p>
							<h2 id="notes-title">日常里，也有<br /><span>值得记下的事。</span></h2>
							<p>有时是做东西时冒出的念头，有时只是今天的一点小发现。这里会不定期更新。</p>
							{notes.length === 0 ? <div className="note-coming"><span className="note-pencil">✎</span><span><b>第一条随想</b><small>正在路上，敬请期待。</small></span><span className="note-arrow">↗</span></div> : (
								<div className="note-list">
									{notes.slice(0, 4).map((note) => <article className="note-coming" key={note.id}><span className="note-pencil">✎</span><span><b>{note.title}</b><small>{note.summary}</small></span><span className="note-arrow">↗</span></article>)}
								</div>
							)}
						</div>
						<div className="notes-art" aria-hidden="true">
							<div className="note-paper note-paper--back"><span>IDEA / 02</span><i>✳</i><small>keep a little<br />room for wonder</small></div>
							<div className="note-paper note-paper--front"><span>小记</span><div className="note-lines"><i /><i /><i /></div><b>今天也做了<br />一点点。</b><div className="note-stamp">HQ<br />✦</div></div>
							<div className="note-star">✦</div>
						</div>
					</div>
				</section>

				<section className="about-section section-block" id="about" aria-labelledby="about-title">
					<div className="about-symbol" aria-hidden="true"><span>H</span><i>✳</i></div>
					<div className="about-copy">
						<p className="eyebrow"><span className="section-index">03</span> A LITTLE ABOUT ME</p>
						<h2 id="about-title">我是HQK1ng</h2>
						<p>喜欢把有趣的想法做成小游戏和小项目，也想把创作过程里的日常片段留在这里。谢谢你来逛逛。</p>
						<a className="text-link" href="https://github.com/HQK1ng" target="_blank" rel="noreferrer">在 GitHub 找到我 <span aria-hidden="true">↗</span></a>
					</div>
					<div className="about-sticker" aria-hidden="true">MADE<br />WITH<br /><span>✦</span></div>
				</section>
			</main>

			<footer className="site-footer">
				<a className="footer-brand" href="#top">HQZero<span>.</span></a>
				<p>记录想法，也记录生活。<span>© 2026 HQZero</span></p>
				<a className="back-top" href="#top">回到顶部 ↑</a>
			</footer>
		</div>
	);
}

export default App;
