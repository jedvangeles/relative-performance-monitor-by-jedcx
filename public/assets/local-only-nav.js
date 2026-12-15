(function () {
  "use strict";

  function isLocal() {
    var hostname = window.location.hostname;

    return (
      window.location.protocol === "file:" ||
      !hostname ||
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname === "::1" ||
      hostname.endsWith(".local")
    );
  }

  var local = isLocal();

  document.querySelectorAll("[data-local-only]").forEach(function (element) {
    if (local) {
      element.removeAttribute("hidden");
      return;
    }

    element.setAttribute("hidden", "");
  });
})();
