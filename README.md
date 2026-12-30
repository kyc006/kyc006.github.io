# 空白个人主页模板

一个**纯静态、可以自己在浏览器里编辑**的个人主页。页面里没有任何预设的个人经历、项目或旅行内容，所有文字、图片和文件都由你自己添加、修改、上传。

- 线上地址：<https://kyc006.github.io/>
- 在线编辑器：<https://kyc006.github.io/editor.html>
- 模板来源：[Christian-Y-Wu/portfolio-starter-kit](https://github.com/Christian-Y-Wu/portfolio-starter-kit)（MIT 许可，详见文末）

---

## 1. 最快上手：打开编辑器

1. 打开 <https://kyc006.github.io/editor.html>（或者点击网站页脚的「编辑此页」）。
2. 左侧修改内容：
   - **站点信息、外观、首屏 Hero**：标题、名字、介绍、按钮、主题配色等；
   - **小挂件**：填写城市、GitHub 用户名、自己的句子；
   - **区块开关与顺序**：开关任意区块（关于 / 小挂件 / 项目 / 经历 / 学习 / 技能 / 相册 / 文章 / 此刻 / 数字 / 评价 / 联系），并调整上下顺序、改导航名字；
   - **关于、项目、经历、学习、技能、相册、文章、此刻、数字、评价、联系、页脚与社交链接**：添加条目、上传图片或文件。
3. 修改后约 1 秒会自动保存草稿，并自动刷新右侧预览；也可以点右上角 **「保存并预览」**（或按 `Ctrl/⌘ + S`）立即刷新。草稿先存在你当前浏览器的本地存储里，**不会影响访客看到的线上页面**。
4. 满意后点 **「发布到 GitHub」**（或按 `Ctrl/⌘ + Enter`）填 Token 发布（见第 3 节）。发布后 GitHub Actions 会自动部署，通常 1–2 分钟生效。

> 小提示：左侧顶部有设置搜索框，按 `/` 聚焦，输入「天气」「GitHub」「照片」等关键词会自动展开匹配的设置分组；`Esc` 清空搜索。编辑器顶栏右侧有「预览网站」链接，新标签页打开线上/本地页面；手机窄屏下点「预览 / 继续编辑」在表单和预览之间切换。

---

## 2. 编辑器里有哪些能力

| 功能 | 说明 |
| --- | --- |
| 全部字段可视化修改 | 文字、开关、下拉选项、列表增删与上下移动 |
| 图片上传 | 上传后显示预览；小图直接保存，超过 320KB 会自动压缩为 WebP（最长边 1600px）；文件路径写入 `assets/uploads/`。图片字段的缩略图本身就是上传按钮，点击即可更换 |
| 文件上传 | 例如简历（PDF / Word），上传后自动填入「简历文件」字段并开启下载按钮 |
| 草稿自动保存 | 修改后约 0.7 秒自动写入 `localStorage`（键名 `kycSiteDraft`） |
| 自动预览 | 自动保存后约 1 秒自动刷新右侧预览，并尽量保留原来的滚动位置；上传图片后也会自动刷新 |
| 设置搜索 | 按 `/` 或点顶部搜索框，按分组标题、字段文字或字段路径过滤设置，自动展开匹配分组并显示数量；`Esc` 清空 |
| 全部展开 / 全部收起 | 一键展开或收起左侧所有设置分组 |
| 快捷键 | `/` 搜索；`Ctrl/⌘ + S` 立即保存并刷新预览；`Ctrl/⌘ + Enter` 打开「发布到 GitHub」弹窗；`Esc` 关闭弹窗 |
| 导出 `config.js` | 下载当前配置，可手动放回仓库覆盖 `config.js` |
| 导出完整备份 | 下载 `site-backup-时间.json`，包含所有文字、配置和上传图片的 dataURL |
| 导入备份 | 把之前导出的 JSON 备份恢复进编辑器（会同时恢复图片） |
| 清除草稿 | 丢弃本地草稿，回到当前 `config.js` 的内容 |
| 发布到 GitHub | 用浏览器里的 GitHub Token 直接调用 GitHub API，把你的修改和上传文件一次性提交到仓库 |
| 预览 | 右侧 iframe 实时显示站点（自动刷新，无需手动点保存） |

### 关于草稿和上传文件的限制

- 草稿存在浏览器的 `localStorage`，**换电脑 / 换浏览器 / 清除浏览器数据后不会同步**。要迁移请用「导出完整备份 → 导入备份」。
- 浏览器对 `localStorage` 的容量通常约 **5MB**。上传的图片以 dataURL 形式存在草稿里，请尽量使用压缩过的图片；如果提示空间不足，删掉一些大图或先导出备份再清理。
- 导出 `config.js` **不包含图片内容**，只包含 `assets/uploads/...` 路径；图片文件要通过「发布到 GitHub」写入仓库，或者自己手动放到对应路径。要完整迁移请用「完整备份」。
- 图片上传后是「内嵌在草稿里」的，右侧预览刷新后即可看到；发布时编辑器会把每个 dataURL 上传为仓库里的真实文件。

---

## 3. 发布到 GitHub Pages

站点仓库：`kyc006/kyc006.github.io`，部署分支：`main`。

### 第一步：创建 Token

推荐 **Fine-grained personal access token**：

1. GitHub 右上角头像 → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**。
2. **Repository access** 选 **Only select repositories**，只勾选 `kyc006/kyc006.github.io`。
3. **Repository permissions** → **Contents** → **Read and write**（Metadata 会自动变成 Read-only）。
4. 生成后复制 `github_pat_...`。

也支持经典 Token（`ghp_...`），需要 `repo` 权限。

### 第二步：在编辑器里发布

1. 点右上角 **「发布到 GitHub」**。
2. 编辑器会从 `footer.repo.url` 或域名自动推断 owner / repo；如果是本地预览，请手动填 `kyc006` / `kyc006.github.io`，分支 `main`。
3. 粘贴 Token。默认只保存在 `sessionStorage`（关闭标签页失效）；勾选「在当前浏览器记住令牌」才会写入 `localStorage`，公共电脑不要勾。
4. 点 **「开始发布」**。

发布逻辑（Git Data API）：

1. 读取分支最新 commit 与 tree；
2. 把每个上传文件以 base64 blob 上传到 `assets/uploads/...`；
3. 把编辑后的配置写入 `config.js`；
4. 创建新 tree（基于原 tree）、新 commit、更新分支引用；
5. 仓库里的 `.github/workflows/deploy.yml` 会自动触发 GitHub Pages 部署。

> 注意：发布采用直接更新分支（fast-forward，非 force），如果期间仓库有新提交，GitHub 可能返回更新失败（not a fast-forward / 422），刷新页面后重新发布即可。Token 只存在你的浏览器里并直接请求 `api.github.com`，不会经过第三方服务器。

### 手动发布方式

不想用编辑器发布也可以：

- 编辑器「导出 config.js」后，用 GitHub 网页打开仓库，把 `config.js` 覆盖，Commit changes；
- 上传的图片/文件放在仓库 `assets/uploads/` 下（与编辑器里显示的路径一致）；
- 或者直接在 GitHub 网页上编辑 `config.js` 后提交，Actions 同样会自动部署。

### 部署配置

`.github/workflows/deploy.yml` 已配置好：push 到 `main` 时自动部署到 GitHub Pages（`actions/configure-pages` → `upload-pages-artifact` → `deploy-pages`）。仓库 Settings → Pages → Build and deployment 的 Source 需要是 **GitHub Actions**。

---

## 4. 小挂件说明

首页「小挂件」区块默认有 4 张小组件卡片，外加一条横跨整行的「今年进度」条；全部可在编辑器里单独开关、改小标签、填参数：

1. **今年进度**：自动计算今年已过百分比、第几天和剩余天数，每年 1 月 1 日自动归零重算，无需配置。
2. **此刻**：24 小时环形时间罗盘 + 数字时钟、日期（几月几日 · 周几）和问候语，每秒更新；白天显示太阳、夜间显示月亮。无需配置。
3. **天气**：在编辑器填一个城市名（中文或英文均可）即可。使用免费免 Key 的 [Open-Meteo](https://open-meteo.com/) 地理编码 + 当前天气接口，无需注册；显示当前温度、体感、天气动态图标、湿度与风速。
4. **GitHub**：填 GitHub 用户名，显示公开头像、名称、公开仓库数、关注者数与最近更新的仓库。使用 GitHub 公开 REST API（未登录约每小时 60 次/IP，超限会显示失败提示）。
5. **一句**：在编辑器里添加几句自己的话，页面会随机展示一句；点卡片上的「换一句」会带轻微翻入动画切换。

所有挂件都是纯前端请求公开接口，失败时会在卡片内显示提示，不会影响其他区块。卡片和「一眼看到」卡片会跟随鼠标有一层很淡的光斑；如果系统开启了「减少动态效果」，在线圆点呼吸、天气图标、一句切换和进度条流光动画会自动关闭，鼠标光斑也不会启用。

---

## 5. 项目结构

```text
.
├── index.html              # 个人主页页面
├── editor.html             # 可视化编辑器页面
├── config.js               # 站点内容配置（空白中文占位）
├── 404.html                # 404 页面
├── robots.txt / sitemap.xml / site.webmanifest
├── css/
│   ├── styles.css          # 模板样式 + 第 24 节自定义样式（中文字体、挂件、空状态等）
│   ├── v2.css              # 第 25 节灵动样式（今年进度条、时间罗盘、天气图标、鼠标光斑等）
│   └── editor.css          # 编辑器界面样式
├── js/
│   ├── main.js             # 渲染引擎（读取 window.SITE 渲染各区块）
│   ├── widgets.js          # 小挂件（今年进度、此刻、天气、GitHub、一句）
│   ├── draft.js            # 读取本地草稿并替换预览中的上传文件
│   └── editor.js           # 编辑器逻辑
├── assets/
│   ├── img/                # 占位 SVG 与图标
│   └── uploads/            # 在编辑器里上传的图片和文件（首次发布后自动生成）
├── .github/workflows/deploy.yml
├── LICENSE                 # MIT 许可（模板作者 Christian Wu）
└── README.md
```

- 页面渲染入口：`js/main.js` 根据 `window.SITE` 生成导航、Hero、各区块、页脚；`config.js` 末尾把 `SITE` 挂到 `window.SITE`。
- 顺序：`config.js` → `js/draft.js`（若有本地草稿则用草稿替换 `window.SITE`）→ `js/widgets.js` → `js/main.js`。
- 草稿预览：`editor.html` 所在页面点击保存后，把草稿写入 `localStorage` 并刷新 iframe 的 `index.html`；因此**只在同一个浏览器/设备上能看到草稿**，且不会影响线上。
- 直接手动改内容：编辑 `config.js` 即可。注意编辑器发布后的 `config.js` 是 `window.SITE = {...};` 形式，仍然完全生效。

### 本地预览

```powershell
# 在项目目录下
python -m http.server 8765 --bind 127.0.0.1
```

- 主页：<http://127.0.0.1:8765/index.html>
- 编辑器：<http://127.0.0.1:8765/editor.html>

建议不要直接双击 `index.html` 用 `file://` 打开：用本地 HTTP 预览更接近线上行为（编辑器 iframe 也依赖同源 `index.html` 与 `localStorage`）。本地预览时编辑器默认推断不出 GitHub 仓库，发布时手动填 owner / repo 即可。

---

## 6. 想继续改造

- **加小挂件**：在 `js/widgets.js` 的 `CARD_TPL` / 渲染函数里加一张卡片，并在 `js/editor.js` 的 `widgetsBody()` 中加对应字段；`js/main.js` 里 `window.KYCWidgets.renderSection(d)` 已接入。
- **改样式**：`css/styles.css` 末尾第 24 节是自定义样式，包含中文字体栈、4 列挂件栅格（≤960px 两列、≤560px 一列）、空状态与页脚编辑链接；`css/v2.css` 是 v2 灵动样式（今年进度条、时间罗盘、天气图标动画、一句切换、鼠标光斑与 `prefers-reduced-motion` 适配），由 `index.html` 在 `styles.css` 之后加载。
- **改模板主题**：`config.js` 的 `theme.palette`（默认 `slate` 靛蓝，可改为 `mono` 等模板自带色板）、`theme.style`（soft / flat）、`theme.defaultMode`（auto / light / dark）、`theme.font`（system 或 Google 字体名）。
- **账号与隐私**：纯静态网站，没有后端与数据库；联系表单默认关闭（`contact.form = false`），只显示邮箱按钮。若开启表单，需要自己填 Formspree 等 `formAction`。不要在仓库里提交 Token 或其他私密信息。

---

## 7. 常见问题排查

| 现象 | 可能原因与处理 |
| --- | --- |
| 发布提示 401 / Bad credentials | Token 填错、过期或复制时带了空格；重新生成并粘贴 |
| 发布提示 403 / Resource not accessible | Token 没有该仓库的 Contents: Read and write 权限，或仓库选错 |
| 发布提示 404 | owner / repo 填错，或 Token 没勾选该仓库 |
| 发布提示 422 / not a fast-forward | 发布过程中仓库有了新提交，刷新页面重新发布 |
| 发布成功但网站没变 | 等 1–2 分钟；检查仓库 Actions 是否运行成功；GitHub Pages Source 是否为 GitHub Actions；浏览器强刷 |
| 上传提示「本地草稿空间不足」 | `localStorage` 约 5MB 满了；先「导出完整备份」，删掉部分大图/换小图再上传 |
| 天气不显示 | 城市名太冷门或网络无法访问 `open-meteo.com`；换一个常见城市名试试 |
| GitHub 挂件不显示 | 用户名拼错，或公开 API 被限流（每 IP 每小时约 60 次）；稍后再试 |
| 改了没预览 | 正常会自动刷新；若没动静，点「保存并预览」或按 `Ctrl/⌘ + S` 立即刷新 |
| 快捷键没反应 | `/`、`Ctrl/⌘ + S`、`Ctrl/⌘ + Enter` 需要在左侧编辑区生效；焦点在右侧预览里时，按键由预览页面自己的功能处理 |
| 发布里带了图片但导出 config.js 没有 | 正常：`config.js` 只记路径，图片需要一起发布（或完整备份里带着） |

---

## 8. 许可与署名

本项目基于 [Christian-Y-Wu/portfolio-starter-kit](https://github.com/Christian-Y-Wu/portfolio-starter-kit)（MIT License, Copyright (c) 2025 Christian Wu）修改而来，保留原始 `LICENSE` 文件。页面页脚的「基于 Starter 模板修改，MIT 许可」署名可在编辑器的「页脚与社交链接」里关闭（`footer.showCredit`），但建议保留 MIT 署名。