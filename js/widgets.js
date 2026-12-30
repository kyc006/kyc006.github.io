/* =====================================================================
   widgets.js — 会自己更新的小挂件
   ---------------------------------------------------------------------
   1. 此刻：24 小时时间罗盘 + 本地时间、日期与问候（每秒刷新，无需网络）
   2. 天气：Open-Meteo 免费接口，含天气图标、体感、湿度与风速（无需 Key）
   3. GitHub：公开接口读取用户名、仓库数与最近更新（无需 Token）
   4. 一句：从你自己写的句子中随机抽一句，点击换一句
   5. 今年进度：自动计算今年走过的百分比与剩余天数（无需设置）

   所有动态内容都用 textContent 写入，不把外部数据当作 HTML 执行。
   ===================================================================== */
(function () {
  "use strict";

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  var WEATHER = {
    0: ["晴", "☀️", "sun"],
    1: ["大致晴朗", "🌤️", "sun"],
    2: ["多云", "⛅", "cloud"],
    3: ["阴", "☁️", "cloud"],
    45: ["雾", "🌫️", "cloud"],
    48: ["雾凇", "🌫️", "cloud"],
    51: ["毛毛雨", "🌦️", "rain"],
    53: ["毛毛雨", "🌦️", "rain"],
    55: ["毛毛雨", "🌦️", "rain"],
    56: ["冻毛毛雨", "🌧️", "rain"],
    57: ["冻毛毛雨", "🌧️", "rain"],
    61: ["小雨", "🌧️", "rain"],
    63: ["中雨", "🌧️", "rain"],
    65: ["大雨", "🌧️", "rain"],
    66: ["冻雨", "🌧️", "rain"],
    67: ["冻雨", "🌧️", "rain"],
    71: ["小雪", "🌨️", "snow"],
    73: ["中雪", "🌨️", "snow"],
    75: ["大雪", "❄️", "snow"],
    77: ["雪粒", "❄️", "snow"],
    80: ["阵雨", "🌦️", "rain"],
    81: ["阵雨", "🌦️", "rain"],
    82: ["强阵雨", "🌧️", "rain"],
    85: ["阵雪", "🌨️", "snow"],
    86: ["阵雪", "❄️", "snow"],
    95: ["雷雨", "⛈️", "rain"],
    96: ["雷雨冰雹", "⛈️", "rain"],
    99: ["雷雨冰雹", "⛈️", "rain"],
  };

  function renderSection(d) {
    d = d || {};
    var cards = [];
    var pieces = [];

    // 5. 今年进度（放在最上面，横跨整行）
    if (d.progress && d.progress.show !== false) {
      pieces.push(
        '<article class="widget-progress" id="widget-progress">' +
          '<div class="widget-progress__head">' +
            '<span class="widget__label" id="widget-progress-label">' + esc(d.progress.label || "今年") + '</span>' +
            '<span class="widget__badge" id="widget-progress-pct">计算中…</span>' +
          '</div>' +
          '<div class="widget-progress__bar" id="widget-progress-track" role="progressbar" aria-label="今年进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">' +
            '<span class="widget-progress__fill" id="widget-progress-fill"></span>' +
          '</div>' +
          '<div class="widget__note widget-progress__note" id="widget-progress-note"></div>' +
        '</article>'
      );
    }

    if (d.clock && d.clock.show !== false) {
      cards.push(
        '<article class="widget widget--clock" data-widget="clock">' +
          '<div class="widget__head"><span class="widget__label">' + esc(d.clock.label || "此刻") + '</span><span class="widget__dot" aria-hidden="true"></span></div>' +
          '<div class="widget__clock">' +
            '<svg class="dial" viewBox="0 0 100 100" aria-hidden="true" focusable="false">' +
              '<circle class="dial__track" cx="50" cy="50" r="42"></circle>' +
              '<circle class="dial__ring" id="widget-clock-ring" cx="50" cy="50" r="42"></circle>' +
              '<circle class="dial__orb" id="widget-clock-orb" cx="50" cy="8" r="5.5"></circle>' +
              '<text class="dial__icon" id="widget-clock-icon" x="50" y="52" text-anchor="middle" dominant-baseline="middle">☀</text>' +
            '</svg>' +
            '<div class="widget__clock-main">' +
              '<div class="widget__time" id="widget-clock-time">--:--:--</div>' +
              '<div class="widget__meta widget__date" id="widget-clock-date">正在读取时间…</div>' +
              '<div class="widget__note" id="widget-clock-greeting"></div>' +
            '</div>' +
          '</div>' +
        '</article>'
      );
    }

    if (d.weather && d.weather.show !== false) {
      var city = String(d.weather.city || "").trim();
      cards.push(
        '<article class="widget widget--weather" data-widget="weather">' +
          '<div class="widget__head"><span class="widget__label">' + esc(d.weather.label || "天气") + '</span><span class="widget__badge" id="widget-weather-badge">' + (city ? "实时" : "待设置") + '</span></div>' +
          '<div class="widget__big"><span id="widget-weather-icon" class="widget__emoji" aria-hidden="true">' + (city ? "🌤️" : "📍") + '</span><span id="widget-weather-temp">' + (city ? "—" : "") + "</span></div>" +
          '<div class="widget__meta" id="widget-weather-desc">' + (city ? "正在读取天气…" : "在编辑器里填一个城市") + "</div>" +
          '<div class="widget__meta widget__weather-extra" id="widget-weather-extra" hidden></div>' +
          '<div class="widget__note" id="widget-weather-city">' + (city ? esc(city) : "") + "</div>" +
        "</article>"
      );
    }

    if (d.github && d.github.show !== false) {
      var username = String(d.github.username || "").trim();
      cards.push(
        '<article class="widget widget--github" data-widget="github">' +
          '<div class="widget__head"><span class="widget__label">' + esc(d.github.label || "GitHub") + '</span><span class="widget__badge" id="widget-gh-badge">' + (username ? "公开数据" : "待设置") + '</span></div>' +
          '<div class="widget__gh">' +
            '<img class="widget__avatar" id="widget-gh-avatar" alt="" width="40" height="40" hidden>' +
            '<div><div class="widget__gh-name" id="widget-gh-name">' + (username ? "正在连接…" : "还没有填写用户名") + '</div>' +
            '<div class="widget__meta" id="widget-gh-stats">' + (username ? "" : "在编辑器里填 GitHub 用户名") + '</div></div>' +
          "</div>" +
          '<div class="widget__note widget__gh-latest" id="widget-gh-latest"></div>' +
        "</article>"
      );
    }

    if (d.note && d.note.show !== false) {
      var quotes = (d.note.quotes || []).filter(function (q) { return String(q || "").trim(); });
      cards.push(
        '<button type="button" class="widget widget--note" data-widget="note" id="widget-note" aria-label="换一句">' +
          '<span class="widget__head"><span class="widget__label">' + esc(d.note.label || "一句") + '</span><span class="widget__badge">点一下换一句</span></span>' +
          '<span class="widget__quote" id="widget-note-text">' + (quotes.length ? esc(quotes[0]) : "在编辑器里写下属于你的句子。") + "</span>" +
          '<span class="widget__note">' + (quotes.length ? "换一句" : "还没有句子") + "</span>" +
        "</button>"
      );
    }

    var all = pieces.concat(cards);
    if (!all.length) {
      return '<p class="empty-state reveal">所有小挂件都关掉了，可以在编辑器里重新打开。</p>';
    }

    return '<div class="widgets-grid reveal">' + all.join("") + "</div>";
  }

  function init() {
    var site = window.SITE || {};
    var w = site.widgets || {};

    /* ---------- 0. 今年进度 ---------- */
    var progressEl = document.getElementById("widget-progress");
    if (progressEl) {
      var pctEl = document.getElementById("widget-progress-pct");
      var fillEl = document.getElementById("widget-progress-fill");
      var trackEl = document.getElementById("widget-progress-track");
      var noteEl = document.getElementById("widget-progress-note");
      var paintProgress = function () {
        var now = new Date();
        var year = now.getFullYear();
        var start = new Date(year, 0, 1);
        var end = new Date(year + 1, 0, 1);
        var total = end - start;
        var elapsed = now - start;
        var ratio = Math.max(0, Math.min(1, elapsed / total));
        var pct = ratio * 100;
        var dayOfYear = Math.floor((new Date(year, now.getMonth(), now.getDate()) - start) / 86400000) + 1;
        var totalDays = Math.round(total / 86400000);
        var left = totalDays - dayOfYear;
        if (pctEl) pctEl.textContent = "已过 " + pct.toFixed(1) + "%";
        if (fillEl) fillEl.style.width = pct.toFixed(2) + "%";
        if (trackEl) trackEl.setAttribute("aria-valuenow", String(Math.round(pct)));
        if (noteEl) {
          noteEl.textContent = year + " 年 · 第 " + dayOfYear + " / " + totalDays + " 天 · " +
            (left > 0 ? "还剩 " + left + " 天" : "就是今天啦");
        }
      };
      paintProgress();
      setInterval(paintProgress, 60000);
    }

    /* ---------- 1. 此刻（时间罗盘） ---------- */
    var timeEl = document.getElementById("widget-clock-time");
    if (timeEl) {
      var dateEl = document.getElementById("widget-clock-date");
      var greetEl = document.getElementById("widget-clock-greeting");
      var ringEl = document.getElementById("widget-clock-ring");
      var orbEl = document.getElementById("widget-clock-orb");
      var iconEl = document.getElementById("widget-clock-icon");
      var weekdayNames = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
      var RING_LEN = 2 * Math.PI * 42;
      if (ringEl) {
        ringEl.style.strokeDasharray = RING_LEN.toFixed(2);
        ringEl.style.strokeDashoffset = RING_LEN.toFixed(2);
      }
      var tick = function () {
        var now = new Date();
        var h = now.getHours();
        var hh = String(h).padStart(2, "0");
        var mm = String(now.getMinutes()).padStart(2, "0");
        var ss = String(now.getSeconds()).padStart(2, "0");
        timeEl.textContent = hh + ":" + mm + ":" + ss;
        if (dateEl) {
          dateEl.textContent = (now.getMonth() + 1) + "月" + now.getDate() + "日 · " + weekdayNames[now.getDay()];
        }
        if (greetEl) {
          var g = h < 5 ? "夜深了，早点休息" : h < 9 ? "早上好" : h < 12 ? "上午好" : h < 14 ? "中午好" : h < 18 ? "下午好" : "晚上好";
          greetEl.textContent = g;
        }
        // 24 小时进度：凌晨在正上方，中午在正下方
        var dayFraction = (h * 3600 + now.getMinutes() * 60 + now.getSeconds()) / 86400;
        if (ringEl) {
          ringEl.style.strokeDashoffset = (RING_LEN * (1 - dayFraction)).toFixed(2);
        }
        if (orbEl) orbEl.setAttribute("transform", "rotate(" + (dayFraction * 360).toFixed(2) + " 50 50)");
        if (iconEl) {
          var daytime = h >= 6 && h < 18;
          iconEl.textContent = daytime ? "☀" : "☾";
          iconEl.classList.toggle("is-night", !daytime);
        }
      };
      tick();
      setInterval(tick, 1000);
    }

    /* ---------- 2. 天气 ---------- */
    var tempEl = document.getElementById("widget-weather-temp");
    if (tempEl && w.weather && String(w.weather.city || "").trim()) {
      var cityName = String(w.weather.city).trim();
      var descEl = document.getElementById("widget-weather-desc");
      var iconWeatherEl = document.getElementById("widget-weather-icon");
      var cityEl = document.getElementById("widget-weather-city");
      var badgeEl = document.getElementById("widget-weather-badge");
      var extraEl = document.getElementById("widget-weather-extra");
      var setWeatherText = function (desc, icon, kind) {
        if (descEl) descEl.textContent = desc;
        if (iconWeatherEl && icon) {
          iconWeatherEl.textContent = icon;
          iconWeatherEl.className = "widget__emoji" + (kind ? " is-" + kind : "");
        }
        if (badgeEl) badgeEl.textContent = "实时";
      };
      (function loadWeather() {
        fetch("https://geocoding-api.open-meteo.com/v1/search?name=" + encodeURIComponent(cityName) + "&count=1&language=zh&format=json")
          .then(function (res) {
            if (!res.ok) throw new Error("geocoding");
            return res.json();
          })
          .then(function (geo) {
            var place = geo.results && geo.results[0];
            if (!place) throw new Error("no-city");
            if (cityEl) cityEl.textContent = [place.name, place.admin1, place.country].filter(Boolean).slice(0, 3).join(" · ");
            return fetch(
              "https://api.open-meteo.com/v1/forecast?latitude=" + place.latitude + "&longitude=" + place.longitude +
              "&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code&timezone=auto"
            ).then(function (res) {
              if (!res.ok) throw new Error("forecast");
              return res.json();
            });
          })
          .then(function (data) {
            var cur = data.current;
            if (!cur) throw new Error("no-current");
            var info = WEATHER[cur.weather_code] || ["天气", "🌤️", "sun"];
            tempEl.textContent = Math.round(cur.temperature_2m) + "°";
            setWeatherText(info[0] + " · 体感 " + Math.round(cur.apparent_temperature) + "°", info[1], info[2]);
            if (extraEl && (cur.relative_humidity_2m != null || cur.wind_speed_10m != null)) {
              var bits = [];
              if (cur.relative_humidity_2m != null) bits.push("湿度 " + Math.round(cur.relative_humidity_2m) + "%");
              if (cur.wind_speed_10m != null) bits.push("风速 " + Math.round(cur.wind_speed_10m) + " km/h");
              extraEl.textContent = bits.join(" · ");
              extraEl.hidden = false;
            }
          })
          .catch(function () {
            tempEl.textContent = "—";
            setWeatherText("暂时读不到这里的天气", "🌥️", "cloud");
            if (badgeEl) badgeEl.textContent = "不可用";
            if (extraEl) extraEl.hidden = true;
          });
      })();
    }

    /* ---------- 3. GitHub ---------- */
    var ghName = document.getElementById("widget-gh-name");
    if (ghName && w.github && String(w.github.username || "").trim()) {
      var ghUser = String(w.github.username).trim();
      var ghStats = document.getElementById("widget-gh-stats");
      var ghAvatar = document.getElementById("widget-gh-avatar");
      var ghLatest = document.getElementById("widget-gh-latest");
      var ghBadge = document.getElementById("widget-gh-badge");
      var ghHeaders = { Accept: "application/vnd.github+json" };
      (function loadGithub() {
        Promise.all([
          fetch("https://api.github.com/users/" + encodeURIComponent(ghUser), { headers: ghHeaders }).then(function (r) {
            if (!r.ok) throw new Error("user");
            return r.json();
          }),
          fetch("https://api.github.com/users/" + encodeURIComponent(ghUser) + "/repos?sort=updated&per_page=1", { headers: ghHeaders })
            .then(function (r) { return r.ok ? r.json() : []; })
            .catch(function () { return []; }),
        ])
          .then(function (results) {
            var user = results[0];
            var repos = results[1];
            ghName.textContent = (user.name ? user.name + " · " : "") + "@" + user.login;
            if (ghStats) ghStats.textContent = (user.public_repos || 0) + " 个公开仓库 · " + (user.followers || 0) + " 位关注者";
            if (ghAvatar && user.avatar_url) {
              ghAvatar.src = user.avatar_url;
              ghAvatar.alt = user.login + " 的头像";
              ghAvatar.hidden = false;
            }
            if (ghLatest && repos && repos[0]) {
              ghLatest.textContent = "";
              var link = document.createElement("a");
              link.href = repos[0].html_url;
              link.target = "_blank";
              link.rel = "noopener noreferrer";
              link.textContent = "最近更新：" + repos[0].name;
              ghLatest.appendChild(link);
            }
            if (ghBadge) ghBadge.textContent = "公开数据";
          })
          .catch(function () {
            ghName.textContent = "@" + ghUser;
            if (ghStats) ghStats.textContent = "暂时读不到 GitHub 数据（可能触发了访问频率限制）";
            if (ghBadge) ghBadge.textContent = "不可用";
          });
      })();
    }

    /* ---------- 4. 一句 ---------- */
    var noteEl = document.getElementById("widget-note");
    if (noteEl && w.note) {
      var quotes = (w.note.quotes || []).map(function (q) { return String(q).trim(); }).filter(Boolean);
      var noteText = document.getElementById("widget-note-text");
      if (quotes.length && noteText) {
        var idx = Math.floor(Math.random() * quotes.length);
        var paint = function () {
          noteText.textContent = quotes[idx];
          noteEl.classList.remove("is-switching");
          void noteEl.offsetWidth;
          noteEl.classList.add("is-switching");
        };
        paint();
        noteEl.addEventListener("click", function () {
          if (quotes.length < 2) return;
          var next = idx;
          while (next === idx) next = Math.floor(Math.random() * quotes.length);
          idx = next;
          paint();
        });
      }
    }

    /* ---------- 5. 卡片跟随鼠标的光斑（纯装饰，尊重“减少动态效果”） ---------- */
    try {
      var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!reduce) {
        var cards = document.querySelectorAll(".glance, .widget, .widget-progress");
        Array.prototype.forEach.call(cards, function (card) {
          card.addEventListener("pointermove", function (e) {
            var r = card.getBoundingClientRect();
            card.style.setProperty("--mx", (e.clientX - r.left) + "px");
            card.style.setProperty("--my", (e.clientY - r.top) + "px");
            card.classList.add("has-pointer");
          });
          card.addEventListener("pointerleave", function () {
            card.classList.remove("has-pointer");
          });
        });
      }
    } catch (e) {}
  }

  window.KYCWidgets = { renderSection: renderSection, init: init };
})();
