/* =====================================================================
   空白个人主页模板 · 站点内容配置
   =====================================================================
   这是你的网站里唯一需要填写的文件（也可以直接用 editor.html 可视化编辑）。

   怎么改：
     · 用引号包住的文字就是内容，直接替换引号里的字。
     · 以 // 开头的是注释，可读可删。
     · 复制一个 { ... } 块就能新增一项；删掉整块就是移除一项。
     · 修改后保存，刷新页面即可看到效果。
     · 不想碰代码？打开 editor.html，在可视化面板里修改、上传图片，
       保存草稿后可以直接发布到 GitHub。

   默认内容都是中性的占位文字，没有套用任何人的个人经历。
   ===================================================================== */

const SITE = {

  /* ===== 1. 外观 =================================================== */
  theme: {
    palette: "slate",       // 配色："slate" | "forest" | "sunset" | "violet" | "rose" | "ocean" | "mono"
    style: "soft",          // 形状："soft"（圆角柔和）| "flat"（扁平编辑风）
    defaultMode: "auto",    // 默认明暗："auto"（跟随系统）| "light" | "dark"
    font: "system",         // "system" 或 Google 字体名，例如 "Inter"
  },

  guide: { show: false },   // 模板原来的引导框，这里关掉
  community: { show: false, label: "", url: "" },

  /* ===== 2. 站点信息（浏览器标签页 / 分享卡片 / SEO） ============== */
  site: {
    url: "https://kyc006.github.io/",
    title: "你的名字 · 个人主页",
    description: "一个可以自己编辑、自己上传内容的个人主页模板。",
    ogImage: "assets/img/og-image.svg",
    locale: "zh-CN",
  },

  /* ===== 3. 导航栏 ================================================= */
  nav: {
    brand: "你的名字",
    showThemeToggle: true,
    showDotRail: true,
    commandPalette: true,
  },

  /* ===== 4. 首屏 =================================================== */
  hero: {
    statusText: "欢迎来到我的主页",
    statusOpen: true,
    eyebrow: "你好，我是",
    name: "你的名字",
    nameHighlight: "名字",
    tagline: "这里写一句介绍自己的话。这个故事由我自己来填写。",
    typewriter: false,
    primaryCta:   { label: "看看我的项目", href: "#projects" },
    secondaryCta: { label: "关于我",       href: "#about" },
    cv: { show: false, label: "下载简历", file: "" },
    glanceTitle: "一眼看到",
    glance: [
      { icon: "map-pin",  label: "坐标",   value: "写你的城市",   href: "#about" },
      { icon: "briefcase", label: "经历",   value: "我走过的路",   href: "#experience" },
      { icon: "folder",   label: "项目",   value: "我做过的事",   href: "#projects" },
      { icon: "mail",     label: "联系",   value: "和我聊聊",     href: "#contact" },
    ],
  },

  /* ===== 5. 区块顺序与开关 ========================================
     show: true 显示，false 隐藏；整行上下移动可以调整顺序；
     nav 是导航栏里显示的名字，id 请不要改动。 */
  sections: [
    { id: "about",        nav: "关于",     show: true  },
    { id: "widgets",      nav: "小挂件",   show: true  },
    { id: "projects",     nav: "项目",     show: true  },
    { id: "experience",   nav: "经历",     show: true  },
    { id: "education",    nav: "学习",     show: true  },
    { id: "skills",       nav: "技能",     show: true  },
    { id: "gallery",      nav: "相册",     show: true  },
    { id: "writing",      nav: "文章",     show: false },
    { id: "now",          nav: "此刻",     show: false },
    { id: "stats",        nav: "数字",     show: false },
    { id: "testimonials", nav: "评价",     show: false },
    { id: "contact",      nav: "联系",     show: true  },
  ],

  /* ===== 6. 关于 =================================================== */
  about: {
    intro: "关于我",
    photo: "assets/img/portrait.svg",
    photoAlt: "头像占位图",
    paragraphs: [
      "在这里写第一段自我介绍。",
      "再写一点关于你的故事、兴趣，或者正在做的事。",
    ],
    interests: [],
    quickFacts: [],
  },

  /* ===== 7. 小挂件（实时更新的小组件） ============================ */
  widgets: {
    intro: "会自己更新的一点小东西",
    progress: {
      show: true,
      label: "今年",
    },
    clock: {
      show: true,
      label: "此刻",
    },
    weather: {
      show: true,
      label: "天气",
      city: "",          // 例如 "成都"；留空时显示提示
    },
    github: {
      show: true,
      label: "GitHub",
      username: "",      // 例如 "kyc006"；留空时显示提示
    },
    note: {
      show: true,
      label: "一句",
      quotes: [],        // 你自己的句子列表；留空时显示提示，点击卡片可换一句
    },
  },

  /* ===== 8. 经历 =================================================== */
  experience: {
    intro: "我走过的路",
    items: [],
  },

  /* ===== 9. 学习 =================================================== */
  education: {
    intro: "我在哪里学习",
    items: [],
  },

  /* ===== 10. 技能 ================================================== */
  skills: {
    intro: "我会的东西",
    groups: [],
  },

  /* ===== 11. 项目 ================================================== */
  projects: {
    filters: true,
    intro: "做过的一些事",
    items: [],
  },

  /* ===== 12. 相册 ================================================== */
  gallery: {
    intro: "一些画面",
    items: [],
  },

  /* ===== 13. 文章 ================================================== */
  writing: {
    intro: "写下的字",
    items: [],
  },

  /* ===== 14. 此刻 ================================================== */
  now: {
    intro: "最近在做",
    items: [],
  },

  /* ===== 15. 数字 ================================================== */
  stats: {
    intro: "一些数字",
    items: [],
  },

  /* ===== 16. 评价 ================================================== */
  testimonials: {
    intro: "别人怎么说",
    items: [],
  },

  /* ===== 17. 联系 ================================================== */
  contact: {
    intro: "联系",
    heading: "说声你好",
    text: "如果你想和我聊聊，欢迎写信给我。",
    email: "hello@example.com",
    emailButtonLabel: "发邮件",
    form: false,
    formAction: "",
  },

  /* ===== 18. 页脚 ================================================== */
  footer: {
    tagline: "这里是我的个人主页。",
    repo: {
      label: "GitHub 仓库",
      url: "https://github.com/kyc006/kyc006.github.io",
    },
    showCredit: true,
  },

  /* ===== 19. 社交链接 ==============================================
     图标可选：github | linkedin | x | instagram | dribbble | mastodon
              | bluesky | youtube | codepen | globe | mail
     url 留空即可隐藏。 */
  social: [],
};

window.SITE = SITE;