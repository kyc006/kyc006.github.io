/* =====================================================================
   draft.js — editor.html 保存的本地草稿预览
   ---------------------------------------------------------------------
   访客的浏览器里没有草稿，这里什么都不做，页面直接使用 config.js。
   你在自己的浏览器里用 editor.html 保存草稿后，这里会把草稿和本地上传
   的图片/文件替换进页面，让你在发布前看到效果。发布到 GitHub 后，
   线上访客看到的则是正式的 config.js 和 assets/ 文件。
   ===================================================================== */
(function () {
  "use strict";
  try {
    var raw = localStorage.getItem("kycSiteDraft");
    if (!raw) return;
    var draft = JSON.parse(raw);
    if (!draft || !draft.site || typeof draft.site !== "object") return;
    var assets = draft.assets && typeof draft.assets === "object" ? draft.assets : {};

    function resolve(value) {
      if (typeof value === "string") {
        return Object.prototype.hasOwnProperty.call(assets, value) ? assets[value] : value;
      }
      if (Array.isArray(value)) return value.map(resolve);
      if (value && typeof value === "object") {
        var out = {};
        for (var key in value) {
          if (Object.prototype.hasOwnProperty.call(value, key)) out[key] = resolve(value[key]);
        }
        return out;
      }
      return value;
    }

    window.SITE = resolve(draft.site);
    window.__KYC_DRAFT_ACTIVE__ = true;
  } catch (e) {
    if (window.console && console.warn) console.warn("本地草稿读取失败，已回退到 config.js：", e);
  }
})();
