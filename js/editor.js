/* =====================================================================
   editor.js — 可视化编辑器
   ---------------------------------------------------------------------
   · 左侧：根据 config.js 的字段生成表单（文字、开关、列表、图片/文件上传）
   · 右侧：iframe 实时预览（草稿通过 localStorage 注入 index.html）
   · 保存：把草稿和上传文件存在浏览器本地（不公开，只在本机预览）
   · 发布：用 GitHub Token 直接提交 config.js 与 uploads/ 文件到仓库
   ---------------------------------------------------------------------
   这个文件与样式都不会影响访客看到的网站；访客打开 index.html 时
   没有 localStorage 草稿，看到的是正式 config.js。
   ===================================================================== */
(function () {
  "use strict";

  var DEFAULT_SITE = window.SITE || {};
  var DRAFT_KEY = "kycSiteDraft";
  var TOKEN_SESSION_KEY = "kycGhTokenSession";
  var TOKEN_LOCAL_KEY = "kycGhToken";
  var STORE_VERSION = 1;

  var state = { site: clone(DEFAULT_SITE), assets: {} };
  var draftLoaded = false;
  var openGroups = new Set(["basic", "theme", "hero", "widgets"]);
  var searchQuery = "";
  var searchingNow = false;
  var skipOpenSync = false;
  var currentSidebarScroll = 0;
  var pendingUpload = null;
  var autosaveTimer = null;
  var previewTimer = null;
  var pendingPreviewScroll = 0;
  var previewReloadMode = "";
  var toastTimer = null;
  var publishing = false;

  var els = {};

  /* ------------------------------------------------------------------ */
  /* 基础工具                                                            */
  /* ------------------------------------------------------------------ */
  function $(id) { return document.getElementById(id); }

  function clone(obj) {
    return obj == null ? obj : JSON.parse(JSON.stringify(obj));
  }

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function getPath(obj, path) {
    return String(path).split(".").reduce(function (o, k) {
      return o == null ? undefined : o[k];
    }, obj);
  }

  function setPath(obj, path, value) {
    var parts = String(path).split(".");
    var cur = obj;
    for (var i = 0; i < parts.length - 1; i++) {
      var k = parts[i];
      if (cur[k] == null) cur[k] = /^\d+$/.test(parts[i + 1]) ? [] : {};
      cur = cur[k];
    }
    cur[parts[parts.length - 1]] = value;
  }

  function mergeWithDefaults(base, override) {
    if (Array.isArray(override)) return override;
    if (override && typeof override === "object" && base && typeof base === "object" && !Array.isArray(base)) {
      var out = clone(base);
      Object.keys(override).forEach(function (k) {
        out[k] = (k in base) ? mergeWithDefaults(base[k], override[k]) : override[k];
      });
      return out;
    }
    return override === undefined ? base : override;
  }

  function loadDraft() {
    var draft = null;
    try { draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null"); } catch (e) { draft = null; }
    if (draft && draft.site && typeof draft.site === "object") {
      state.site = mergeWithDefaults(clone(DEFAULT_SITE), draft.site);
      state.assets = (draft.assets && typeof draft.assets === "object") ? draft.assets : {};
      draftLoaded = true;
    } else {
      state.site = clone(DEFAULT_SITE);
      state.assets = {};
      draftLoaded = false;
    }
  }

  function collectStrings(value, out) {
    out = out || [];
    if (typeof value === "string") { out.push(value); return out; }
    if (Array.isArray(value)) {
      value.forEach(function (v) { collectStrings(v, out); });
      return out;
    }
    if (value && typeof value === "object") {
      Object.keys(value).forEach(function (k) { collectStrings(value[k], out); });
    }
    return out;
  }

  function pruneAssets() {
    var used = {};
    collectStrings(state.site, []).forEach(function (s) {
      if (state.assets && Object.prototype.hasOwnProperty.call(state.assets, s)) used[s] = true;
    });
    Object.keys(state.assets || {}).forEach(function (k) {
      if (!used[k]) delete state.assets[k];
    });
  }

  function persistDraft() {
    pruneAssets();
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({
        version: STORE_VERSION,
        savedAt: new Date().toISOString(),
        site: state.site,
        assets: state.assets,
      }));
      draftLoaded = true;
      return true;
    } catch (e) {
      setStatus("本地草稿空间不足：换小一点/少一点的图片再试");
      toast("保存失败：浏览器本地空间不足，请压缩图片或减少上传数量");
      return false;
    }
  }

  function setStatus(text) {
    if (els.status) els.status.textContent = text;
  }

  function toast(msg) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.toast.classList.remove("is-visible"); }, 2600);
  }

  function reloadPreview(mode) {
    if (!els.preview) return;
    try { pendingPreviewScroll = els.preview.contentWindow.scrollY || 0; } catch (e) { pendingPreviewScroll = 0; }
    previewReloadMode = mode || "manual";
    els.preview.src = "index.html?preview=" + Date.now();
  }

  function schedulePreviewReload(delay) {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(function () {
      if (els.preview) reloadPreview("auto");
    }, delay == null ? 450 : delay);
  }

  function scheduleAutosave() {
    setStatus("有未保存的修改…");
    clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(function () {
      if (persistDraft()) {
        setStatus("已自动保存，正在刷新预览…");
        schedulePreviewReload(450);
      }
    }, 700);
  }

  function commitChange(opts) {
    opts = opts || {};
    if (opts.rerender) renderGroups();
    if (opts.saveNow) persistDraft();
    scheduleAutosave();
  }

  /* ------------------------------------------------------------------ */
  /* 表单字段生成                                                        */
  /* ------------------------------------------------------------------ */
  var ICON_OPTIONS = [
    ["user", "人物"], ["map-pin", "位置"], ["briefcase", "工作 / 经历"], ["graduation", "学习"],
    ["wrench", "工具 / 技能"], ["folder", "项目 / 文件夹"], ["pen", "写作 / 记录"],
    ["mail", "邮件"], ["globe", "网址"], ["github", "GitHub"], ["linkedin", "LinkedIn"],
    ["x", "X / Twitter"], ["instagram", "Instagram"], ["youtube", "YouTube"],
    ["codepen", "CodePen"], ["dribbble", "Dribbble"], ["bluesky", "Bluesky"],
    ["mastodon", "Mastodon"],
  ];

  var SECTION_LABELS = {
    about: "关于", widgets: "小挂件", projects: "项目", experience: "经历",
    education: "学习", skills: "技能", gallery: "相册", writing: "文章",
    now: "此刻", stats: "数字", testimonials: "评价", contact: "联系",
  };

  var PALETTE_OPTIONS = [
    ["mono", "中性灰（mono）"], ["slate", "靛蓝（slate）"], ["forest", "森林绿（forest）"],
    ["sunset", "落日橙（sunset）"], ["violet", "紫罗兰（violet）"], ["rose", "玫瑰（rose）"],
    ["ocean", "海蓝（ocean）"],
  ];

  function inputControl(path, opts) {
    opts = opts || {};
    var val = getPath(state.site, path);
    if (opts.kind === "textarea") {
      return '<textarea class="ed-input" data-path="' + esc(path) + '" rows="' + (opts.rows || 3) + '" placeholder="' + esc(opts.placeholder || "") + '">' + esc(val == null ? "" : val) + "</textarea>";
    }
    return '<input class="ed-input" data-path="' + esc(path) + '" type="' + esc(opts.type || "text") + '" value="' + esc(val == null ? "" : val) + '" placeholder="' + esc(opts.placeholder || "") + '" spellcheck="false" />';
  }

  function field(label, path, opts) {
    opts = opts || {};
    return (
      '<label class="ed-field' + (opts.wide ? " ed-field--wide" : "") + '">' +
        '<span class="ed-label">' + esc(label) + "</span>" +
        inputControl(path, opts) +
        (opts.hint ? '<small class="ed-hint">' + esc(opts.hint) + "</small>" : "") +
      "</label>"
    );
  }

  function textArea(label, path, rows, hint, placeholder) {
    return field(label, path, { kind: "textarea", rows: rows || 3, hint: hint, placeholder: placeholder });
  }

  function checkField(label, path, hint) {
    var val = !!getPath(state.site, path);
    return (
      '<label class="ed-check ed-field ed-field--wide">' +
        '<input type="checkbox" data-path="' + esc(path) + '"' + (val ? " checked" : "") + " />" +
        '<span class="ed-check__text"><strong>' + esc(label) + "</strong>" +
          (hint ? "<small>" + esc(hint) + "</small>" : "") +
        "</span>" +
      "</label>"
    );
  }

  function selectField(label, path, options, hint) {
    var val = getPath(state.site, path);
    var opts = options.map(function (o) {
      return '<option value="' + esc(o[0]) + '"' + (String(val) === String(o[0]) ? " selected" : "") + ">" + esc(o[1]) + "</option>";
    }).join("");
    return (
      '<label class="ed-field">' +
        '<span class="ed-label">' + esc(label) + "</span>" +
        '<select class="ed-input" data-path="' + esc(path) + '">' + opts + "</select>" +
        (hint ? '<small class="ed-hint">' + esc(hint) + "</small>" : "") +
      "</label>"
    );
  }

  function resolveAsset(path) {
    if (!path) return "";
    return (state.assets && Object.prototype.hasOwnProperty.call(state.assets, path)) ? state.assets[path] : path;
  }

  function isImagePath(path) {
    return /\.(svg|png|jpe?g|webp|gif|avif)(\?.*)?$/i.test(String(path || "")) ||
      /^data:image\//i.test(String(path || ""));
  }

  function imageField(label, path, hint) {
    var val = String(getPath(state.site, path) || "");
    var src = resolveAsset(val);
    return (
      '<div class="ed-upload ed-field ed-field--wide">' +
        '<button type="button" class="ed-upload__preview ed-upload__preview--image" data-action="upload" data-upload-path="' + esc(path) + '" data-upload-kind="image" title="点击上传图片" aria-label="上传图片">' +
          (val && isImagePath(val) ? '<img src="' + esc(src) + '" alt="" />' : '<span>无图</span>') +
        "</button>" +
        '<div class="ed-upload__body">' +
          '<span class="ed-label">' + esc(label) + "</span>" +
          (hint ? '<small class="ed-hint">' + esc(hint) + "</small>" : "") +
          '<div class="ed-upload__actions">' +
            '<button type="button" class="ed-minibtn" data-action="upload" data-upload-path="' + esc(path) + '" data-upload-kind="image">上传图片</button>' +
            (val ? '<button type="button" class="ed-minibtn ed-minibtn--danger" data-action="clear" data-path="' + esc(path) + '">移除</button>' : "") +
          "</div>" +
          '<code class="ed-path" title="' + esc(val) + '">' + esc(val || "未选择文件") + "</code>" +
        "</div>" +
      "</div>"
    );
  }

  function fileField(label, path, hint, accept) {
    var val = String(getPath(state.site, path) || "");
    return (
      '<div class="ed-upload ed-field ed-field--wide">' +
        '<div class="ed-upload__preview ed-upload__preview--file"><span>' + (val ? "文件" : "空") + "</span></div>" +
        '<div class="ed-upload__body">' +
          '<span class="ed-label">' + esc(label) + "</span>" +
          (hint ? '<small class="ed-hint">' + esc(hint) + "</small>" : "") +
          '<div class="ed-upload__actions">' +
            '<button type="button" class="ed-minibtn" data-action="upload" data-upload-path="' + esc(path) + '" data-upload-kind="file" data-upload-accept="' + esc(accept || ".pdf,.doc,.docx,.ppt,.pptx,.zip,.txt,.md") + '">上传文件</button>' +
            (val ? '<button type="button" class="ed-minibtn ed-minibtn--danger" data-action="clear" data-path="' + esc(path) + '">移除</button>' : "") +
          "</div>" +
          '<code class="ed-path" title="' + esc(val) + '">' + esc(val || "未选择文件") + "</code>" +
        "</div>" +
      "</div>"
    );
  }

  function stringList(label, path, opts) {
    opts = opts || {};
    var arr = getPath(state.site, path) || [];
    var rows = arr.map(function (val, i) {
      return (
        '<div class="ed-row">' +
          '<input class="ed-input" data-path="' + esc(path + "." + i) + '" type="text" value="' + esc(val) + '" placeholder="' + esc(opts.placeholder || "") + '" />' +
          '<button type="button" class="ed-minibtn ed-minibtn--danger" data-action="remove-item" data-path="' + esc(path) + '" data-index="' + i + '" aria-label="删除这一项">删除</button>' +
        "</div>"
      );
    }).join("");
    return (
      '<div class="ed-field ed-field--wide ed-listblock">' +
        '<div class="ed-listblock__head"><span class="ed-label">' + esc(label) + "</span>" +
          '<button type="button" class="ed-add ed-add--small" data-action="add-string" data-path="' + esc(path) + '">+ ' + esc(opts.addLabel || "添加一项") + "</button>" +
        "</div>" +
        (rows || '<p class="ed-empty">' + esc(opts.emptyText || "还没有内容") + "</p>") +
      "</div>"
    );
  }

  function objectList(path, renderItem, opts) {
    opts = opts || {};
    var arr = getPath(state.site, path) || [];
    var items = arr.map(function (item, i) {
      var p = path + "." + i;
      var title = opts.title ? opts.title(item, i) : ("第 " + (i + 1) + " 项");
      return (
        '<div class="ed-item">' +
          '<div class="ed-item__head">' +
            '<span class="ed-item__title">' + esc(title) + "</span>" +
            '<div class="ed-item__tools">' +
              '<button type="button" class="ed-minibtn" data-action="move-up" data-path="' + esc(path) + '" data-index="' + i + '"' + (i === 0 ? " disabled" : "") + ' aria-label="上移">↑</button>' +
              '<button type="button" class="ed-minibtn" data-action="move-down" data-path="' + esc(path) + '" data-index="' + i + '"' + (i === arr.length - 1 ? " disabled" : "") + ' aria-label="下移">↓</button>' +
              '<button type="button" class="ed-minibtn ed-minibtn--danger" data-action="remove-item" data-path="' + esc(path) + '" data-index="' + i + '">删除</button>' +
            "</div>" +
          "</div>" +
          '<div class="ed-item__body">' + renderItem(p, item, i) + "</div>" +
        "</div>"
      );
    }).join("");
    var defaultJson = esc(JSON.stringify(opts.defaultItem || {}));
    return (
      '<div class="ed-listblock ed-field--wide">' +
        (items || '<p class="ed-empty">' + esc(opts.emptyText || "还没有条目，点下面添加。") + "</p>") +
        '<button type="button" class="ed-add" data-action="add-object" data-path="' + esc(path) + '" data-default="' + defaultJson + '">+ ' + esc(opts.addLabel || "添加一项") + "</button>" +
      "</div>"
    );
  }

  function subGrid(inner) {
    return '<div class="ed-grid2">' + inner + "</div>";
  }

  function subHead(title, hint) {
    return '<div class="ed-subhead"><strong>' + esc(title) + "</strong>" + (hint ? "<small>" + esc(hint) + "</small>" : "") + "</div>";
  }

  function subCard(inner) {
    return '<div class="ed-subcard">' + inner + "</div>";
  }

  /* ------------------------------------------------------------------ */
  /* 各编辑分组                                                          */
  /* ------------------------------------------------------------------ */
  function basicBody() {
    return [
      subHead("站点信息", "显示在浏览器标签页、搜索结果和分享卡片里"),
      field("页面标题", "site.title", { placeholder: "你的名字 · 个人主页" }),
      textArea("页面描述", "site.description", 2, "一两句话介绍这个网站"),
      field("站点网址", "site.url", { type: "url", placeholder: "https://your-name.github.io/" }),
      imageField("分享卡片图片", "site.ogImage", "建议 1200×630；社交平台分享链接时显示"),
      field("语言代码", "site.locale", { placeholder: "zh-CN", hint: "一般保持 zh-CN 即可" }),
      subHead("导航栏"),
      field("导航栏名字 / Logo 文字", "nav.brand", { placeholder: "你的名字" }),
      checkField("显示明暗切换按钮", "nav.showThemeToggle"),
      checkField("显示右侧章节圆点", "nav.showDotRail"),
      checkField("开启快速搜索（Ctrl / ⌘ + K）", "nav.commandPalette"),
    ].join("");
  }

  function themeBody() {
    return [
      subHead("整体外观", "随时可以换，预览里立刻能看出差别"),
      subGrid(
        selectField("强调色", "theme.palette", PALETTE_OPTIONS) +
        selectField("布局风格", "theme.style", [["soft", "柔和圆角（soft）"], ["flat", "扁平编辑风（flat）"]])
      ),
      subGrid(
        selectField("默认明暗", "theme.defaultMode", [["auto", "跟随系统（auto）"], ["light", "浅色（light）"], ["dark", "深色（dark）"]]) +
        field("字体", "theme.font", { placeholder: "system", hint: "system 最快；也可以填 Google 字体名，如 Inter" })
      ),
    ].join("");
  }

  function heroBody() {
    return [
      subHead("第一屏", "你希望别人第一眼看到什么"),
      subGrid(
        field("状态小标签", "hero.statusText", { placeholder: "欢迎来到我的主页" }) +
        field("小标签上方的引导语", "hero.eyebrow", { placeholder: "你好，我是" })
      ),
      checkField("状态标签显示为绿色（可理解为“开放/在线”）", "hero.statusOpen"),
      subGrid(
        field("你的名字", "hero.name", { placeholder: "你的名字" }) +
        field("名字里要高亮的部分", "hero.nameHighlight", { placeholder: "名字" })
      ),
      textArea("一句话介绍", "hero.tagline", 3, "写一两句你希望别人记住你的话"),
      checkField("名字使用打字机动画", "hero.typewriter", "默认关闭，更克制"),
      subHead("两个按钮"),
      subGrid(
        field("主按钮文字", "hero.primaryCta.label", { placeholder: "看看我的项目" }) +
        field("主按钮跳转到", "hero.primaryCta.href", { placeholder: "#projects" })
      ),
      subGrid(
        field("次按钮文字", "hero.secondaryCta.label", { placeholder: "关于我" }) +
        field("次按钮跳转到", "hero.secondaryCta.href", { placeholder: "#about" })
      ),
      subHead("下载简历按钮"),
      checkField("显示“下载简历”按钮", "hero.cv.show", "需要先在下面上传文件"),
      subGrid(
        field("按钮文字", "hero.cv.label", { placeholder: "下载简历" }) +
        field("跳转 / 下载地址", "hero.cv.file", { placeholder: "上传文件后自动填入" })
      ),
      fileField("简历文件", "hero.cv.file", "支持 PDF / Word；上传后会自动保存到 assets/uploads/", ".pdf,.doc,.docx"),
      subHead("右侧卡片（一眼看到）"),
      field("卡片标题", "hero.glanceTitle", { placeholder: "一眼看到" }),
      objectList("hero.glance", function (p) {
        return subGrid(
          selectField("图标", p + ".icon", ICON_OPTIONS) +
          field("小标签", p + ".label", { placeholder: "坐标" })
        ) + subGrid(
          field("文字", p + ".value", { placeholder: "写你的城市" }) +
          field("点击跳转到", p + ".href", { placeholder: "#about" })
        );
      }, {
        addLabel: "添加一行",
        emptyText: "还没有卡片行。",
        defaultItem: { icon: "folder", label: "项目", value: "我做过的事", href: "#projects" },
        title: function (it) { return it.label || "未命名行"; },
      }),
    ].join("");
  }

  function widgetsBody() {
    var w = state.site.widgets || {};
    return [
      subHead("小挂件", "首页的五个小组件：今年 / 此刻 / 天气 / GitHub / 一句。不想要的可以单独关掉。"),
      field("小挂件区块介绍", "widgets.intro", { placeholder: "会自己更新的一点小东西" }),
      subCard(
        subHead("0 · 今年进度（自动计算）", "一条横跨整行的进度条，自动显示今年已过的百分比与剩余天数") +
        checkField("显示今年进度", "widgets.progress.show") +
        field("小标签", "widgets.progress.label", { placeholder: "今年" })
      ),
      subCard(
        subHead("1 · 此刻（时间罗盘）", "不需要任何设置，自动显示访客本地时间与 24 小时进度") +
        checkField("显示此刻", "widgets.clock.show") +
        field("小标签", "widgets.clock.label", { placeholder: "此刻" })
      ),
      subCard(
        subHead("2 · 天气（Open-Meteo 实时天气）", "免费接口，不需要 API Key") +
        checkField("显示天气", "widgets.weather.show") +
        subGrid(
          field("小标签", "widgets.weather.label", { placeholder: "天气" }) +
          field("城市", "widgets.weather.city", { placeholder: "例如：成都", hint: "留空会显示设置提示" })
        )
      ),
      subCard(
        subHead("3 · GitHub（公开数据）", "显示头像、公开仓库数、关注者和最近更新的仓库") +
        checkField("显示 GitHub", "widgets.github.show") +
        subGrid(
          field("小标签", "widgets.github.label", { placeholder: "GitHub" }) +
          field("GitHub 用户名", "widgets.github.username", { placeholder: "你的 GitHub 用户名" })
        )
      ),
      subCard(
        subHead("4 · 一句（随机句子）", "显示你自己写的句子，点一下卡片会换一句") +
        checkField("显示一句", "widgets.note.show") +
        field("小标签", "widgets.note.label", { placeholder: "一句" }) +
        stringList("句子列表", "widgets.note.quotes", { placeholder: "写一句你想放在这里的话", addLabel: "添加一句" })
      ),
    ].join("");
  }

  function sectionsBody() {
    var list = state.site.sections || [];
    var rows = list.map(function (s, i) {
      return (
        '<div class="ed-section-row">' +
          '<label class="ed-switch" title="显示 / 隐藏">' +
            '<input type="checkbox" data-path="sections.' + i + '.show"' + (s.show ? " checked" : "") + " />" +
            '<span class="ed-switch__ui" aria-hidden="true"></span>' +
          "</label>" +
          '<div class="ed-section-name"><strong>' + esc(SECTION_LABELS[s.id] || s.id) + "</strong><small>" + esc(s.id) + "</small></div>" +
          '<input class="ed-input ed-section-nav" type="text" data-path="sections.' + i + '.nav" value="' + esc(s.nav) + '" aria-label="导航名称" />' +
          '<div class="ed-section-tools">' +
            '<button type="button" class="ed-minibtn" data-action="move-up" data-path="sections" data-index="' + i + '"' + (i === 0 ? " disabled" : "") + ' aria-label="上移">↑</button>' +
            '<button type="button" class="ed-minibtn" data-action="move-down" data-path="sections" data-index="' + i + '"' + (i === list.length - 1 ? " disabled" : "") + ' aria-label="下移">↓</button>' +
          "</div>" +
        "</div>"
      );
    }).join("");
    return [
      subHead("区块开关、名称与顺序", "关闭后该区块和导航项都会隐藏；内容仍然保留，随时可以再打开。"),
      '<div class="ed-sections">' + rows + "</div>",
      '<p class="ed-hint ed-hint--pad">注：区块的 id（灰色小字）保持不变，只改导航名称即可。</p>',
    ].join("");
  }

  function aboutBody() {
    return [
      field("区块介绍", "about.intro", { placeholder: "关于我" }),
      imageField("你的照片", "about.photo", "建议正方形，600×600 左右；上传后自动压缩到 1600px 以内"),
      field("照片的替代文字", "about.photoAlt", { placeholder: "头像占位图", hint: "给屏幕阅读器用的一句话描述" }),
      stringList("简介段落", "about.paragraphs", { placeholder: "写一段关于你的话", addLabel: "添加一段" }),
      stringList("兴趣标签", "about.interests", { placeholder: "例如：摄影", addLabel: "添加标签" }),
      subHead("快速信息"),
      objectList("about.quickFacts", function (p) {
        return subGrid(
          field("名称", p + ".label", { placeholder: "例如：地点" }) +
          field("内容", p + ".value", { placeholder: "例如：成都" })
        );
      }, {
        addLabel: "添加一条快速信息",
        emptyText: "还没有快速信息。",
        defaultItem: { label: "地点", value: "你的城市" },
        title: function (it) { return it.label || "快速信息"; },
      }),
    ].join("");
  }

  function timelineBody(key, introPh) {
    return [
      field("区块介绍", key + ".intro", { placeholder: introPh }),
      objectList(key + ".items", function (p) {
        return (
          subGrid(
            field("标题 / 角色", p + ".title", { placeholder: "例如：项目成员" }) +
            field("组织 / 公司 / 学校", p + ".org", { placeholder: "例如：某某大学" })
          ) +
          subGrid(
            field("时间", p + ".dates", { placeholder: "例如：2025 — 至今" }) +
            field("Logo 或配图路径", p + ".logo", { placeholder: "可选，可上传图片" })
          ) +
          imageField("Logo / 配图", p + ".logo", "可选的小图，会在标题前显示") +
          stringList("要点", p + ".bullets", { placeholder: "写一条要点", addLabel: "添加要点" })
        );
      }, {
        addLabel: key === "experience" ? "添加一段经历" : "添加一段学习经历",
        emptyText: "还没有内容，点下面的按钮添加。",
        defaultItem: { title: "", org: "", dates: "", logo: "", bullets: [] },
        title: function (it) { return it.title || "新条目"; },
      }),
    ].join("");
  }

  function skillsBody() {
    return [
      field("区块介绍", "skills.intro", { placeholder: "我会的东西" }),
      objectList("skills.groups", function (p) {
        return field("分组名称", p + ".name", { placeholder: "例如：工具" }) +
          stringList("技能标签", p + ".items", { placeholder: "例如：MATLAB", addLabel: "添加技能" });
      }, {
        addLabel: "添加技能分组",
        emptyText: "还没有技能分组。",
        defaultItem: { name: "新分组", items: [] },
        title: function (it) { return it.name || "新分组"; },
      }),
    ].join("");
  }

  function projectsBody() {
    return [
      field("区块介绍", "projects.intro", { placeholder: "做过的一些事" }),
      checkField("显示标签筛选条", "projects.filters", "项目标签多于一个时自动出现"),
      objectList("projects.items", function (p) {
        return (
          checkField("设为精选（大卡片）", p + ".featured") +
          field("项目名称", p + ".title", { placeholder: "项目名称" }) +
          textArea("项目描述", p + ".description", 3, "这个项目是什么、你做了什么") +
          imageField("项目图片", p + ".image", "建议 1200×750；占位图可以使用 assets/img/project-1.svg") +
          stringList("标签", p + ".tags", { placeholder: "例如：设计", addLabel: "添加标签" }) +
          subHead("链接按钮", "url 留空就隐藏该按钮") +
          objectList(p + ".links", function (lp) {
            return subGrid(
              selectField("类型", lp + ".type", [["demo", "查看 / 演示（demo）"], ["source", "源码（source）"], ["other", "其他"]]) +
              field("按钮文字", lp + ".label", { placeholder: "查看" })
            ) + field("链接", lp + ".url", { type: "url", placeholder: "https://..." });
          }, {
            addLabel: "添加链接按钮",
            emptyText: "还没有链接按钮。",
            defaultItem: { type: "demo", label: "查看", url: "" },
            title: function (it) { return it.label || "链接"; },
          })
        );
      }, {
        addLabel: "添加项目",
        emptyText: "还没有项目，点下面添加第一个。",
        defaultItem: {
          featured: false, title: "新项目", description: "",
          image: "assets/img/project-1.svg", tags: [],
          links: [{ type: "demo", label: "查看", url: "" }],
        },
        title: function (it) { return it.title || "新项目"; },
      }),
    ].join("");
  }

  function galleryBody() {
    return [
      field("区块介绍", "gallery.intro", { placeholder: "一些画面" }),
      objectList("gallery.items", function (p) {
        return imageField("图片", p + ".image", "建议 1200×900 左右") +
          field("图片说明", p + ".caption", { placeholder: "可选，显示在图片下方和放大视图里" });
      }, {
        addLabel: "添加图片",
        emptyText: "还没有图片。",
        defaultItem: { image: "assets/img/gallery-1.svg", caption: "" },
        title: function (it) { return it.caption || "图片"; },
      }),
    ].join("");
  }

  function writingBody() {
    return [
      field("区块介绍", "writing.intro", { placeholder: "写下的字" }),
      objectList("writing.items", function (p) {
        return field("标题", p + ".title", { placeholder: "文章标题" }) +
          field("日期", p + ".date", { placeholder: "2026-01-01" }) +
          textArea("摘要", p + ".blurb", 3, "简介或开头几句") +
          field("链接", p + ".url", { type: "url", placeholder: "https://..." });
      }, {
        addLabel: "添加文章",
        emptyText: "还没有文章。",
        defaultItem: { title: "新文章", date: "", blurb: "", url: "" },
        title: function (it) { return it.title || "新文章"; },
      }),
    ].join("");
  }

  function nowBody() {
    return [
      field("区块介绍", "now.intro", { placeholder: "最近在做" }),
      objectList("now.items", function (p) {
        return subGrid(
          selectField("图标", p + ".icon", [["pen", "笔 / 写作"], ["folder", "项目 / 文件夹"], ["wrench", "工具 / 折腾"], ["user", "人物 / 生活"], ["graduation", "学习"]]) +
          field("文字", p + ".text", { placeholder: "正在做的事" })
        );
      }, {
        addLabel: "添加一条",
        emptyText: "还没有内容。",
        defaultItem: { icon: "pen", text: "" },
        title: function (it) { return it.text || "此刻"; },
      }),
    ].join("");
  }

  function statsBody() {
    return [
      field("区块介绍", "stats.intro", { placeholder: "一些数字" }),
      objectList("stats.items", function (p) {
        return subGrid(
          field("数字 / 文本", p + ".value", { placeholder: "例如：5+" }) +
          field("说明", p + ".label", { placeholder: "例如：完成的项目" })
        );
      }, {
        addLabel: "添加数字",
        emptyText: "还没有数字。",
        defaultItem: { value: "10+", label: "说明" },
        title: function (it) { return it.label || "数字"; },
      }),
    ].join("");
  }

  function testimonialsBody() {
    return [
      field("区块介绍", "testimonials.intro", { placeholder: "别人怎么说" }),
      objectList("testimonials.items", function (p) {
        return textArea("评价内容", p + ".quote", 3) +
          subGrid(
            field("姓名", p + ".name", { placeholder: "姓名" }) +
            field("身份 / 关系", p + ".role", { placeholder: "例如：同事" })
          );
      }, {
        addLabel: "添加一条评价",
        emptyText: "还没有评价。",
        defaultItem: { quote: "", name: "", role: "" },
        title: function (it) { return it.name || "评价"; },
      }),
    ].join("");
  }

  function contactBody() {
    return [
      field("区块介绍", "contact.intro", { placeholder: "联系" }),
      field("大标题", "contact.heading", { placeholder: "说声你好" }),
      textArea("说明文字", "contact.text", 2),
      subGrid(
        field("邮箱", "contact.email", { type: "email", placeholder: "hello@example.com" }) +
        field("邮箱按钮文字", "contact.emailButtonLabel", { placeholder: "发邮件" })
      ),
      checkField("显示留言表单", "contact.form", "需要先准备 Formspree 等第三方表单服务"),
      field("表单提交地址", "contact.formAction", { type: "url", placeholder: "https://formspree.io/f/你的表单 ID", hint: "不填则只显示邮箱按钮" }),
    ].join("");
  }

  function footerBody() {
    return [
      subHead("页脚"),
      field("页脚的一句话", "footer.tagline", { placeholder: "这里是我的个人主页。" }),
      subGrid(
        field("仓库链接文字", "footer.repo.label", { placeholder: "GitHub 仓库" }) +
        field("仓库链接", "footer.repo.url", { type: "url", placeholder: "https://github.com/..." })
      ),
      checkField("保留模板署名", "footer.showCredit", "MIT 许可建议保留；也可以关掉"),
      subHead("社交链接", "url 留空会自动隐藏"),
      objectList("social", function (p) {
        return subGrid(
          selectField("图标", p + ".icon", ICON_OPTIONS) +
          field("名称", p + ".label", { placeholder: "GitHub" })
        ) + field("链接", p + ".url", { type: "url", placeholder: "https://... 或 mailto:..." });
      }, {
        addLabel: "添加社交链接",
        emptyText: "还没有社交链接。",
        defaultItem: { icon: "github", label: "GitHub", url: "" },
        title: function (it) { return it.label || "链接"; },
      }),
    ].join("");
  }

  var GROUP_DEFS = [
    { id: "basic", title: "站点信息", meta: "标题 · 导航 · 分享图", body: basicBody },
    { id: "theme", title: "外观", meta: "配色 · 风格 · 明暗", body: themeBody },
    { id: "hero", title: "首屏 Hero", meta: "名字 · 介绍 · 按钮", body: heroBody },
    { id: "widgets", title: "小挂件", meta: "时钟 · 天气 · GitHub · 一句", body: widgetsBody },
    { id: "sections", title: "区块开关与顺序", meta: "显示 / 隐藏 / 排序", body: sectionsBody },
    { id: "about", title: "关于", meta: "照片 · 简介 · 快速信息", body: aboutBody },
    { id: "projects", title: "项目", meta: "项目卡片 · 图片 · 链接", body: projectsBody },
    { id: "experience", title: "经历", meta: "时间线", body: function () { return timelineBody("experience", "我走过的路"); } },
    { id: "education", title: "学习", meta: "教育 / 课程", body: function () { return timelineBody("education", "我在哪里学习"); } },
    { id: "skills", title: "技能", meta: "分组标签", body: skillsBody },
    { id: "gallery", title: "相册", meta: "图片网格", body: galleryBody },
    { id: "writing", title: "文章", meta: "文章卡片（默认隐藏）", body: writingBody },
    { id: "now", title: "此刻", meta: "最近在做（默认隐藏）", body: nowBody },
    { id: "stats", title: "数字", meta: "一些数字（默认隐藏）", body: statsBody },
    { id: "testimonials", title: "评价", meta: "别人的话（默认隐藏）", body: testimonialsBody },
    { id: "contact", title: "联系", meta: "邮箱 · 留言表单", body: contactBody },
    { id: "footer", title: "页脚与社交链接", meta: "GitHub · 邮箱 · 图标", body: footerBody },
  ];

  /* ------------------------------------------------------------------ */
  /* 渲染编辑器表单                                                      */
  /* ------------------------------------------------------------------ */
  function renderGroups() {
    if (!els.groups) return;
    if (els.panel) currentSidebarScroll = els.panel.scrollTop;
    var q = String(searchQuery || "").trim().toLowerCase();
    var openNow = {};
    els.groups.querySelectorAll("details.ed-group[open]").forEach(function (d) { openNow[d.dataset.group] = true; });
    if (!q && !skipOpenSync && !searchingNow && Object.keys(openNow).length) {
      openGroups = new Set(Object.keys(openNow));
    }

    var entries = GROUP_DEFS.map(function (g) {
      return { def: g, body: g.body() };
    });
    if (q) {
      entries = entries.filter(function (entry) {
        var hay = (entry.def.title + " " + entry.def.meta + " " + entry.body).toLowerCase();
        return hay.indexOf(q) > -1;
      });
    }

    var quicknav = '<nav class="ed-quicknav" aria-label="编辑分区">' + entries.map(function (entry) {
      return '<button type="button" class="ed-chip" data-scroll-group="' + entry.def.id + '">' + esc(entry.def.title) + "</button>";
    }).join("") + "</nav>";

    var groupsHtml = entries.map(function (entry) {
      var g = entry.def;
      var open = (q || openGroups.has(g.id)) ? " open" : "";
      return (
        '<details class="ed-group" data-group="' + g.id + '"' + open + ">" +
          '<summary class="ed-group__summary">' +
            '<span class="ed-group__title">' + esc(g.title) + "</span>" +
            '<span class="ed-group__meta">' + esc(g.meta) + "</span>" +
          "</summary>" +
          '<div class="ed-group__body">' + entry.body + "</div>" +
        "</details>"
      );
    }).join("");

    var resultNote = "";
    if (q) {
      resultNote = entries.length
        ? '<p class="ed-hint ed-hint--pad">找到 ' + entries.length + ' 个相关分组（已自动展开）</p>'
        : '<p class="ed-empty ed-empty--search">没有找到「' + esc(searchQuery.trim()) + '」相关的设置，换个词试试。</p>';
    }

    els.groups.innerHTML = quicknav + resultNote + groupsHtml;
    if (els.panel) els.panel.scrollTop = q ? 0 : currentSidebarScroll;
    searchingNow = !!q;
    skipOpenSync = false;
  }

  /* ------------------------------------------------------------------ */
  /* 字段更新、列表操作、上传                                            */
  /* ------------------------------------------------------------------ */
  function onFieldSet(target) {
    if (!target || !target.dataset || !target.dataset.path) return;
    var path = target.dataset.path;
    var val;
    if (target.type === "checkbox") val = target.checked;
    else val = target.value;
    setPath(state.site, path, val);
    // Live preview for theme switches without waiting for a reload.
    if (path === "theme.palette" && els.preview && els.preview.contentDocument) {
      els.preview.contentDocument.documentElement.setAttribute("data-palette", val);
    }
    if (path === "theme.style" && els.preview && els.preview.contentDocument) {
      els.preview.contentDocument.documentElement.setAttribute("data-style", val);
    }
    if (path === "theme.defaultMode" && els.preview && els.preview.contentDocument) {
      try { els.preview.contentDocument.documentElement.setAttribute("data-theme", val === "dark" ? "dark" : val === "light" ? "light" : (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")); } catch (e) {}
    }
    scheduleAutosave();
  }

  function moveItem(listPath, index, delta) {
    var arr = getPath(state.site, listPath);
    if (!Array.isArray(arr)) return;
    var to = index + delta;
    if (to < 0 || to >= arr.length) return;
    var tmp = arr[index];
    arr[index] = arr[to];
    arr[to] = tmp;
    commitChange({ rerender: true });
  }

  function removeItem(listPath, index) {
    var arr = getPath(state.site, listPath);
    if (!Array.isArray(arr)) return;
    arr.splice(index, 1);
    commitChange({ rerender: true });
  }

  function addStringItem(listPath) {
    var arr = getPath(state.site, listPath);
    if (!Array.isArray(arr)) { setPath(state.site, listPath, []); arr = getPath(state.site, listPath); }
    arr.push("");
    commitChange({ rerender: true });
  }

  function addObjectItem(listPath, defaultJson) {
    var arr = getPath(state.site, listPath);
    if (!Array.isArray(arr)) { setPath(state.site, listPath, []); arr = getPath(state.site, listPath); }
    var item;
    try { item = JSON.parse(defaultJson || "{}"); } catch (e) { item = {}; }
    arr.push(item);
    commitChange({ rerender: true });
  }

  function clearPath(path) {
    setPath(state.site, path, "");
    if (path === "site.ogImage") setPath(state.site, path, "");
    commitChange({ rerender: true, saveNow: true });
  }

  function readFileAsDataURL(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result)); };
      reader.onerror = function () { reject(new Error("读取文件失败")); };
      reader.readAsDataURL(file);
    });
  }

  function compressImage(file) {
    return new Promise(function (resolve, reject) {
      var objectUrl = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        try {
          var max = 1600;
          var w = img.naturalWidth || img.width;
          var h = img.naturalHeight || img.height;
          var ratio = Math.min(1, max / Math.max(w, h));
          w = Math.max(1, Math.round(w * ratio));
          h = Math.max(1, Math.round(h * ratio));
          var canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          var ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          URL.revokeObjectURL(objectUrl);
          resolve(canvas.toDataURL("image/webp", 0.82));
        } catch (err) {
          URL.revokeObjectURL(objectUrl);
          reject(err);
        }
      };
      img.onerror = function () {
        URL.revokeObjectURL(objectUrl);
        reject(new Error("图片无法解析"));
      };
      img.src = objectUrl;
    });
  }

  function safeBaseName(name) {
    var base = String(name || "file").replace(/\.[^.]+$/, "");
    base = base.replace(/[^a-zA-Z0-9\u4e00-\u9fa5_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 36);
    return base || "file";
  }

  function extensionFor(file, dataUrl) {
    var mime = String((dataUrl.match(/^data:([^;,]+)/) || [])[1] || file.type || "").toLowerCase();
    if (mime.indexOf("image/webp") === 0) return "webp";
    if (mime.indexOf("image/jpeg") === 0) return "jpg";
    if (mime.indexOf("image/png") === 0) return "png";
    if (mime.indexOf("image/svg") === 0) return "svg";
    if (mime.indexOf("image/gif") === 0) return "gif";
    if (mime.indexOf("image/avif") === 0) return "avif";
    var ext = (String(file.name || "").match(/\.([a-zA-Z0-9]+)$/) || [])[1];
    return (ext || "bin").toLowerCase();
  }

  function handleUpload(file) {
    if (!pendingUpload || !file) return;
    var targetPath = pendingUpload.path;
    var kind = pendingUpload.kind;
    pendingUpload = null;
    setStatus("正在处理上传…");

    var promise;
    if (kind === "image" && /^image\//i.test(file.type || "")) {
      if (file.type === "image/svg+xml" || file.type === "image/gif" || file.size <= 320 * 1024) {
        promise = readFileAsDataURL(file);
      } else {
        promise = compressImage(file).catch(function () { return readFileAsDataURL(file); });
      }
    } else {
      promise = readFileAsDataURL(file);
    }

    promise.then(function (dataUrl) {
      var ext = extensionFor(file, dataUrl);
      var assetPath = "assets/uploads/" + safeBaseName(file.name) + "-" + Date.now().toString(36) + "." + ext;
      state.assets[assetPath] = dataUrl;
      setPath(state.site, targetPath, assetPath);
      if (persistDraft()) {
        setStatus("已上传并保存，正在刷新预览…");
        schedulePreviewReload(250);
      }
      renderGroups();
      toast("已保存到 assets/uploads/");
    }).catch(function (err) {
      toast("上传失败：" + (err && err.message ? err.message : "未知错误"));
      setStatus("上传失败");
    });
  }

  /* ------------------------------------------------------------------ */
  /* 导出 / 导入 / 重置                                                  */
  /* ------------------------------------------------------------------ */
  function buildConfigJs(site) {
    var date = new Date().toISOString().slice(0, 10);
    return (
      "/* =====================================================================\n" +
      "   空白个人主页模板 · config.js\n" +
      "   由可视化编辑器发布于 " + date + "。\n" +
      "   内容也可以直接修改；或者再次打开 editor.html 编辑、上传并发布。\n" +
      "   ===================================================================== */\n\n" +
      "window.SITE = " + JSON.stringify(site, null, 2) + ";\n"
    );
  }

  function downloadText(filename, text, mime) {
    var blob = new Blob([text], { type: mime || "text/plain;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  function timestampName() {
    var d = new Date();
    var p = function (n) { return String(n).padStart(2, "0"); };
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + "-" + p(d.getHours()) + p(d.getMinutes());
  }

  function exportConfig() {
    downloadText("config.js", buildConfigJs(state.site), "text/javascript;charset=utf-8");
    toast("已导出 config.js（上传的图片需通过「发布到 GitHub」一并提交）");
  }

  function exportBackup() {
    var data = { version: STORE_VERSION, exportedAt: new Date().toISOString(), site: state.site, assets: state.assets };
    downloadText("site-backup-" + timestampName() + ".json", JSON.stringify(data, null, 2), "application/json;charset=utf-8");
    toast("已导出完整备份（含上传的图片）");
  }

  function importBackupFile(file) {
    if (!file) return;
    readFileAsDataURL(file).then(function (dataUrl) {
      var raw = "";
      try {
        var base64 = dataUrl.split(",")[1] || "";
        raw = decodeURIComponent(escape(atob(base64)));
      } catch (e) { raw = ""; }
      if (!raw) { try { raw = atob(dataUrl.split(",")[1] || ""); } catch (e) {} }
      var data = JSON.parse(raw);
      if (!data || !data.site) throw new Error("不是有效的备份文件");
      state.site = mergeWithDefaults(clone(DEFAULT_SITE), data.site);
      state.assets = (data.assets && typeof data.assets === "object") ? data.assets : {};
      if (persistDraft()) {
        renderGroups();
        reloadPreview();
        setStatus("已导入备份并保存草稿");
        toast("已导入备份");
      }
    }).catch(function (err) {
      alert("导入失败：" + (err && err.message ? err.message : "无法读取这个文件"));
    });
  }

  function resetDraft() {
    if (!window.confirm("确定清除本地草稿，回到 config.js 的当前内容吗？")) return;
    localStorage.removeItem(DRAFT_KEY);
    state.site = clone(DEFAULT_SITE);
    state.assets = {};
    draftLoaded = false;
    renderGroups();
    reloadPreview();
    setStatus("已清除草稿，正在显示 config.js 当前内容");
    toast("已清除本地草稿");
  }

  /* ------------------------------------------------------------------ */
  /* 发布到 GitHub                                                       */
  /* ------------------------------------------------------------------ */
  function readRepoDefaults() {
    var owner = "", repo = "";
    var host = location.hostname || "";
    var ghMatch = /github\.com\/([^/]+)\/([^/#]+)/i.exec((state.site.footer && state.site.footer.repo && state.site.footer.repo.url) || "");
    if (ghMatch) { owner = ghMatch[1]; repo = ghMatch[2].replace(/\.git$/i, ""); }
    if (!owner && /\.github\.io$/i.test(host)) {
      owner = host.replace(/\.github\.io$/i, "");
      repo = host;
    }
    return { owner: owner, repo: repo, branch: "main" };
  }

  function openPublishModal() {
    var defaults = readRepoDefaults();
    els.ghOwner.value = defaults.owner;
    els.ghRepo.value = defaults.repo;
    els.ghBranch.value = defaults.branch;
    var savedLocal = "";
    try { savedLocal = localStorage.getItem(TOKEN_LOCAL_KEY) || ""; } catch (e) {}
    var savedSession = "";
    try { savedSession = sessionStorage.getItem(TOKEN_SESSION_KEY) || ""; } catch (e) {}
    els.ghToken.value = savedLocal || savedSession || "";
    els.ghRemember.checked = !!savedLocal;
    els.publishStatus.hidden = true;
    els.publishStatus.textContent = "";
    els.publishModal.hidden = false;
    document.body.classList.add("ed-modal-open");
    setTimeout(function () { els.ghToken.focus(); }, 40);
  }

  function closePublishModal() {
    if (publishing) return;
    els.publishModal.hidden = true;
    document.body.classList.remove("ed-modal-open");
  }

  function setPublishStatus(text, kind) {
    els.publishStatus.hidden = !text;
    els.publishStatus.textContent = text || "";
    els.publishStatus.className = "ed-publish-status" + (kind ? " is-" + kind : "");
  }

  function utf8ToBase64(str) {
    var bytes = new TextEncoder().encode(str);
    var bin = "";
    var chunk = 0x8000;
    for (var i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }

  function dataUrlToBase64(dataUrl) {
    var idx = String(dataUrl || "").indexOf(",");
    return idx >= 0 ? dataUrl.slice(idx + 1) : String(dataUrl || "");
  }

  function publishToGitHub() {
    if (publishing) return;
    var owner = els.ghOwner.value.trim();
    var repo = els.ghRepo.value.trim();
    var branch = els.ghBranch.value.trim() || "main";
    var token = els.ghToken.value.trim();
    if (!owner || !repo || !token) {
      setPublishStatus("请填写仓库所有者、仓库名称和 Token。", "error");
      return;
    }
    try {
      if (els.ghRemember.checked) {
        localStorage.setItem(TOKEN_LOCAL_KEY, token);
        sessionStorage.removeItem(TOKEN_SESSION_KEY);
      } else {
        localStorage.removeItem(TOKEN_LOCAL_KEY);
        sessionStorage.setItem(TOKEN_SESSION_KEY, token);
      }
    } catch (e) {}

    var base = "https://api.github.com/repos/" + encodeURIComponent(owner) + "/" + encodeURIComponent(repo);
    function gh(path, options) {
      options = options || {};
      var headers = {
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "Authorization": "Bearer " + token,
      };
      if (options.body) headers["Content-Type"] = "application/json";
      return fetch(base + path, {
        method: options.method || "GET",
        headers: headers,
        body: options.body,
      }).then(function (res) {
        return res.text().then(function (text) {
          var data = null;
          try { data = text ? JSON.parse(text) : null; } catch (e) {}
          if (!res.ok) {
            var msg = (data && data.message) ? data.message : (res.status + " " + res.statusText);
            throw new Error(msg);
          }
          return data;
        });
      });
    }

    publishing = true;
    els.publishGo.disabled = true;
    els.publishGo.textContent = "发布中…";
    setPublishStatus("正在读取仓库信息…");

    (function run() {
      var branchPath = branch.split("/").map(encodeURIComponent).join("/");
      return Promise.resolve()
        .then(function () { return gh("/git/ref/heads/" + branchPath); })
        .then(function (ref) {
          if (!ref || !ref.object || !ref.object.sha) throw new Error("找不到分支 " + branch);
          var commitSha = ref.object.sha;
          return gh("/git/commits/" + commitSha).then(function (commit) {
            return { commitSha: commitSha, treeSha: commit.tree.sha };
          });
        })
        .then(function (baseInfo) {
          pruneAssets();
          var assetEntries = Object.keys(state.assets || {}).map(function (p) { return [p, state.assets[p]]; });
          var files = [];
          var chain = Promise.resolve();
          assetEntries.forEach(function (entry, idx) {
            chain = chain.then(function () {
              setPublishStatus("上传文件 " + (idx + 1) + " / " + assetEntries.length + "：" + entry[0]);
              return gh("/git/blobs", { method: "POST", body: JSON.stringify({ content: dataUrlToBase64(entry[1]), encoding: "base64" }) })
                .then(function (blob) { files.push({ path: entry[0], mode: "100644", type: "blob", sha: blob.sha }); });
            });
          });
          return chain.then(function () {
            setPublishStatus("写入 config.js…");
            var content = utf8ToBase64(buildConfigJs(state.site));
            return gh("/git/blobs", { method: "POST", body: JSON.stringify({ content: content, encoding: "base64" }) })
              .then(function (blob) {
                files.push({ path: "config.js", mode: "100644", type: "blob", sha: blob.sha });
                return { baseInfo: baseInfo, files: files };
              });
          });
        })
        .then(function (r) {
          setPublishStatus("创建提交…");
          return gh("/git/trees", { method: "POST", body: JSON.stringify({ base_tree: r.baseInfo.treeSha, tree: r.files }) })
            .then(function (tree) {
              return gh("/git/commits", {
                method: "POST",
                body: JSON.stringify({
                  message: "Update site content via visual editor",
                  tree: tree.sha,
                  parents: [r.baseInfo.commitSha],
                }),
              });
            })
            .then(function (newCommit) {
              return gh("/git/refs/heads/" + branchPath, {
                method: "PATCH",
                body: JSON.stringify({ sha: newCommit.sha, force: false }),
              }).then(function () { return newCommit; });
            });
        })
        .then(function (newCommit) {
          setPublishStatus("发布成功！提交 " + String(newCommit.sha || "").slice(0, 7) + " 已推送到 " + owner + "/" + repo + "。" + "GitHub Pages 大约 1 分钟后更新。", "ok");
          setStatus("已发布到 GitHub · 约 1 分钟后线上更新");
          toast("已发布到 GitHub，稍等约 1 分钟刷新线上网站");
        })
        .catch(function (err) {
          var msg = err && err.message ? err.message : "未知错误";
          if (/401|Bad credentials/i.test(msg)) msg += "（Token 无效或已过期）";
          else if (/403|Resource not accessible/i.test(msg)) msg += "（请确认 Token 对该仓库有 Contents: Read and write 权限）";
          else if (/404/i.test(msg)) msg += "（请确认仓库名、分支和 Token 权限）";
          setPublishStatus("发布失败：" + msg, "error");
        })
        .then(function () {
          publishing = false;
          els.publishGo.disabled = false;
          els.publishGo.textContent = "开始发布";
        });
    })();
  }

  function saveAndPreview() {
    clearTimeout(autosaveTimer);
    clearTimeout(previewTimer);
    if (persistDraft()) {
      reloadPreview("manual");
      setStatus("已保存并刷新右侧预览");
      toast("草稿已保存，右侧预览正在刷新");
    }
  }

  function handleShortcut(e) {
    var mod = e.metaKey || e.ctrlKey;
    if (e.key === "Escape" && !els.publishModal.hidden) { closePublishModal(); return; }
    if (mod && !els.publishModal.hidden) return;
    if (!mod && !e.altKey && e.key === "/") {
      var target = e.target;
      var tag = target && target.tagName ? target.tagName.toLowerCase() : "";
      if (tag !== "input" && tag !== "textarea" && tag !== "select" && !(target && target.isContentEditable)) {
        e.preventDefault();
        if (els.search) { els.search.focus(); els.search.select(); }
        return;
      }
    }
    if (mod && (e.key === "s" || e.key === "S")) {
      e.preventDefault();
      saveAndPreview();
      return;
    }
    if (mod && e.key === "Enter") {
      e.preventDefault();
      openPublishModal();
      return;
    }
    if (e.key === "Escape" && els.search && document.activeElement === els.search && els.search.value) {
      els.search.value = "";
      searchQuery = "";
      if (els.searchClear) els.searchClear.hidden = true;
      renderGroups();
    }
  }

  /* ------------------------------------------------------------------ */
  /* 事件绑定                                                            */
  /* ------------------------------------------------------------------ */
  function bindEvents() {
    els.groups.addEventListener("input", function (e) {
      var target = e.target;
      if (target && target.dataset && target.dataset.path && target.type !== "checkbox" && target.tagName !== "SELECT") {
        onFieldSet(target);
      }
    });
    els.groups.addEventListener("change", function (e) {
      var target = e.target;
      if (target && target.dataset && target.dataset.path && (target.type === "checkbox" || target.tagName === "SELECT")) {
        onFieldSet(target);
      }
    });

    els.groups.addEventListener("click", function (e) {
      var scrollBtn = e.target.closest("[data-scroll-group]");
      if (scrollBtn) {
        var id = scrollBtn.getAttribute("data-scroll-group");
        var details = els.groups.querySelector('details.ed-group[data-group="' + id + '"]');
        if (details) {
          details.open = true;
          openGroups.add(id);
          details.scrollIntoView({ behavior: "smooth", block: "start" });
        }
        return;
      }
      var btn = e.target.closest("[data-action]");
      if (!btn) return;
      var action = btn.getAttribute("data-action");
      if (action === "move-up" || action === "move-down") {
        moveItem(btn.getAttribute("data-path"), Number(btn.getAttribute("data-index")), action === "move-up" ? -1 : 1);
      } else if (action === "remove-item") {
        removeItem(btn.getAttribute("data-path"), Number(btn.getAttribute("data-index")));
      } else if (action === "add-string") {
        addStringItem(btn.getAttribute("data-path"));
      } else if (action === "add-object") {
        addObjectItem(btn.getAttribute("data-path"), btn.getAttribute("data-default"));
      } else if (action === "clear") {
        clearPath(btn.getAttribute("data-path"));
      } else if (action === "upload") {
        pendingUpload = {
          path: btn.getAttribute("data-upload-path"),
          kind: btn.getAttribute("data-upload-kind") || "image",
          accept: btn.getAttribute("data-upload-accept") || "",
        };
        els.fileInput.accept = pendingUpload.kind === "image" ? "image/*" : (pendingUpload.accept || ".pdf,.doc,.docx,.ppt,.pptx,.zip,.txt,.md");
        els.fileInput.value = "";
        els.fileInput.click();
      }
    });

    els.fileInput.addEventListener("change", function () {
      if (els.fileInput.files && els.fileInput.files[0]) handleUpload(els.fileInput.files[0]);
    });

    // Toolbar
    els.save.addEventListener("click", saveAndPreview);
    els.reset.addEventListener("click", resetDraft);
    els.exportConfig.addEventListener("click", exportConfig);
    els.exportBackup.addEventListener("click", exportBackup);
    els.importBackup.addEventListener("click", function () { els.importFile.value = ""; els.importFile.click(); });
    els.importFile.addEventListener("change", function () {
      if (els.importFile.files && els.importFile.files[0]) importBackupFile(els.importFile.files[0]);
    });

    // Search, expand/collapse
    var searchTimer = null;
    if (els.search) {
      els.search.addEventListener("input", function () {
        searchQuery = els.search.value;
        if (els.searchClear) els.searchClear.hidden = !searchQuery;
        clearTimeout(searchTimer);
        searchTimer = setTimeout(function () {
          if (els.panel) els.panel.scrollTop = 0;
          renderGroups();
        }, 90);
      });
    }
    if (els.searchClear) {
      els.searchClear.addEventListener("click", function () {
        if (!els.search) return;
        els.search.value = "";
        searchQuery = "";
        els.searchClear.hidden = true;
        renderGroups();
        els.search.focus();
      });
    }
    function setAllGroups(open) {
      openGroups = new Set(open ? GROUP_DEFS.map(function (g) { return g.id; }) : []);
      skipOpenSync = true;
      if (searchQuery) {
        searchQuery = "";
        if (els.search) els.search.value = "";
        if (els.searchClear) els.searchClear.hidden = true;
      }
      renderGroups();
    }
    if (els.expandAll) els.expandAll.addEventListener("click", function () { setAllGroups(true); });
    if (els.collapseAll) els.collapseAll.addEventListener("click", function () { setAllGroups(false); });

    // Publish modal
    els.publishOpen.addEventListener("click", openPublishModal);
    els.publishModal.addEventListener("click", function (e) {
      if (e.target.closest("[data-close-modal]")) closePublishModal();
    });
    els.publishGo.addEventListener("click", publishToGitHub);
    document.addEventListener("keydown", handleShortcut);

    // Mobile view toggle
    if (els.toggleView) {
      els.toggleView.addEventListener("click", function () {
        var layout = document.querySelector(".ed-layout");
        var showingPreview = layout.classList.toggle("preview-mode");
        els.toggleView.textContent = showingPreview ? "继续编辑" : "预览";
      });
    }
  }

  /* ------------------------------------------------------------------ */
  /* 启动                                                                */
  /* ------------------------------------------------------------------ */
  function init() {
    els = {
      status: $("ed-status"),
      panel: $("ed-panel"),
      groups: $("ed-groups"),
      preview: $("ed-preview"),
      save: $("ed-save"),
      reset: $("ed-reset"),
      exportConfig: $("ed-export-config"),
      exportBackup: $("ed-export-backup"),
      importBackup: $("ed-import-backup"),
      importFile: $("ed-import-file"),
      fileInput: $("ed-file-picker"),
      search: $("ed-search"),
      searchClear: $("ed-search-clear"),
      expandAll: $("ed-expand-all"),
      collapseAll: $("ed-collapse-all"),
      publishOpen: $("ed-publish-open"),
      publishModal: $("ed-publish-modal"),
      publishGo: $("ed-publish-go"),
      publishStatus: $("ed-publish-status"),
      ghOwner: $("ed-gh-owner"),
      ghRepo: $("ed-gh-repo"),
      ghBranch: $("ed-gh-branch"),
      ghToken: $("ed-gh-token"),
      ghRemember: $("ed-gh-remember"),
      toggleView: $("ed-toggle-view"),
      toast: $("ed-toast"),
    };
    loadDraft();
    renderGroups();
    bindEvents();
    if (els.preview) {
      els.preview.addEventListener("load", function () {
        if (pendingPreviewScroll) {
          try { els.preview.contentWindow.scrollTo(0, pendingPreviewScroll); } catch (e) {}
          pendingPreviewScroll = 0;
        }
        if (previewReloadMode === "auto") {
          setStatus("草稿已自动保存 · 预览已更新");
        }
        previewReloadMode = "";
      });
    }
    setStatus(draftLoaded ? "正在预览本地草稿" : "正在使用 config.js（尚未保存草稿）");
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();