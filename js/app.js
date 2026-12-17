(function () {
  "use strict";

  var cfg = window.LAGOV_CONFIG || {};
  var configured =
    typeof cfg.SUPABASE_URL === "string" &&
    cfg.SUPABASE_URL.indexOf("https://") === 0 &&
    typeof cfg.SUPABASE_ANON_KEY === "string" &&
    cfg.SUPABASE_ANON_KEY.length > 20 &&
    !!window.supabase;

  var client = configured
    ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY)
    : null;

  function esc(value) {
    return String(value === null || value === undefined ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  var STATUS = {
    pending: { label: "Oczekuje na rozpatrzenie", cls: "st-pending" },
    in_review: { label: "W trakcie rozpatrywania", cls: "st-review" },
    approved: { label: "Zatwierdzone", cls: "st-approved" },
    rejected: { label: "Odrzucone", cls: "st-rejected" }
  };

  var TYPES = {
    business: "Business Registration",
    id: "ID Document",
    license: "License / Permit",
    complaint: "Complaint / Contact"
  };

  function fmtDate(iso) {
    try {
      return new Date(iso).toLocaleString("pl-PL", { dateStyle: "medium", timeStyle: "short" });
    } catch (e) {
      return iso;
    }
  }

  window.LAGOV = {
    configured: configured,
    client: client,
    esc: esc,
    STATUS: STATUS,
    TYPES: TYPES,
    fmtDate: fmtDate
  };

  document.addEventListener("DOMContentLoaded", function () {
    var warn = document.getElementById("config-warning");
    if (warn && !configured) warn.hidden = false;

    var toggle = document.getElementById("nav-toggle");
    var nav = document.getElementById("main-nav");
    if (toggle && nav) {
      toggle.addEventListener("click", function () {
        var open = nav.classList.toggle("open");
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
      });
    }
  });
})();
