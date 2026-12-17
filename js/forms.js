document.addEventListener("DOMContentLoaded", function () {
  "use strict";

  var form = document.getElementById("app-form");
  if (!form) return;

  var L = window.LAGOV;
  var result = document.getElementById("result");
  var errBox = document.getElementById("form-error");
  var submitBtn = form.querySelector("button[type=submit]");
  var RESERVED = ["applicant_name", "contact", "website"];

  function showError(msg) {
    errBox.textContent = msg;
    errBox.hidden = false;
    errBox.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    errBox.hidden = true;

    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    // Pole pułapka dla botów: człowiek go nie widzi i nie wypełnia.
    if (form.elements.website && form.elements.website.value) return;

    if (!L.configured) {
      showError("Strona nie jest jeszcze połączona z bazą danych. Skontaktuj się z administratorem.");
      return;
    }

    var data = {};
    Array.prototype.forEach.call(form.elements, function (el) {
      if (!el.name || RESERVED.indexOf(el.name) !== -1) return;
      var key = el.getAttribute("data-label") || el.name;
      if (el.type === "checkbox") {
        data[key] = el.checked ? "Tak" : "Nie";
      } else if (String(el.value).trim() !== "") {
        data[key] = String(el.value).trim();
      }
    });

    var originalText = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = "Wysyłanie...";

    var res = await L.client.rpc("submit_application", {
      p_type: form.getAttribute("data-type"),
      p_name: form.elements.applicant_name.value.trim(),
      p_contact: form.elements.contact ? form.elements.contact.value.trim() : "",
      p_data: data
    });

    submitBtn.disabled = false;
    submitBtn.textContent = originalText;

    if (res.error || !res.data) {
      console.error(res.error);
      showError("Nie udało się wysłać wniosku. Sprawdź dane i spróbuj ponownie za chwilę.");
      return;
    }

    var ref = res.data;
    document.getElementById("ref-value").textContent = ref;
    document.getElementById("status-link").setAttribute("href", "status.html?ref=" + encodeURIComponent(ref));
    form.hidden = true;
    result.hidden = false;
    result.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  var copyBtn = document.getElementById("copy-ref");
  if (copyBtn) {
    copyBtn.addEventListener("click", function () {
      var ref = document.getElementById("ref-value").textContent;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(ref).then(function () {
          copyBtn.textContent = "Skopiowano";
          setTimeout(function () { copyBtn.textContent = "Kopiuj"; }, 2000);
        });
      }
    });
  }
});
