"use strict";
const $ = id => document.getElementById(id);
const {report: template, example, demo, prompt} = JSON.parse($("portal-data").textContent);
const marker = /(<script id="dataset" type="application\/json">)([\s\S]*?)(<\/script>)/;
const reportSource = JSON.parse(template.match(marker)[2]);
const threadHosts = new Set(["threads.com","www.threads.com","threads.net","www.threads.net"]);
const allowedMetrics = new Set(["views","likes","replies","reposts","quotes","shares","follows","visits"]);
const aiLinks = {ChatGPT:"https://chatgpt.com/",Claude:"https://claude.ai/new",Gemini:"https://gemini.google.com/app"};
const scene = mountIntro();
const storageKey = "threads-analysis:report:v1";
let reportUrl = "";
let repairText = "";
let lastButton;
let lastPosition = 0;
let saved = readSavedReport();
let savedToBrowser = Boolean(saved);

function threadURL(value, handle, post = false) {
  const url = new URL(value);
  if (url.protocol !== "https:" || !threadHosts.has(url.hostname) || url.port || url.username || url.password) {
    throw new Error("Threads HTTPS 주소를 확인해 주세요.");
  }
  const path = url.pathname.replace(/\/$/, "");
  const format = post ? /^\/@[a-z\d._]+\/post\/[a-z\d_-]+$/i : /^\/@[a-z\d._]+$/i;
  if (!format.test(path) || (handle && path.split("/")[1].toLowerCase() !== handle.toLowerCase())) {
    throw new Error(post ? "같은 계정의 Threads 원글 주소가 필요해요." : "Threads 프로필 주소를 입력해 주세요.");
  }
  return "https://www.threads.com" + path;
}

function readProfile() {
  const text = $("profile").value.trim();
  if (/^@?[a-z\d._]+$/i.test(text)) {
    return {profile:threadURL("https://www.threads.com/@" + text.replace(/^@/,""))};
  }
  const url = new URL(text.replace(/^(www\.)?threads\.(com|net)\//i,"https://$&"));
  if (url.pathname.includes("/post/")) {
    const post = threadURL(url.href, null, true);
    return {profile:post.split("/post/")[0], post};
  }
  return {profile:threadURL(url.href)};
}

function requireProfile() {
  const field = $("profile");
  try {
    const source = readProfile();
    field.removeAttribute("aria-invalid");
    status("profile-status","");
    return source;
  } catch {
    field.setAttribute("aria-invalid","true");
    status("profile-status","계정 이름을 입력하거나 @아이디가 보이는 Threads 링크를 붙여넣어요.",true);
    field.focus();
    return null;
  }
}

function latestThirtyDays(now = new Date()) {
  const calendar = new Intl.DateTimeFormat("en-CA", {
    timeZone:"Asia/Seoul", year:"numeric", month:"2-digit", day:"2-digit"
  });
  const parts = Object.fromEntries(calendar.formatToParts(now).map(({type,value}) => [type,value]));
  const firstDay = new Date(Date.UTC(+parts.year, +parts.month - 1, +parts.day - 29));
  return firstDay.toISOString().slice(0,10) + " ~ " + parts.year + "-" + parts.month + "-" + parts.day;
}

function status(id, value, error = false) {
  $(id).textContent = value;
  $(id).classList.toggle("is-error",error);
}

async function copy(text, success, field = $("manual")) {
  try {
    await navigator.clipboard.writeText(text);
    field.hidden = true;
    return success;
  } catch {
    field.value = text;
    field.hidden = false;
    field.focus();
    field.select();
    return "선택된 문구를 복사해 주세요.";
  }
}

function resetPrompt() {
  $("profile").removeAttribute("aria-invalid");
  $("copy").parentElement.classList.remove("copied");
  $("copy").querySelector("span").textContent="프롬프트 복사";
  $("manual").hidden=true;
  status("profile-status","");
  status("copy-status","");
}
$("profile").addEventListener("input",resetPrompt);
$("profile").onkeydown = event => {
  if (event.key==="Enter" && !event.isComposing) $("profile").blur();
};
$("help").onclick=()=>$("guide").showModal();
$("dismiss").onclick=$("understood").onclick=()=>$("guide").close();
$("copy-source-guide").onclick=async () => {
  const material = [
    "최근 30일 분석에 사용할 자료를 보내요. 아래 항목을 글마다 반복해요.",
    "프로필 주소\n",
    "원글 주소\n게시 날짜\n글 본문 또는 첨부한 캡처 번호\n확인한 반응 수치(있을 때만)\n",
    "이 자료에서 확인한 글만 분석해 주세요. 자료가 일부면 리포트에 분석 범위를 밝혀 주세요."
  ].join("\n\n");
  status("source-status",await copy(material,"복사했어요. 같은 AI 채팅에 붙여넣어요.",$("source-manual")));
};
for (const provider of document.querySelectorAll("[name=ai]")) {
  provider.addEventListener("change", () => {
    resetPrompt();
    $("setup").dataset.theme = provider.value;
    scene.choose(provider.value);
    $("guide-ai").textContent=provider.value + " 열기";
    $("ai-link").href = aiLinks[provider.value];
    $("ai-link").textContent = provider.value + " 열기 ↗";
  });
}

$("copy").onclick = async () => {
  const source = requireProfile();
  if (!source) return;
  const postHint = source.post ? "\n먼저 이 글의 날짜와 본문을 확인하고 분석 기간에 포함되면 참고해요. " + source.post : "";
  const text = prompt.replace("{{PROFILE}}",source.profile).replaceAll("{{PERIOD}}",latestThirtyDays()) + postHint;
  const feedback = await copy(text,"");
  status("copy-status",feedback);
  if (!feedback) {
    $("copy").parentElement.classList.add("copied");
    $("copy").querySelector("span").textContent="복사 완료";
    scene.flash();
  }
};
$("ai-link").addEventListener("click",event => {
  if (!requireProfile()) event.preventDefault();
});

function parse(text) {
  const trimmed = text.trim().replace(/^\uFEFF/,"");
  if (!trimmed) throw new Error("AI가 준 결과를 먼저 붙여넣어 주세요.");
  if (trimmed.length > 2000000) throw new Error("답변이 너무 길어요. 최근 30일에서 원글을 최대 30편으로 줄여 주세요.");
  try {
    return JSON.parse(trimmed);
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    try {
      if (!fenced) throw new Error();
      return JSON.parse(fenced[1]);
    } catch {
      throw new Error("AI 답변에서 완성된 리포트 코드를 찾지 못했어요.");
    }
  }
}

function object(value, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(label + " 항목을 확인해 주세요.");
  return value;
}
function string(value, label) {
  if (typeof value !== "string" || !value.trim()) throw new Error(label + " 항목이 비어 있어요.");
  return value.trim();
}
function list(value, label, min, max) {
  if (!Array.isArray(value) || value.length < min || value.length > max) throw new Error(label + " 항목의 개수를 확인해 주세요.");
  return value;
}
function fields(value, label, keys) {
  const item = object(value,label);
  return Object.fromEntries(keys.map(key => [key,string(item[key],label + "의 " + key)]));
}
function optionalText(value, key, result) {
  if (typeof value[key] === "string" && value[key].trim()) result[key] = value[key].trim();
}

function normalize(data) {
  object(data,"리포트");
  if (data.v !== undefined && data.v !== 1) throw new Error("이 리포트 형식의 버전을 확인해 주세요.");
  const input = object(data.account,"계정");
  const account = fields(input,"계정",["handle","profile","period","observed","headline"]);
  account.profile = threadURL(account.profile,account.handle);
  account.privateReport = input.privateReport === true;
  account.method = list(input.method,"집계 기준",1,12).map(line => string(line,"집계 기준"));
  const posts = list(data.posts,"분석할 원글",1,1000).map((item,i) => {
    const label = (i+1) + "번째 글";
    const post = fields(item,label,["title","date","category","url"]);
    const date = new Date(post.date);
    if (!/^\d{4}-\d\d-\d\d$/.test(post.date) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0,10) !== post.date) {
      throw new Error(label + "의 날짜를 YYYY-MM-DD 형식으로 적어 주세요.");
    }
    post.url = threadURL(post.url, account.handle,true);
    optionalText(item,"excerpt",post);
    if (["info","empathy","invite","identity","humor"].includes(item.role)) post.role = item.role;
    post.metrics = {};
    for (const [key,value] of Object.entries(object(item.metrics ?? item.publicMetrics ?? {},"반응 수치"))) {
      if (value == null) continue;
      if (!allowedMetrics.has(key) || !Number.isSafeInteger(value) || value < 0) {
        throw new Error(label + "의 반응 수치는 확인한 정수만 넣어 주세요.");
      }
      if (account.privateReport || !["follows","visits"].includes(key)) post.metrics[key] = value;
    }
    if (item.analysis !== undefined) {
      const analysis = object(item.analysis,"글 분석");
      post.analysis = {};
      for (const key of ["hook","reader","observation","brand"]) optionalText(analysis,key,post.analysis);
    }
    return post;
  }).sort((a,b) => b.date.localeCompare(a.date));
  const urls = new Set(posts.map(post => post.url));
  if (urls.size !== posts.length) throw new Error("같은 원글이 두 번 들어 있어요.");

  function example(value,label="근거 글") {
    const result = fields(value,label,["label","url"]);
    result.url = threadURL(result.url,account.handle,true);
    if (!urls.has(result.url)) throw new Error(label + "을 분석할 원글 목록에서도 확인할 수 있어야 해요.");
    for (const key of ["context","quote"]) optionalText(value,key,result);
    return result;
  }
  function evidence(value) {
    const item = fields(value,"평가 근거",["evidence"]);
    if (value.example) item.example = example(value.example);
    return item;
  }
  account.branding = list(input.branding,"브랜딩 근거",1,3).map(item => {
    const result = fields(item,"브랜딩 근거",["label","insight"]);
    if (item.examples) result.examples = list(item.examples,"브랜딩 사례",0,8).map(value=>example(value));
    return result;
  });
  if (input.perception) {
    account.perception = fields(input.perception,"독자 인상",["headline","insight","feedback"]);
    if (input.perception.example) account.perception.example = example(input.perception.example,"대표 글");
  }
  if (input.direction) {
    account.direction = fields(input.direction,"발행 계획",["verdict","assessment","measure"]);
    account.direction.plan = list(input.direction.plan,"발행 계획",1,4).map(item => {
      const group = fields(item,"발행 계획",["label"]);
      if (!Number.isSafeInteger(item.count) || item.count < 1) throw new Error("발행 계획의 글 수를 확인해 주세요.");
      group.count = item.count;
      return group;
    });
  }
  const review = input.principles || input.billyReview;
  if (review) {
    account.principles = fields(review,"체크리스트",["scope"]);
    account.principles.items = list(review.items,"체크리스트",1,12).map(item => {
      const check = fields(item,"체크리스트",["rule","status","advice"]);
      if (!["excellent","fair","weak","unverified","met","improve"].includes(check.status)) {
        throw new Error("‘" + check.rule + "’의 평가 상태를 확인해 주세요.");
      }
      return item.keep || item.gap
        ? {...check,keep:evidence(item.keep),gap:evidence(item.gap)}
        : {...check,...evidence(item)};
    });
  }
  if (input.growthReview) {
    const growth = object(input.growthReview,"운영 방향");
    account.growthReview = {};
    if (growth.experiment) {
      account.growthReview.experiment = fields(growth.experiment,"다음 글 실험",["question","hold","change","measure","decision"]);
    }
    if (growth.decisions) {
      account.growthReview.decisions = list(growth.decisions,"운영 방향",0,8).map(item => {
        const decision = fields(item,"운영 방향",["kind","title","observation","action","metric"]);
        if (!["keep","change","test"].includes(decision.kind)) throw new Error("운영 방향의 의견 유형을 확인해 주세요.");
        if (item.evidence) {
          decision.evidence = list(item.evidence,"운영 방향의 근거",1,10).map(source=>{
            const original = fields(source,"근거 글",["title","url"]);
            return {title:original.title,url:example({label:original.title,url:original.url}).url};
          });
        }
        return decision;
      });
    }
  }
  if (account.principles) {
    const used = new Set();
    const references = new Map(demo.account.principles.items.map(item => [item.rule,item.sourceUrls]));
    for (const check of account.principles.items) {
      const urls = references.get(check.rule === "현장 묘사의 구체성" ? "생활 장면의 구체성" : check.rule);
      if (!urls?.length) continue;
      check.sourceUrls = urls;
      for (const url of urls) used.add(url);
    }
    account.growthReview ??= {};
    account.growthReview.sources = demo.account.growthReview.sources.filter(source=>used.has(source.url));
  }
  return {account,posts};
}

function readSavedReport() {
  try {
    const entry = JSON.parse(localStorage.getItem(storageKey));
    if (entry?.data && typeof entry.savedAt === "string") {
      return {data:normalize(entry.data),savedAt:entry.savedAt};
    }
  } catch {
    // Restricted storage or an old report may be unavailable.
  }
  return null;
}

function refreshSavedReport(preparing = false) {
  $("saved-report").hidden = !saved;
  $("prepare-report").hidden = Boolean(saved) && !preparing;
  $("new-report").hidden = preparing;
  if (saved) {
    $("saved-report").querySelector("strong").textContent = savedToBrowser ? "저장한 리포트" : "이번 탭의 리포트";
    $("saved-account").textContent = saved.data.account.handle;
  }
}

function saveReport(data) {
  saved = {data,savedAt:new Date().toISOString()};
  savedToBrowser = false;
  try {
    localStorage.setItem(storageKey,JSON.stringify(saved));
    savedToBrowser = true;
  } catch {
    // Keep this result available in the current tab if storage is blocked or full.
  }
}

function show(data, sourceButton, ui = {}) {
  lastButton = sourceButton;
  lastPosition = window.scrollY;
  const html = template.replace(marker, (_,open,oldData,close) => {
    const encoded = JSON.stringify({...data,fieldGuide:reportSource.fieldGuide,portal:ui}).replace(/</g,"\\u003c");
    return open + encoded + close;
  });
  if (reportUrl) URL.revokeObjectURL(reportUrl);
  reportUrl = URL.createObjectURL(new Blob([html],{type:"text/html;charset=utf-8"}));
  $("report").src = reportUrl;
  $("setup").hidden = true;
  $("result").hidden = false;
  window.scrollTo(0,0);
  $("report").focus({preventScroll:true});
}

$("demo").onclick = () => show(example,$("demo"),{example:true});
$("resume").onclick = () => show(saved.data,$("resume"),{temporary:!savedToBrowser});
$("new-report").onclick = () => {
  $("profile").value = "";
  $("answer").value = "";
  $("answer").dispatchEvent(new Event("input"));
  resetPrompt();
  refreshSavedReport(true);
  $("profile").focus();
};
function closeReport() {
  $("result").hidden = true;
  $("setup").hidden = false;
  $("report").removeAttribute("src");
  if (reportUrl) URL.revokeObjectURL(reportUrl);
  reportUrl = "";
  lastButton.focus({preventScroll:true});
  window.scrollTo(0,lastPosition);
}
window.addEventListener("message",event => {
  if (reportUrl && event.source === $("report").contentWindow && event.data === "threads-report:back") closeReport();
});
refreshSavedReport();

function renderAnswer() {
  if (!requireProfile()) return;
  $("repair").hidden = true;
  $("repair-manual").hidden = true;
  status("answer-status","");
  try {
    const data = normalize(parse($("answer").value));
    saveReport(data);
    $("answer").value = "";
    refreshSavedReport();
    show(data,$("resume"),{temporary:!savedToBrowser});
  } catch (error) {
    status("answer-status",error.message,true);
    repairText = "리포트에서 아래 문제를 고쳐 주세요. 확인한 원글과 수치는 그대로 두고, 수정한 JSON 객체 하나를 출력해 주세요.\n" + error.message;
    $("repair").hidden = !$("answer").value.trim();
  }
}
$("render").onclick = renderAnswer;
$("answer").oninput = () => {
  status("answer-status","");
  $("repair").hidden = true;
  $("repair-manual").hidden = true;
};
$("repair").onclick = async () => {
  status("answer-status",await copy(repairText,"수정 요청을 복사했어요. 같은 AI 채팅에 붙여넣으세요.",$("repair-manual")));
};
$("file").onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  event.target.value = "";
  try {
    if (file.size > 4000000) throw new Error("파일이 너무 커요. 최근 30일에서 원글을 최대 30편으로 줄여 주세요.");
    $("answer").value = await file.text();
    renderAnswer();
  } catch (error) {
    status("answer-status",error.message,true);
  }
};
