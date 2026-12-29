(function ($) {
  "use strict";

  var SUPPORT_PORTAL_URL = "https://support.ruckuswireless.com/";
  var SELECTOR_LABEL_TEXT = "Select AP/ZD models";
  var UNL_FALLBACK_IMG = "img/unl-logo.png";
  var ZD_FALLBACK_IMG = "img/zd_img.png";
  var THEME_STORAGE_KEY = "fwDeckTheme";

  var UPGRADE_HINTS = {
    "200.19": "Direct upgrade supported from 200.15+; verify AP/ICX matrix before maintenance window.",
    "200.18": "Direct upgrade from 200.14+ recommended; confirm Wi-Fi 5 APs are off-cluster.",
    "200.16": "Breaking change: removes Wi-Fi 5 AP support; stage/migrate legacy APs first.",
    "10.5": "Check ZD1200 minimum base release and AP-specific intermediate hop notes."
  };

  function escapeHtml(str) {
    return $("<div>").text(str || "").html();
  }

  function parseModels(attrValue) {
    return (attrValue || "")
      .split(",")
      .map(function (s) { return s.trim(); })
      .filter(Boolean);
  }

  function getPlatform($li) {
    var explicit = ($li.attr("data-platform") || "").trim().toLowerCase();
    if (explicit === "unleashed" || explicit === "zonedirector") return explicit;
    var title = $li.find("strong").first().text().toLowerCase();
    return title.indexOf("zonedirector") !== -1 ? "zonedirector" : "unleashed";
  }

  function getReleaseKey(title) {
    var m = title.match(/(200\.\d+|10\.\d+|9\.\d+|8\.\d+|7\.\d+)/);
    return m ? m[1] : "";
  }

  function buildWifiTag(platform, releaseKey, isWifi5Drop) {
    if (platform !== "unleashed") return "";
    var minorMatch = releaseKey.match(/^200\.(\d+)/);
    var minorVer = minorMatch ? parseInt(minorMatch[1], 10) : -1;

    if (isWifi5Drop || minorVer === 16) {
      return '<span class="badge-wifi-drop">Wi-Fi 6 (Wi-Fi 5 dropped)</span>';
    }
    if (minorVer >= 17) {
      return '<span class="badge-wifi-drop">Wi-Fi 6/6E/7</span>';
    }
    return '<span class="badge-wifi-drop">Wi-Fi 5 (802.11ac)</span>';
  }

  function renameSelectorLabel() {
    $("#placeHolder .ft-field > .ft-label").each(function () {
      if ($(this).text().trim() !== SELECTOR_LABEL_TEXT) {
        $(this).text(SELECTOR_LABEL_TEXT);
      }
    });
  }

  function hydrateCards($container) {
    $container.find("> li").each(function () {
      var $li = $(this);
      if ($li.data("uxHydrated")) return;
      $li.data("uxHydrated", true);

      var platform = getPlatform($li);
      $li.attr("data-platform", platform);

      var fallbackImg = platform === "zonedirector" ? ZD_FALLBACK_IMG : UNL_FALLBACK_IMG;
      var titleText = $li.find("strong").first().text().trim();
      var notesHref = $li.find("a").first().attr("href") || SUPPORT_PORTAL_URL;
      var lines = [];

      $li.find("> i").each(function () {
        var t = $(this).text().trim();
        if (t) lines.push(t);
      });

      var models = parseModels($li.attr("data-AP-Model"));
      var releaseKey = getReleaseKey(titleText);
      var isWifi5Drop = lines.some(function (l) { return /wi-fi 5 ap support removed/i.test(l); });
      var scaleLine = lines.find(function (l) { return /scales up to/i.test(l); }) || "";
      var gwLine = lines.find(function (l) { return /gateway mode/i.test(l); }) || "";
      var swLine = lines.find(function (l) { return /switches/i.test(l); }) || "";

      var pills = [];
      if (platform === "unleashed") {
        var scaleMatch = scaleLine.match(/scales up to\s+([^.]+)/i);
        pills.push('<span class="fw-pill">Scale: ' + escapeHtml(scaleMatch ? scaleMatch[1] : "128 APs (150 Dedicated)") + '</span>');
        pills.push('<span class="fw-pill">Gateway Mode: 50 APs</span>');
        if (swLine) pills.push('<span class="fw-pill">' + escapeHtml(swLine.replace(/^Supports\s+/i, "")) + '</span>');
      } else {
        var zdModels = models.filter(function (m) { return /^ZD\d+/i.test(m); });
        if (zdModels.length) pills.push('<span class="fw-pill">Controllers: ' + escapeHtml(zdModels.join(", ")) + '</span>');
      }

      var upgradeNote = UPGRADE_HINTS[releaseKey] || (
        platform === "zonedirector"
          ? "Verify controller-to-AP compatibility and backup config before upgrading."
          : "Confirm AP/Master minimum hop version in release notes before upgrading."
      );

      var apChips = models.map(function (m) {
        return '<span class="fw-ap-chip" data-model="' + escapeHtml(m.toLowerCase()) + '">' + escapeHtml(m) + '</span>';
      }).join("");

      $li.html([
        '<div class="fw-title-row">',
          '<strong>' + escapeHtml(titleText) + '</strong>',
          buildWifiTag(platform, releaseKey, isWifi5Drop),
          '<img class="fw-badge" src="' + fallbackImg + '" alt="RUCKUS ' + platform + ' icon" loading="lazy">',
        '</div>',
        '<div class="fw-links">',
          '<a target="_blank" rel="noopener" href="' + escapeHtml(notesHref) + '">Release Notes</a>',
          '<a target="_blank" rel="noopener" href="' + SUPPORT_PORTAL_URL + '">Download Firmware</a>',
        '</div>',
        '<div class="fw-upgrade-hint">Upgrade Path: ' + escapeHtml(upgradeNote) + '</div>',
        gwLine ? '<i>' + escapeHtml(gwLine) + '</i>' : '',
        '<div class="fw-pills">' + pills.join("") + '</div>',
        '<details class="fw-ap-details">',
          '<summary>Supported APs (' + models.length + ')</summary>',
          '<div class="fw-ap-grid">' + apChips + '</div>',
        '</details>'
      ].join(""));
    });
  }

  function syncSelectedChips($container) {
    var selected = [];
    $("#placeHolder .ft-selected li").each(function () {
      var tag = $(this).text().trim().toLowerCase();
      if (tag && selected.indexOf(tag) === -1) selected.push(tag);
    });

    $container.find(".fw-ap-chip").each(function () {
      var model = String($(this).data("model") || "");
      $(this).toggleClass("is-selected", selected.indexOf(model) !== -1);
    });
  }

  function initThemeToggle() {
    var $themeBtn = $("#themeToggle");
    if (!$themeBtn.length) return;

    function syncLabel() {
      var isLight = document.documentElement.getAttribute("data-theme") === "light";
      $themeBtn.text(isLight ? "Dark Mode" : "Light Mode");
    }

    syncLabel();

    $themeBtn.on("click", function () {
      var isLight = document.documentElement.getAttribute("data-theme") === "light";
      var next = isLight ? "dark" : "light";
      document.documentElement.setAttribute("data-theme", next);
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch (e) {
        // Ignore storage restrictions (e.g., private browsing / file:// policies)
      }
      syncLabel();
    });
  }

  $(function () {
    var $container = $("#container");
    if (!$container.length) return;

    hydrateCards($container);
    renameSelectorLabel();
    syncSelectedChips($container);
    initThemeToggle();

    $(document).on("click", "#placeHolder, #reset", function () {
      window.setTimeout(function () {
        renameSelectorLabel();
        syncSelectedChips($container);
      }, 20);
    });
  });
})(jQuery);