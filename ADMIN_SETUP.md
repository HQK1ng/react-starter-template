# HQZero 管理后台设置

访问 `/admin` 后，可以登录并新增、编辑或删除小游戏、小项目和随想。内容保存在 Cloudflare D1，首页会读取已发布内容。

## Cloudflare 一次性配置

1. 在 Cloudflare 侧边栏打开 **存储和数据库 → D1 SQL 数据库**，创建一个数据库，名称填 `hqzero-content`。
2. 打开项目 `hqzero`，进入 **设置 → 绑定 → 添加 → D1 数据库绑定**。变量名称填 `DB`，数据库选 `hqzero-content`，保存。
3. 打开刚创建的 D1 数据库的 SQL 控制台，将 `migrations/0001_create_site_content.sql` 全部内容粘贴并执行一次。
4. 回到 `hqzero` 项目，进入 **设置 → 变量和机密**，新增机密：
   - 名称：`ADMIN_PASSWORD`
   - 值：自行设置的长密码，建议至少 20 个字符
5. 保存设置并重新部署项目。绑定和机密需要随部署生效。

完成后访问 `https://hqzero.ccwu.cc/admin`，输入刚才设置的管理员密码即可登录。内容的链接可以填可公开访问的作品或文件分享链接。不要把密码写入代码或发到聊天中。

管理员会话使用 HttpOnly、Secure、SameSite=Strict Cookie，有效期 12 小时；连续输错密码会触发 15 分钟的尝试限制。数据库中只存内容和哈希后的登录来源标识，不存管理员密码。
