# Cloudflare搭建网站

记录我把个人主页 HQZero 部署到 Cloudflare Pages 的过程，也整理一下遇到的问题和经验。

## 我用的项目

网站不是从空白开始写的，而是基于 Cloudflare 官方模板 [React Starter Template](https://github.com/cloudflare/templates/tree/main/react-starter-template)。模板使用 React、TypeScript、Vite 和 Cloudflare Vite Plugin。

我把模板放进自己的仓库：[HQK1ng/react-starter-template](https://github.com/HQK1ng/react-starter-template)，再在这个基础上修改主页样式、作品和随想页面，以及 `/admin` 内容管理后台。

## 搭建过程

### 1. 用 GitHub 仓库创建 Cloudflare 项目

在 Cloudflare 的 **Workers 和 Pages** 中创建项目，选择 **导入现有 Git 仓库**，连接 GitHub 后选择 `HQK1ng/react-starter-template`。

项目使用 `main` 分支作为生产分支。导入时使用 `npm run build` 作为构建命令、`npm run deploy` 作为部署命令；连接 GitHub 后，推送到生产分支会触发 Cloudflare 自动构建和部署。

### 2. 绑定自己的域名

在 Pages 项目的 **自定义域** 中添加 `hqzero.ccwu.cc`，再按照 Cloudflare 给出的记录到域名 DNS 管理处配置。这个项目使用的目标是 `hqzero.pages.dev`。

DNS 更新和 SSL 证书签发需要一点时间。部署记录显示成功后，也要分别打开 Pages 生产地址和自定义域名确认首页真的能访问。

### 3. 添加内容管理后台

后台通过 `/admin` 访问。为了保存发布的作品和随想，项目使用 Cloudflare D1：

1. 创建 `hqzero-content` 数据库，并在 Pages 项目中绑定为 `DB`。
2. 在 D1 控制台执行 [`migrations/0001_create_site_content.sql`](../migrations/0001_create_site_content.sql)。
3. 在 Cloudflare 项目的生产环境中添加 `ADMIN_PASSWORD` 密钥。
4. 重新部署后登录 `/admin`，发布内容会保存到 D1，再由主页读取。

Pages Functions 的 API 入口在 [`functions/api/[[path]].ts`](../functions/api/%5B%5Bpath%5D%5D.ts)，实际接口处理逻辑在 [`worker/index.ts`](../worker/index.ts)。曾经遇到登录接口返回 HTTP 405，问题是 Pages 没有把 `/api/*` 请求交给函数处理；补上 Pages Functions 路由入口后才正常。

文件直传需要额外的对象存储。后来考虑过 Cloudflare R2，但因为不想开启超额用量计费，最终没有启用。因此后台目前仍填写作品或文件的分享链接，文件本身需要先放到其他可分享的位置。

## 遇到的问题和处理经验

- **部署成功不等于网页完全正常。** Cloudflare 的构建记录是绿色后，还要打开实际生产域名；预览部署地址和生产域名要分开检查。
- **自定义域名打不开时先查 DNS 和 Pages 状态。** 先核对 CNAME 目标、域名状态和 SSL，再等 DNS 更新完成，不要只反复刷新浏览器。
- **后台 HTTP 405 要检查 API 路由。** 确认 Pages Functions 是否接收 `/api/*`，以及 `functions/api` 路径是否符合 Pages 的路由约定。
- **后台登录失败要分别核对配置。** `ADMIN_PASSWORD` 是 Cloudflare 密钥，D1 是 `DB` 绑定，并且迁移 SQL 需要在正确的数据库执行；新增绑定或密钥后需要重新部署。
- **Edge 显示无样式时，先看 CSS 是否成功加载。** 页面内容还在、样式全没了，通常先按 `Ctrl+F5`，再用 InPrivate 窗口排除缓存或扩展；仍不正常时，在开发者工具的 Network 面板检查 CSS 请求是否成功。
- **用 GitHub Desktop 推送也可以。** 如果命令行的 Git 凭据管理器无法启动，就在 GitHub Desktop 打开同一个仓库，提交后点 `Push origin`。

## 后来补上的页面功能

- 首页作品区分小游戏和小项目，整张分类卡片可以进入对应列表。
- `/games`、`/projects` 和 `/notes` 分别展示小游戏、小项目和随想列表。
- 单条内容有独立详情页，顶部可以返回主页，详情页左侧可以回到对应分类列表。
- 网站名称是 HQZero，个人介绍使用 HQK1ng。

## 总结

个人站点可以先从 Cloudflare 官方模板开始，再通过 GitHub 仓库连接部署。最重要的是把构建、Pages Functions 路由、D1 绑定和域名 DNS 分开检查；每次推送后不仅看部署状态，也要打开网页实际确认。涉及存储和计费的功能，先看清楚免费额度与超额规则，再决定要不要启用。
