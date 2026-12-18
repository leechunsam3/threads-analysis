"use strict";
const $ = id => document.getElementById(id);
const {report: template, example, demo, prompt, rules} = JSON.parse($("portal-data").textContent);
const marker = /(<script id="dataset" type="application\/json">)([\s\S]*?)(<\/script>)/;
const reportSource = JSON.parse(template.match(marker)[2]);
const threadHosts = new Set(["threads.com","www.threads.com","threads.net","www.threads.net"]);
const allowedMetrics = new Set(["views","likes","replies","reposts","quotes","shares","follows","visits"]);
const aiLinks = {ChatGPT:"https://chatgpt.com/",Claude:"https://claude.ai/new",Muse:$("muse-login").href};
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

function readProfile(value) {
  const text = value.trim();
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
    const source = readProfile(field.value);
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

function analysisPeriod(now = new Date()) {
  const calendar = new Intl.DateTimeFormat("en-CA", {
    timeZone:"Asia/Seoul", year:"numeric", month:"2-digit", day:"2-digit"
  });
  const parts = Object.fromEntries(calendar.formatToParts(now).map(({type,value}) => [type,value]));
  const firstDay = new Date(Date.UTC(+parts.year, +parts.month - 1, +parts.day - 14));
  return firstDay.toISOString().slice(0,10) + " ~ " + parts.year + "-" + parts.month + "-" + parts.day;
}

function status(id, value, error = false) {
  $(id).textContent = value;
  $(id).classList.toggle("is-error",error);
}

async function copy(text, success, field) {
  const current = revision;
  try {
    await navigator.clipboard.writeText(text);
    if (!guide.open || revision !== current) return "";
    field.hidden = true;
    return success;
  } catch {
    if (!guide.open || revision !== current) return "";
    field.value = text;
    field.hidden = false;
    field.focus();
    field.select();
    return "선택된 문구를 복사해 주세요.";
  }
}

const guide = $("guide");
const guideKey = "threads-analysis:guide:v1";
// Keep the original session step numbers so open tabs can resume after an update.
const connectStep = 1;
const profileStep = 2;
const sendStep = 3;
const answerStep = 4;
let flow;
let provider;
let guideStep;
let revision = 0;

function rememberGuide() {
  try {
    if (!guide.open || !provider) {
      sessionStorage.removeItem(guideKey);
      return;
    }
    const state = {provider, step:guideStep, time:Date.now()};
    if (provider !== "Muse" && $("profile").value.trim()) {
      try {
        const source = readProfile($("profile").value);
        state.account = source.post || source.profile;
      } catch {
        // Keep the current step, but discard incomplete links.
      }
    }
    sessionStorage.setItem(guideKey, JSON.stringify(state));
  } catch {
    // No resume when tab storage is restricted.
  }
}

function restoreGuide() {
  let state;
  try {
    state = JSON.parse(sessionStorage.getItem(guideKey));
    if (!state || typeof state.provider !== "string" || !Object.hasOwn(aiLinks,state.provider) || !Number.isFinite(state.time)
        || Date.now() - state.time > 3600000 || !Number.isInteger(state.step)
        || state.step < (state.provider === "Muse" ? 0 : profileStep) || state.step > answerStep) return;
    if (state.provider === "Muse") {
      // Merge the former login, connect and handle steps without reusing a Muse handle.
      if (state.step <= profileStep || (state.step === sendStep && state.account)) state.step = connectStep;
    } else if (state.account) {
      const source = readProfile(state.account);
      $("profile").value = source.post || new URL(source.profile).pathname.slice(2);
    } else if (state.step > profileStep) return;
  } catch {
    return;
  }
  if (saved) refreshSavedReport(true);
  openGuide(state.provider, state.step);
}

function updatePreview() {
  const muse = provider === "Muse";
  let source = null;
  if (!muse) {
    try { source = readProfile($("profile").value); } catch { /* Validate on submit. */ }
  }
  $("request-tools").hidden = !muse && !source;
  const text = muse || source ? makePrompt(source) : "";
  $("prompt-text").value = text;
  const firstSentence = text.match(/^.*?\.(?=\s|$)/)?.[0] || text;
  $("prompt-excerpt").textContent = source
    ? firstSentence.replace(source.profile, new URL(source.profile).pathname.slice(1))
    : firstSentence;
}

function setAction(label, mode) {
  $("action-label").textContent = label;
  $("understood").dataset.mode = mode;
  $("understood").classList.toggle("primary", mode !== "paste");
}

function resetPrompt() {
  $("profile").removeAttribute("aria-invalid");
  $("guide-manual").hidden = true;
  status("profile-status","");
  status("guide-status","");
  setAction("분석 요청문 복사하기","copy");
}

function openGuide(name, step) {
  provider = name;
  flow = [name === "Muse" ? connectStep : profileStep, sendStep, answerStep];
  if (name) {
    $("setup").dataset.theme = name;
    scene.choose(name);
    $("ai-link").href = aiLinks[name];
    $("ai-label").textContent = name + " 열기";
    $("chat-name").textContent = name;
    $("request-title").textContent = name === "Muse" ? "Muse에 보낼 요청문" : "어느 계정을 분석할까요?";
    const icon = document.querySelector('[data-provider="' + name + '"] svg').cloneNode(true);
    icon.querySelectorAll("[id]").forEach(node => node.removeAttribute("id"));
    $("destination").replaceChildren(icon);
    guide.querySelector(".guide-art").classList.toggle("profile-only", name !== "Muse");
  }
  guide.showModal();
  showStep(step ?? flow[0]);
}

function showStep(index, copied = false) {
  revision++;
  guideStep = index;
  const position = flow.indexOf(index);
  const input = index === answerStep;
  const send = index === sendStep;
  const section = $(input ? "answer-step" : send ? "send-step" : "prepare-step");
  guide.querySelectorAll(".guide-step").forEach(step => { step.hidden = step !== section; });
  guide.querySelectorAll("details").forEach(item => { item.open = false; });
  $("guide-title").textContent = provider ? provider + " 분석" : "Threads 분석";
  $("guide-prev").hidden = !provider || position === 0;
  $("guide-progress").hidden = !provider;
  $("guide-count").textContent = provider ? (position + 1) + " / " + flow.length : "";
  $("guide-progress").max = flow.length;
  $("guide-progress").value = position + 1;
  $("connect-help").hidden = provider !== "Muse";
  $("profile-entry").hidden = provider === "Muse";
  $("ai-link").hidden = !send;
  $("recopy").hidden = !send;
  $("request-tools").classList.toggle("sending",send);
  $("source-help").hidden = !send;
  $("source-manual").hidden = true;
  $("replace-note").hidden = !saved;
  $("understood").disabled = false;
  $("profile").readOnly = false;
  resetPrompt();
  status("source-status","");
  status("recopy-status","");
  if (input) {
    $("request-tools").hidden = true;
    setAction("내 리포트 보기","report");
  } else {
    updatePreview();
    if (send) {
      $("send-title").textContent = copied ? "요청문 복사 완료" : provider + "에 요청문 보내기";
      $("send-title").classList.toggle("copied",copied);
      setAction("AI 답변 붙여넣기","paste");
    }
  }
  guide.querySelector(".guide-body").scrollTop = 0;
  section.querySelector("h3").focus({preventScroll:true});
  rememberGuide();
}

for (const button of document.querySelectorAll("[data-provider]")) {
  button.onclick = () => openGuide(button.dataset.provider);
}
$("paste").onclick = () => openGuide(null,answerStep);
$("dismiss").onclick = () => guide.close();
guide.addEventListener("close", () => {
  revision++;
  rememberGuide();
});
$("guide-prev").onclick = () => showStep(flow[flow.indexOf(guideStep) - 1]);
$("profile").oninput = () => {
  resetPrompt();
  updatePreview();
  rememberGuide();
};
$("profile").onkeydown = event => {
  if (event.key === "Enter" && !event.isComposing) $("understood").click();
};
async function copyRequest(source) {
  const current = revision;
  $("understood").disabled = true;
  $("profile").readOnly = true;
  const message = await copy(makePrompt(source),"",$("guide-manual"));
  if (!guide.open || revision !== current) return;
  if (message) {
    $("understood").disabled = false;
    $("profile").readOnly = false;
    $("request-tools").hidden = true;
    setAction("직접 복사했어요","manual");
    status("guide-status",message);
    $("guide-manual").scrollIntoView({block:"nearest"});
    return;
  }
  scene.flash();
  showStep(sendStep, true);
}

$("understood").onclick = () => {
  if (guideStep === answerStep) return renderAnswer();
  if (guideStep === sendStep) return showStep(answerStep);
  if (!$("guide-manual").hidden) return showStep(sendStep);
  if (guideStep === connectStep) return copyRequest(null);
  const source = requireProfile();
  if (source) return copyRequest(source);
};
$("recopy").onclick = async () => {
  const current = revision;
  const preview = $("prompt-preview");
  status("recopy-status","");
  const field = $("prompt-text");
  try {
    await navigator.clipboard.writeText(field.value);
    if (revision === current) {
      status("recopy-status","✓ 요청문을 다시 복사했어요.");
      $("recopy-status").scrollIntoView({block:"nearest"});
    }
  } catch {
    if (revision !== current) return;
    preview.open = true;
    field.focus();
    field.select();
    status("recopy-status","선택된 요청문을 복사해 주세요.");
    $("recopy-status").scrollIntoView({block:"nearest"});
  }
};
$("copy-source-guide").onclick=async () => {
  const material = [
    "최근 15일 분석에 사용할 자료를 보내요. 아래 항목을 글마다 반복해요.",
    "프로필 주소\n",
    "원글 주소\n게시 날짜\n글 본문 또는 첨부한 캡처 번호\n확인한 반응 수치(있을 때만)\n",
    "이 자료에서 확인한 글만 분석해 주세요. 자료가 일부면 리포트에 분석 범위를 밝혀 주세요."
  ].join("\n\n");
  status("source-status",await copy(material,"복사했어요. 같은 AI 채팅에 붙여넣어요.",$("source-manual")));
};
function makePrompt(source) {
  const postHint = source?.post ? "\n- 이 원글부터 확인하고 기간 안에 쓴 글이면 포함해요. " + source.post : "";
  const access = source
    ? "사용할 수 있는 브라우저나 웹 검색으로 요청한 계정의 공개 프로필과 원글을 확인해요."
    : "Threads 커넥터로 Muse에 연결된 내 Threads 프로필을 먼저 확인해요. 연결된 프로필이 하나면 바로 분석하고, 여러 개면 확인된 목록에서 하나를 선택하도록 물어봐요. 연결을 확인할 수 없으면 계정 센터에서 연결하는 방법을 안내하고 기다려요. 다른 계정을 추측하지 마세요. 확인된 실제 아이디를 써요.";
  const period = analysisPeriod();
  return prompt.replace("{{TARGET}}",source ? "Threads 계정 " + source.profile : "Muse에 연결된 내 Threads 계정")
    .replaceAll("{{TODAY}}",period.slice(-10))
    .replaceAll("{{PERIOD}}",period)
    .replace("{{COMMENTS}}",source ? "" : "fetch-post-comments로 조회해 ")
    .replace("{{ACCESS}}",access + postHint);
}

function isBrief(text) {
  return /^(?:```(?:text)?\s*)?[|｜]?\s*계정\s*[|｜]/i.test(text.trim());
}

function parse(text) {
  const trimmed = text.trim();
  if (!trimmed) throw new Error("AI가 준 결과를 먼저 붙여넣어 주세요.");
  if (trimmed.length > 2000000) throw new Error("답변이 너무 길어요. 최근 15일에서 원글을 최대 30편으로 줄여 주세요.");
  if (isBrief(trimmed)) return parseBrief(trimmed,rules);
  const payload = trimmed.startsWith("{") || trimmed.startsWith('"')
    ? trimmed : (trimmed.match(/```(?:json)?[ \t]*\r?\n([\s\S]*?)^[ \t]*```[ \t]*$/im)?.[1] ?? trimmed).trim();
  try {
    const parsed = JSON.parse(payload);
    return typeof parsed === "string" ? JSON.parse(parsed) : parsed;
  } catch {
    const start = payload.indexOf("{");
    const end = payload.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(payload.slice(start,end + 1));
      } catch {
        // An incomplete response must not replace the last working report.
      }
    }
    throw new Error("답변에서 완성된 리포트를 찾지 못했어요. 처음부터 마지막 닫는 괄호까지 복사해 주세요.");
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

// Older reports store two example grades, sometimes already merged in localStorage.
function caseGrade(a,b) {
  const grades = [a,b].map(s => s === "met" ? "excellent" : s === "improve" ? "fair" : s);
  const high = grades.includes("excellent"), low = grades.includes("weak");
  if (high !== low) return high ? "excellent" : "weak";
  return high || grades.includes("fair") ? "fair" : "unverified";
}

function gradeCheck(item,postCount) {
  if (!("tally" in item)) {
    return {status:item.keep?.status && item.gap?.status
      ? caseGrade(item.keep.status,item.gap.status) : item.status};
  }
  const {clear,partial,blocked} = item.tally ?? {};
  const unverified = {status:"unverified",tally:null};
  if (![clear,partial,blocked].every(n => Number.isSafeInteger(n) && n >= 0)) return unverified;
  const n = clear + partial + blocked;
  if (n > postCount) return unverified;
  let status = "fair";
  if (!n) status = "unverified";
  else if (5*(2*clear+partial) >= 6*n && 4*blocked <= n) status = "excellent";
  else if (10*blocked >= 4*n) status = "weak";
  return {status,tally:{clear,partial,blocked}};
}

// Some assistants return a separate observation for each side of one rule.
function pairChecks(items) {
  const groups = new Map();
  for (const item of items) {
    const name = string(item?.rule,"원칙 이름");
    if (!groups.has(name)) groups.set(name,[]);
    groups.get(name).push(item);
  }
  const result = [];
  for (const [rule,group] of groups) {
    const keep = group.find(item => item.kind === "keep");
    const gap = group.find(item => item.kind === "gap");
    if (group.length !== 2 || !keep || !gap || group.some(row => row.keep || row.gap)) {
      result.push(...group);
      continue;
    }
    const status = caseGrade(keep.status,gap.status);
    const advice = [...new Set([keep.advice,gap.advice].filter(Boolean))].join(" ");
    const combined = {rule,status,advice,keep,gap};
    if ("tally" in keep || "tally" in gap) {
      // Never add the same set of posts twice.
      combined.tally = "tally" in keep && "tally" in gap &&
        ["clear","partial","blocked"].some(k=>keep.tally?.[k] !== gap.tally?.[k])
        ? null : keep.tally ?? gap.tally ?? null;
    }
    result.push(combined);
  }
  return result;
}

function normalize(data) {
  object(data,"리포트");
  if (data.v !== undefined && data.v !== 1) throw new Error("이 리포트 형식의 버전을 확인해 주세요.");
  const input = object(data.account,"계정");
  const account = fields(input,"계정",["handle","profile","period","observed","headline"]);
  account.profile = threadURL(account.profile,account.handle);
  account.privateReport = input.privateReport === true;
  const method = typeof input.method === "string" ? [input.method] : input.method;
  account.method = list(method,"집계 기준",1,100).map(line => string(line,"집계 기준"));
  const posts = list(data.posts,"분석할 원글",1,1000).map((item,i) => {
    const label = (i+1) + "번째 글";
    const post = fields(item,label,["title","date","category"]);
    const date = new Date(post.date);
    if (!/^\d{4}-\d\d-\d\d$/.test(post.date) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0,10) !== post.date) {
      throw new Error(label + "의 날짜를 YYYY-MM-DD 형식으로 적어 주세요.");
    }
    if (item.url) post.url = threadURL(item.url,account.handle,true);
    optionalText(item,"excerpt",post);
    if (["info","empathy","invite","identity","humor"].includes(item.role)) post.role = item.role;
    post.metrics = {};
    for (const [key,raw] of Object.entries(object(item.metrics ?? item.publicMetrics ?? {},"반응 수치"))) {
      if (raw == null || raw === "") continue;
      const value = typeof raw === "string" && /^\d+(,\d{3})*$/.test(raw.trim()) ? Number(raw.replaceAll(",","")) : raw;
      if (!allowedMetrics.has(key) || !Number.isSafeInteger(value) || value < 0) {
        throw new Error(label + "의 " + key + " 값을 확인해 주세요. 정확한 정수만 넣고 모르는 수치는 생략해 주세요.");
      }
      if (account.privateReport || !["follows","visits"].includes(key)) post.metrics[key] = value;
    }
    if (item.analysis != null) {
      const analysis = object(item.analysis,"글 분석");
      post.analysis = {};
      for (const key of ["hook","reader","observation","brand"]) optionalText(analysis,key,post.analysis);
    }
    return post;
  }).sort((a,b) => b.date.localeCompare(a.date));
  const linked = posts.filter(post => post.url);
  const urls = new Set(linked.map(post => post.url));
  if (urls.size !== linked.length) throw new Error("같은 원글이 두 번 들어 있어요.");

  function example(value,label="근거 글") {
    const result = fields(value,label,["label"]);
    if (value.url) {
      result.url = threadURL(value.url,account.handle,true);
      if (!urls.has(result.url)) throw new Error(label + "을 분석할 원글 목록에서도 확인할 수 있어야 해요.");
    }
    for (const key of ["context","quote"]) optionalText(value,key,result);
    return result;
  }
  function evidence(value) {
    const item = fields(value,"평가 근거",["evidence"]);
    if (value.example) item.example = example(value.example);
    if (value.status != null) item.status = checkStatus(value.status);
    optionalText(value,"advice",item);
    return item;
  }
  function checkStatus(status) {
    if (!["excellent","fair","weak","unverified","met","improve"].includes(status)) {
      throw new Error("체크리스트의 status에는 excellent, fair, weak, unverified 중 하나를 적어 주세요.");
    }
    return status;
  }
  account.branding = list(input.branding,"브랜딩 근거",1,100).map(item => {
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
    account.principles.items = pairChecks(list(review.items,"체크리스트",1,100)).map(item => {
      const check = {...fields(item,"체크리스트",["rule","advice"]),...gradeCheck(item,posts.length)};
      checkStatus(check.status);
      if (item.keep && item.gap) return {...check,keep:evidence(item.keep),gap:evidence(item.gap)};
      const side = evidence(item.keep || item.gap || {...item,status:check.status});
      return {...side,...check};
    });
  }
  if (input.growthReview) {
    const growth = object(input.growthReview,"운영 방향");
    account.growthReview = {};
    if (growth.summary) account.growthReview.summary = fields(growth.summary,"AI 총평",["headline","evidence","priority"]);
    if (growth.experiment) {
      account.growthReview.experiment = fields(growth.experiment,"다음 글 실험",["question","hold","change","measure","decision"]);
    }
    if (growth.decisions) {
      account.growthReview.decisions = list(growth.decisions,"운영 방향",0,8).map(item => {
        const decision = fields(item,"운영 방향",["kind","title","observation","action","metric"]);
        if (!["keep","change","test"].includes(decision.kind)) throw new Error("운영 방향의 의견 유형을 확인해 주세요.");
        if (item.evidence?.length) {
          decision.evidence = list(item.evidence,"운영 방향의 근거",1,10).map(source=>{
            const original = fields(source,"근거 글",["title"]);
            if (source.url) original.url = example({label:original.title,url:source.url}).url;
            return original;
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
  $("new-report").hidden = !saved || preparing;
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
  refreshSavedReport(true);
  $("start-muse").focus();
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
  $("repair").hidden = true;
  $("repair-manual").hidden = true;
  status("answer-status","");
  try {
    const data = normalize(parse($("answer").value));
    saveReport(data);
    guide.close();
    $("answer").value = "";
    refreshSavedReport();
    show(data,$("resume"),{temporary:!savedToBrowser});
  } catch (error) {
    status("answer-status",error.message,true);
    const text = $("answer").value.trim();
    const incomplete = isBrief(text) && !/^끝\s*$/m.test(text);
    $("repair-label").textContent = incomplete ? "이어서 받을 요청 복사" : "AI에 보낼 수정 요청 복사";
    if (incomplete) {
      status("answer-status","답변이 잘린 것 같아요. 아래 요청을 같은 채팅에 보내고 ‘계속’부터 여기에 붙여넣으세요.",true);
      repairText = "직전 답변이 잘렸어요. 첫 줄에는 계속 두 글자만 쓰고, 다음 줄부터 직전 답변의 마지막 줄을 처음부터 다시 써서 남은 줄만 끝까지 이어 주세요. 같은 일반 텍스트 형식으로 코드 블록과 해설 없이 마지막 줄은 끝으로 써요.";
    } else {
      repairText = "확인한 글과 수치를 유지해 아래 문제를 고쳐요. 코드 블록과 설명 없이 기존 형식을 유지해 전체를 다시 보내 주세요. 총평과 원칙별 해석을 줄이지 마세요.\n" + error.message;
    }
    $("repair").hidden = !$("answer").value.trim();
  }
}
$("answer").onpaste = event => {
  const field = event.currentTarget;
  const extra = event.clipboardData?.getData("text/plain").trim();
  if (!/^계속\s*\n/.test(extra) || !isBrief(field.value) || /^끝\s*$/m.test(field.value)) return;
  // Keep the first part even when the mobile paste menu selects the entire field.
  event.preventDefault();
  field.value = field.value.trimEnd() + "\n" + extra;
  field.dispatchEvent(new Event("input"));
};
$("answer").oninput = () => {
  revision++;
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
  const current = ++revision;
  event.target.value = "";
  try {
    if (file.size > 4000000) throw new Error("파일이 너무 커요. 최근 15일에서 원글을 최대 30편으로 줄여 주세요.");
    const text = await file.text();
    if (!guide.open || revision !== current) return;
    $("answer").value = text;
    $("answer").dispatchEvent(new Event("input"));
    status("answer-status",file.name + " 파일을 불러왔어요.");
  } catch (error) {
    if (guide.open && revision === current) status("answer-status",error.message,true);
  }
};
restoreGuide();
