// 포트폴리오 일지 — 블로그 글 인라인 편집 (대표님 전용)
// 저장은 GitHub 토큰(저장소 Contents 쓰기 권한)이 있어야만 됩니다. 토큰은 이 브라우저에만 저장됩니다.
(function () {
  var TOKEN_KEY = "jd-gh-token";

  // 관리자 토큰 설정: 주소에 ?admin=1 (입력/변경), ?admin=0 (삭제)
  try {
    var params = new URLSearchParams(location.search);
    if (params.has("admin")) {
      if (params.get("admin") === "0") {
        localStorage.removeItem(TOKEN_KEY);
        alert("편집 모드를 껐습니다.");
      } else {
        var cur = localStorage.getItem(TOKEN_KEY) || "";
        var t = window.prompt(
          "GitHub 토큰을 붙여넣으세요 (저장소 Contents: 읽기·쓰기 권한).\n이 브라우저에만 저장되며, 입력하면 편집 버튼이 보입니다.",
          cur
        );
        if (t !== null) {
          if (t.trim()) localStorage.setItem(TOKEN_KEY, t.trim());
          else localStorage.removeItem(TOKEN_KEY);
        }
      }
      params.delete("admin");
      history.replaceState(null, "", location.pathname + (params.toString() ? "?" + params : "") + location.hash);
    }
  } catch (e) {}

  var root = document.querySelector(".jr__post");
  if (!root) return;
  var token = localStorage.getItem(TOKEN_KEY);
  if (!token) return; // 토큰 없으면 편집 UI를 아예 숨긴다
  document.body.classList.add("jr-can-edit");

  var fields = {
    title: root.querySelector('[data-jr-field="title"]'),
    body: root.querySelector('[data-jr-field="body"]'),
    tags: root.querySelector('[data-jr-field="tags"]')
  };
  var btnEdit = root.querySelector('[data-jr="edit"]');
  var btnSave = root.querySelector('[data-jr="save"]');
  var btnCancel = root.querySelector('[data-jr="cancel"]');
  var msg = root.querySelector('[data-jr="msg"]');
  var editors = {};

  function show(el, on) { if (el) el.hidden = !on; }
  function setMsg(text, kind) {
    if (!msg) return;
    msg.textContent = text || "";
    msg.hidden = !text;
    msg.dataset.kind = kind || "";
  }
  function autoGrow(t) {
    if (!t || t.tagName !== "TEXTAREA") return;
    var fit = function () { t.style.height = "auto"; t.style.height = (t.scrollHeight + 4) + "px"; };
    fit(); t.addEventListener("input", fit);
  }

  function enterEdit() {
    editors.title = document.createElement("input");
    editors.title.type = "text";
    editors.title.className = "jr__input";
    editors.title.value = fields.title.textContent.trim();

    editors.body = document.createElement("textarea");
    editors.body.className = "jr__textarea";
    editors.body.value = fields.body.textContent.replace(/\s+$/, "");

    editors.tags = document.createElement("textarea");
    editors.tags.className = "jr__textarea jr__textarea--tags";
    editors.tags.value = fields.tags.getAttribute("data-jr-raw") || "";

    ["title", "body", "tags"].forEach(function (k) {
      fields[k].hidden = true;
      fields[k].parentNode.appendChild(editors[k]);
      autoGrow(editors[k]);
    });
    show(btnEdit, false); show(btnSave, true); show(btnCancel, true);
    setMsg("태그는 # 없이 띄어쓰기로 구분하세요.", "info");
    editors.title.focus();
  }

  function exitEdit() {
    ["title", "body", "tags"].forEach(function (k) {
      if (editors[k] && editors[k].parentNode) editors[k].parentNode.removeChild(editors[k]);
      if (fields[k]) fields[k].hidden = false;
    });
    editors = {};
    show(btnEdit, true); show(btnSave, false); show(btnCancel, false);
  }

  function b64utf8(str) {
    var bytes = new TextEncoder().encode(str), bin = "";
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }
  function headers() {
    return {
      "Authorization": "Bearer " + token,
      "Accept": "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28"
    };
  }

  function save() {
    var repo = root.dataset.repo, branch = root.dataset.branch || "main", path = root.dataset.path;
    if (!repo || !path) { setMsg("저장 설정이 없습니다.", "error"); return; }
    var payload = {
      title: editors.title.value.trim(),
      body: editors.body.value.replace(/\s+$/, ""),
      tags: editors.tags.value.split(/\s+/).map(function (s) { return s.replace(/^#/, "").trim(); }).filter(Boolean)
    };
    setMsg("저장 중…", "info");
    show(btnSave, false);
    var api = "https://api.github.com/repos/" + repo + "/contents/" +
      path.split("/").map(encodeURIComponent).join("/");

    fetch(api + "?ref=" + encodeURIComponent(branch), { headers: headers() })
      .then(function (r) {
        if (r.status === 200) return r.json();
        if (r.status === 404) return null;
        return r.json().then(function (e) { throw new Error(e.message || ("조회 실패 " + r.status)); });
      })
      .then(function (existing) {
        var body = {
          message: "일지 수정: " + (payload.title || path),
          content: b64utf8(JSON.stringify(payload, null, 2)),
          branch: branch
        };
        if (existing && existing.sha) body.sha = existing.sha;
        return fetch(api, { method: "PUT", headers: headers(), body: JSON.stringify(body) });
      })
      .then(function (r) {
        if (!r.ok) return r.json().then(function (e) { throw new Error(e.message || ("저장 실패 " + r.status)); });
        return r.json();
      })
      .then(function () {
        fields.title.textContent = payload.title;
        fields.body.textContent = payload.body;
        fields.tags.setAttribute("data-jr-raw", payload.tags.join(" "));
        fields.tags.textContent = payload.tags.map(function (t) { return "#" + t; }).join(" ");
        exitEdit();
        setMsg("저장됐습니다. 2~5분 뒤 사이트에 반영됩니다.", "ok");
      })
      .catch(function (err) {
        show(btnSave, true);
        setMsg("저장 실패: " + (err.message || err) + " — 토큰의 저장소 쓰기 권한을 확인하세요.", "error");
      });
  }

  if (btnEdit) btnEdit.addEventListener("click", enterEdit);
  if (btnCancel) btnCancel.addEventListener("click", function () { exitEdit(); setMsg("", ""); });
  if (btnSave) btnSave.addEventListener("click", save);
})();
