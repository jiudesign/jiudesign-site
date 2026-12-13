// 대표 이미지를 누르면 전체 상세페이지를 화면 가득 보여줌. 뒤로 가기로도 닫힘
(() => {
  const dlg = document.getElementById("fullpage");
  if (!dlg || typeof dlg.showModal !== "function") return;
  const body = dlg.querySelector(".fullpage__body");
  const root = document.documentElement;

  const open = (push = true) => {
    if (dlg.open) return;
    dlg.showModal();
    root.classList.add("has-fullpage");
    body.scrollTop = 0;
    if (push && location.hash !== "#full") history.pushState({ fullpage: true }, "", "#full");
  };
  const close = () => {
    if (!dlg.open) return;
    if (history.state && history.state.fullpage) history.back();
    else dlg.close();
  };

  document.querySelectorAll("[data-fullpage-open]").forEach((b) => b.addEventListener("click", () => open()));
  dlg.querySelector("[data-fullpage-close]").addEventListener("click", close);
  // 바깥 여백(이미지 밖)을 누르면 닫기
  body.addEventListener("click", (e) => { if (e.target === body) close(); });
  // Esc 는 기본 동작 대신 같은 경로로 닫아 주소(#full)도 정리
  dlg.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
  dlg.addEventListener("close", () => root.classList.remove("has-fullpage"));

  window.addEventListener("popstate", () => {
    if (location.hash === "#full") open(false);
    else if (dlg.open) dlg.close();
  });
  if (location.hash === "#full") open(false);
})();
