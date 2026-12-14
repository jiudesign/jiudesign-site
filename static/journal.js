// 포트폴리오 일지 — 블로그 글 복사 버튼
(function () {
  function textOf(sel) {
    var el = document.querySelector(sel.trim());
    return el ? el.textContent.replace(/\s+$/g, "") : "";
  }
  function copy(text, btn) {
    var done = function () {
      var label = btn.dataset.label || btn.textContent;
      btn.dataset.label = label;
      btn.textContent = "복사됨 ✓";
      btn.classList.add("is-done");
      setTimeout(function () {
        btn.textContent = label;
        btn.classList.remove("is-done");
      }, 1600);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallback(text, done); });
    } else {
      fallback(text, done);
    }
  }
  function fallback(text, done) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (e) {}
    document.body.removeChild(ta);
    done();
  }
  document.querySelectorAll("[data-copy]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var text = btn.getAttribute("data-copy").split(",").map(textOf).filter(Boolean).join("\n\n");
      if (text) copy(text, btn);
    });
  });
})();
