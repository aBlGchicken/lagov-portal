document.addEventListener("DOMContentLoaded", async function () {
  "use strict";

  var root = document.getElementById("staff-root");
  if (!root) return;

  var L = window.LAGOV;
  var esc = L.esc;
  var $ = function (id) { return document.getElementById(id); };

  var loginView = $("login-view");
  var dashView = $("dash-view");
  var loginErr = $("login-error");
  var modal = $("modal");
  var modalBody = $("modal-body");

  var apps = [];
  var current = null;
  var staffName = "";

  function showLoginError(msg) {
    loginErr.textContent = msg;
    loginErr.hidden = false;
  }

  if (!L.configured) {
    $("login-form").hidden = true;
    showLoginError("Brak konfiguracji bazy danych. Uzupełnij plik js/config.js.");
    return;
  }

  var sb = L.client;

  async function enter(user) {
    var r = await sb.from("staff").select("display_name").eq("user_id", user.id).maybeSingle();
    if (r.error || !r.data) {
      await sb.auth.signOut();
      loginView.hidden = false;
      dashView.hidden = true;
      showLoginError("To konto nie ma uprawnień urzędnika.");
      return;
    }
    staffName = r.data.display_name || user.email;
    $("staff-name").textContent = "Zalogowano jako: " + staffName;
    loginView.hidden = true;
    dashView.hidden = false;
    await load();
  }

  async function load() {
    var r = await sb
      .from("applications")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1000);
    if (r.error) {
      console.error(r.error);
      apps = [];
    } else {
      apps = r.data || [];
    }
    render();
  }

  function render() {
    var counts = { pending: 0, in_review: 0, approved: 0, rejected: 0 };
    apps.forEach(function (a) { if (counts[a.status] !== undefined) counts[a.status]++; });

    $("stats").innerHTML = Object.keys(L.STATUS)
      .map(function (k) {
        return '<div class="stat"><span class="stat-num">' + counts[k] + '</span><span class="stat-label">' + esc(L.STATUS[k].label) + "</span></div>";
      })
      .join("");

    var fs = $("filter-status").value;
    var ft = $("filter-type").value;
    var q = $("filter-search").value.trim().toLowerCase();

    var list = apps.filter(function (a) {
      if (fs && a.status !== fs) return false;
      if (ft && a.type !== ft) return false;
      if (q) {
        var hay = (a.ref_number + " " + a.applicant_name + " " + (a.contact || "")).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    $("app-rows").innerHTML = list
      .map(function (a) {
        var st = L.STATUS[a.status] || { label: a.status, cls: "" };
        return (
          '<tr data-id="' + esc(a.id) + '">' +
          "<td><code>" + esc(a.ref_number) + "</code></td>" +
          "<td>" + esc(L.TYPES[a.type] || a.type) + "</td>" +
          "<td>" + esc(a.applicant_name) + "</td>" +
          "<td>" + esc(L.fmtDate(a.created_at)) + "</td>" +
          '<td><span class="badge ' + st.cls + '">' + esc(st.label) + "</span></td>" +
          "</tr>"
        );
      })
      .join("");

    $("empty-msg").hidden = list.length > 0;
  }

  function openModal(id) {
    current = apps.find(function (a) { return a.id === id; });
    if (!current) return;

    var data = current.data || {};
    var dl = Object.keys(data)
      .map(function (k) { return "<dt>" + esc(k) + "</dt><dd>" + esc(data[k]) + "</dd>"; })
      .join("");

    var options = Object.keys(L.STATUS)
      .map(function (k) {
        return '<option value="' + k + '"' + (k === current.status ? " selected" : "") + ">" + esc(L.STATUS[k].label) + "</option>";
      })
      .join("");

    modalBody.innerHTML =
      "<h2>" + esc(current.ref_number) + "</h2>" +
      '<p class="muted">' + esc(L.TYPES[current.type] || current.type) + " | " + esc(L.fmtDate(current.created_at)) + "</p>" +
      '<dl class="meta">' +
      "<dt>Wnioskodawca</dt><dd>" + esc(current.applicant_name) + "</dd>" +
      "<dt>Kontakt</dt><dd>" + esc(current.contact || "brak") + "</dd>" +
      dl +
      (current.reviewed_by ? "<dt>Ostatnio zmienił</dt><dd>" + esc(current.reviewed_by) + "</dd>" : "") +
      "</dl>" +
      '<div class="field"><label for="m-status">Status</label><select id="m-status">' + options + "</select></div>" +
      '<div class="field"><label for="m-note">Komentarz dla wnioskodawcy (widoczny publicznie po wpisaniu numeru)</label>' +
      '<textarea id="m-note" rows="4" maxlength="1000">' + esc(current.staff_note || "") + "</textarea></div>" +
      '<div class="modal-actions"><button class="btn btn-primary" id="m-save" type="button">Zapisz zmiany</button>' +
      '<span class="muted" id="m-msg"></span></div>';

    $("m-save").addEventListener("click", saveCurrent);
    modal.hidden = false;
  }

  async function saveCurrent() {
    var btn = $("m-save");
    var msg = $("m-msg");
    btn.disabled = true;
    msg.textContent = "Zapisywanie...";

    var patch = {
      status: $("m-status").value,
      staff_note: $("m-note").value.trim() || null,
      reviewed_by: staffName
    };

    var r = await sb.from("applications").update(patch).eq("id", current.id).select().maybeSingle();
    btn.disabled = false;

    if (r.error || !r.data) {
      console.error(r.error);
      msg.textContent = "Nie udało się zapisać zmian.";
      return;
    }

    var idx = apps.findIndex(function (a) { return a.id === current.id; });
    if (idx !== -1) apps[idx] = r.data;
    current = r.data;
    msg.textContent = "Zapisano.";
    render();
  }

  function closeModal() { modal.hidden = true; current = null; }

  $("login-form").addEventListener("submit", async function (e) {
    e.preventDefault();
    loginErr.hidden = true;
    var btn = e.target.querySelector("button[type=submit]");
    btn.disabled = true;
    var r = await sb.auth.signInWithPassword({
      email: $("email").value.trim(),
      password: $("password").value
    });
    btn.disabled = false;
    if (r.error) {
      showLoginError("Nieprawidłowy e-mail lub hasło.");
      return;
    }
    $("password").value = "";
    await enter(r.data.user);
  });

  $("logout-btn").addEventListener("click", async function () {
    await sb.auth.signOut();
    apps = [];
    dashView.hidden = true;
    loginView.hidden = false;
  });

  $("refresh-btn").addEventListener("click", load);
  $("filter-status").addEventListener("change", render);
  $("filter-type").addEventListener("change", render);
  $("filter-search").addEventListener("input", render);

  $("app-rows").addEventListener("click", function (e) {
    var tr = e.target.closest("tr");
    if (tr) openModal(tr.getAttribute("data-id"));
  });

  $("modal-close").addEventListener("click", closeModal);
  modal.addEventListener("click", function (e) { if (e.target === modal) closeModal(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !modal.hidden) closeModal(); });

  var session = await sb.auth.getSession();
  if (session.data && session.data.session) {
    await enter(session.data.session.user);
  }
});
