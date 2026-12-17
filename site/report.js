(() => {
  const back = document.getElementById("portal-back");
  back.onclick = () => window.parent.postMessage("threads-report:back","*");
  const {account,portal} = JSON.parse(document.getElementById("dataset").textContent);
  if (portal?.example) {
    document.getElementById("access").textContent = "공개 글 예시";
    const link = document.createElement("a");
    link.href = account.profile;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = account.handle + " ↗";
    document.querySelector(".cover-acts").append(link);
  }
  if (portal?.temporary) {
    const notice = document.createElement("p");
    notice.className = "portal-notice";
    notice.setAttribute("role","status");
    notice.textContent = "이 브라우저에 저장할 수 없어 현재 탭에서만 볼 수 있어요.";
    document.getElementById("overview").after(notice);
  }
})();
