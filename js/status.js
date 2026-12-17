document.addEventListener("DOMContentLoaded", function () {
  "use strict";

  var form = document.getElementById("status-form");
  if (!form) return;

  var L = window.LAGOV;
  var esc = L.esc;
  var input = document.getElementById("ref");
  var out = document.getElementById("status-result");
  var btn = form.querySelector("button[type=submit]");

  function showMessage(cls, text) {
    out.innerHTML = '<div class="' + cls + '">' + esc(text) + "</div>";
  }

  function render(row) {
    var st = L.STATUS[row.status] || { label: row.status, cls: "" };
    var reviewDone = row.status !== "pending";
    var decided = row.status === "approved" || row.status === "rejected";

    var steps = [
      { label: "Wniosek złożony", done: true },
      { label: "W trakcie rozpatrywania", done: reviewDone },
      { label: row.status === "rejected" ? "Odrzucony" : "Zatwierdzony", done: decided }
    ];

    var progress = steps
      .map(function (s) {
        return '<li class="' + (s.done ? "done" : "") + '"><span class="dot"></span>' + esc(s.label) + "</li>";
      })
      .join("");

    var note = row.staff_note
      ? '<div class="staff-note"><strong>Komentarz urzędnika</strong><p>' + esc(row.staff_note) + "</p></div>"
      : "";

    out.innerHTML =
      '<div class="status-card">' +
      '<div class="status-top"><div><p class="muted small">Numer zgłoszenia</p><p class="ref">' +
      esc(row.ref_number) +
      '</p></div><span class="badge ' + st.cls + '">' + esc(st.label) + "</span></div>" +
      '<dl class="meta">' +
      "<dt>Rodzaj</dt><dd>" + esc(L.TYPES[row.type] || row.type) + "</dd>" +
      "<dt>Złożono</dt><dd>" + esc(L.fmtDate(row.created_at)) + "</dd>" +
      "<dt>Ostatnia aktualizacja</dt><dd>" + esc(L.fmtDate(row.updated_at)) + "</dd>" +
      "</dl>" +
      '<ol class="progress">' + progress + "</ol>" +
      note +
      "</div>";
  }

  async function lookup(raw) {
    var ref = String(raw || "").trim().toUpperCase();
    if (!ref) return;

    if (!L.configured) {
      showMessage("form-error", "Strona nie jest jeszcze połączona z bazą danych.");
      return;
    }

    btn.disabled = true;
    showMessage("muted", "Sprawdzanie...");

    var res = await L.client.rpc("check_status", { p_ref: ref });
    btn.disabled = false;

    if (res.error) {
      console.error(res.error);
      showMessage("form-error", "Wystąpił błąd podczas sprawdzania. Spróbuj ponownie za chwilę.");
      return;
    }

    if (!res.data || res.data.length === 0) {
      showMessage("form-error", "Nie znaleziono zgłoszenia o takim numerze. Sprawdź, czy numer jest wpisany w całości.");
      return;
    }

    render(res.data[0]);
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    lookup(input.value);
  });

  var fromUrl = new URLSearchParams(window.location.search).get("ref");
  if (fromUrl) {
    input.value = fromUrl;
    lookup(fromUrl);
  }
});
