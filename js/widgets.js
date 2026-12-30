/* =====================================================================
   widgets.js — 四个会自己更新的小挂件
   ---------------------------------------------------------------------
   1. 此刻：本地时间、日期与问候（每秒刷新，不需要网络）
   2. 天气：Open-Meteo 免费接口，按城市名实时获取（无需 API Key）
   3. GitHub：公开接口读取用户名、仓库数与最近更新（无需 Token）
   4. 一句：从你自己写的句子中随机抽一句，点击换一句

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
    0: ["晴", "☀️"],
    1: ["大致晴朗", "🌤️"],
    2: ["多云", "⛅"],
    3: ["阴", "☁️"],
    45: ["雾", "🌫️"],
    48: ["雾凇", "🌫️"],
    51: ["毛毛雨", "🌦️"],
    53: ["毛毛雨", "🌦️"],
    55: ["毛毛雨", "🌦️"],
    56: ["冻毛毛雨", "🌧️"],
    57: ["冻毛毛雨", "🌧️"],
    61: ["小雨", "🌧️"],
    63: ["中雨", "🌧️"],
    65: ["大雨", "🌧️"],
    66: ["冻雨", "🌧️"],
    67: ["冻雨", "🌧️"],
    71: ["小雪", "🌨️"],
    73: ["中雪", "🌨️"],
    75: ["大雪", "❄️"],
    77: ["雪粒", "❄️"],
    80: ["阵雨", "🌦️"],
    81: ["阵雨", "🌦️"],
    82: ["强阵雨", "🌧️"],
    85: ["阵雪", "🌨️"],
    86: ["阵雪", "❄️"],
    95: ["雷雨", "⛈️"],
    96: ["雷雨冰雹", "⛈️"],
    99: ["雷雨冰雹", "⛈️"],
  };

  function renderSection(d) {
    d = d || {};
    var cards = [];

    if (d.clock && d.clock.show !== false) {
      cards.push(
        '<article class="widget widget--clock" data-widget="clock">' +
          '<div class="widget__head"><span class="widget__label">' + esc(d.clock.label || "此刻") + '</span><span class="widget__dot" aria-hidden="true"></span></div>' +
          '<div class="widget__time" id="widget-clock-time">--:--:--</div>' +
          '<div class="widget__meta" id="widget-clock-date">正在读取时间…</div>' +
          '<div class="widget__note" id="widget-clock-greeting"></div>' +
        "</article>"
      );
    }

    if (d.weather && d.weather.show !== false) {
      var city = String(d.weather.city || "").trim();
      cards.push(
        '<article class="widget widget--weather" data-widget="weather">' +
          '<div class="widget__head"><span class="widget__label">' + esc(d.weather.label || "天气") + '</span><span class="widget__badge" id="widget-weather-badge">' + (city ? "实时" : "待设置") + '</span></div>' +
          '<div class="widget__big"><span id="widget-weather-icon" class="widget__emoji" aria-hidden="true">' + (city ? "🌤️" : "📍") + '</span><span id="widget-weather-temp">' + (city ? "—" : "") + "</span></div>" +
          '<div class="widget__meta" id="widget-weather-desc">' + (city ? "正在读取天气…" : "在编辑器里填一个城市") + "</div>" +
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

    if (!cards.length) {
      return '<p class="empty-state reveal">所有小挂件都关掉了，可以在编辑器里重新打开。</p>';
    }

    return '<div class="widgets-grid reveal">' + cards.join("") + "</div>";
  }

  function init() {
    var site = window.SITE || {};
    var w = site.widgets || {};

    /* ---------- 1. 此刻 ---------- */
    var timeEl = document.getElementById("widget-clock-time");
    if (timeEl) {
      var dateEl = document.getElementById("widget-clock-date");
      var greetEl = document.getElementById("widget-clock-greeting");
      var locale = (site.site && site.site.locale) || "zh-CN";
      var tick = function () {
        var now = new Date();
        var hh = String(now.getHours()).padStart(2, "0");
        var mm = String(now.getMinutes()).padStart(2, "0");
        var ss = String(now.getSeconds()).padStart(2, "0");
        timeEl.textContent = hh + ":" + mm + ":" + ss;
        if (dateEl) {
          try {
            dateEl.textContent = new Intl.DateTimeFormat(locale, {
              year: "numeric", month: "long", day: "numeric", weekday: "long",
            }).format(now);
          } catch (e) {
            dateEl.textContent = now.toLocaleDateString();
          }
        }
        if (greetEl) {
          var h = now.getHours();
          var g = h < 5 ? "夜深了，早点休息" : h < 9 ? "早上好" : h < 12 ? "上午好" : h < 14 ? "中午好" : h < 18 ? "下午好" : "晚上好";
          greetEl.textContent = g;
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
      var iconEl = document.getElementById("widget-weather-icon");
      var cityEl = document.getElementById("widget-weather-city");
      var badgeEl = document.getElementById("widget-weather-badge");
      var setWeatherText = function (desc, icon, place) {
        if (descEl) descEl.textContent = desc;
        if (iconEl && icon) iconEl.textContent = icon;
        if (cityEl && place) cityEl.textContent = place;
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
              "&current=temperature_2m,apparent_temperature,weather_code&timezone=auto"
            ).then(function (res) {
              if (!res.ok) throw new Error("forecast");
              return res.json();
            });
          })
          .then(function (data) {
            var cur = data.current;
            if (!cur) throw new Error("no-current");
            var info = WEATHER[cur.weather_code] || ["天气", "🌤️"];
            tempEl.textContent = Math.round(cur.temperature_2m) + "°";
            setWeatherText(info[0] + " · 体感 " + Math.round(cur.apparent_temperature) + "°", info[1]);
            if (badgeEl) badgeEl.textContent = "实时";
          })
          .catch(function () {
            tempEl.textContent = "—";
            setWeatherText("暂时读不到这里的天气", "🌥️");
            if (badgeEl) badgeEl.textContent = "不可用";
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
        var paint = function () { noteText.textContent = quotes[idx]; };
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
  }

  window.KYCWidgets = { renderSection: renderSection, init: init };
})();
