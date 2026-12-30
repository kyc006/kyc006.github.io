(function () {
  "use strict";
  function boot(code) {
    var s = document.createElement("script");
    s.textContent = code;
    document.body.appendChild(s);
  }
  function fail(err) {
    var msg = err && err.message ? err.message : String(err || "未知错误");
    console.error("我的小站启动失败：" + msg);
  }
  (async function () {
    try {
      if (typeof DecompressionStream === "undefined") throw new Error("当前浏览器不支持 DecompressionStream");
      var res = await fetch("js/journal-v4.b64.txt", { cache: "no-cache" });
      if (!res.ok) throw new Error("加载脚本包失败（HTTP " + res.status + "）");
      var b64 = (await res.text()).replace(/\s+/g, "");
      var bin = atob(b64);
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      var stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
      var code = await new Response(stream).text();
      boot(code);
    } catch (err) {
      fail(err);
    }
  })();
})();
