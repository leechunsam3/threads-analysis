const input = JSON.parse(document.querySelector("#dataset").textContent);
const {account, posts} = input;
// Posts imported from screenshots can be compared even without permalinks.
posts.forEach((post, index) => { post.key = post.url || "local-" + index; });
const $ = selector => document.querySelector(selector);
const make = (tag, className, text) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};
const link = (label, href) => {
  if (!href || (account.demo && new URL(href).hostname === "example.com")) return make("span","sample-source",label);
  const element = make("a","",label);
  element.target="_blank";
  element.rel="noopener noreferrer";
  element.href = href;
  return element;
};
const chip = (label, field, value) => {
  const button = make("button","",label);
  button.type = "button";
  button.dataset[field] = value;
  return button;
};
const config = {
  views:{label:"조회", unit:"회"},
  visits:{label:"프로필 방문", unit:"회"},
  follows:{label:"직접 팔로우", unit:"건"},
  rate:{label:"1천 조회당 팔로우", unit:"건"},
  likes:{label:"좋아요", unit:"개"},
  replies:{label:"답글", unit:"개"},
  shares:{label:"공유", unit:"회"},
  reposts:{label:"리포스트", unit:"회"},
  quotes:{label:"인용", unit:"회"}
};
const whole = new Intl.NumberFormat("ko-KR",{maximumFractionDigits:1});
const decimal = new Intl.NumberFormat("ko-KR",{minimumFractionDigits:2,maximumFractionDigits:2});
const val = (post,key) => {
  const stats = post.metrics || {};
  return key === "rate" ? (stats.views > 0 && Number.isInteger(stats.follows) ? stats.follows*1000/stats.views : null) : (stats[key] ?? null);
};
const format = (value, key) => (key === "rate" ? decimal : whole).format(value);
const numeric = (value, key) => format(value,key) + config[key].unit;
const median = values => {
  values.sort((a,b) => a-b);
  return (values[Math.floor(values.length/2)] + values[Math.floor((values.length-1)/2)]) / 2;
};
const available = Object.keys(config).filter(key => posts.some(post => val(post,key) !== null));
let metric = ["follows","replies","shares",...available].find(key => available.includes(key)) || "";
let selected = "";
let expanded = false;
const CASE_LIMIT = 5;
const opened = new Set();
const cases = posts.filter(post => Object.values(post.analysis || {}).some(value => value.trim()));
const subset = [...new Set(posts.map(post => post.category))].map(name => ({
  name, entries:posts.filter(post => post.category === name)
})).sort((a,b) => b.entries.length-a.entries.length);
const byType = new Map(subset.map(group => [group.name,group]));
const percent = new Intl.NumberFormat("ko-KR",{style:"percent",maximumFractionDigits:1});
const average = new Intl.NumberFormat("ko-KR",{maximumFractionDigits:2});
const metricHeading = key => ({
  views:"조회 중앙값", rate:"1천 조회당 팔로우"
})[key] || "편당 " + config[key].label;
function aggregate(group, key) {
  const rows = group.entries.filter(post => val(post,key) !== null);
  if (!rows.length) return {value:null,known:0};
  const sum = field => rows.reduce((total,post) => total + val(post,field),0);
  const value = key === "views" ? median(rows.map(post => val(post,key))) :
    key === "rate" ? sum("follows")*1000/sum("views") : sum(key)/rows.length;
  return {value,known:rows.length};
}
function renderBranding() {
  const perception = $("#brand-title");
  const {headline, feedback, example} = account.perception || {};
  perception.textContent = headline || account.headline;
  $("#takeaway").textContent=account.perception?.insight || "";
  $("#takeaway").hidden=!account.perception?.insight;
  if (example?.url && !account.demo) {
    const source = link("대표 글",example.url);
    source.className = "brand-example";
    source.title = example.label; source.append(icon("out")); $(".cover-acts").append(source);
  }
  if (feedback) {
    const followup = $("#brand-feedback");
    followup.append(make("h3","","브랜딩 피드백"),make("p","",feedback));
    followup.hidden = false;
  }
  const container = $("#branding");
  for (const part of account.branding) {
    const item = make("article");
    item.append(make("h3","",part.label),make("p","",part.insight));
    const evidence = (part.examples || []).filter(source => !source.url || source.url !== example?.url);
    if (evidence.length) {
      const links = make("div","brand-links");
      for (const source of evidence) links.append(link(source.label,source.url));
      item.append(links);
    }
    container.append(item);
  }
  if (account.direction) {
    const {plan} = account.direction;
    const direction = $("#brand-direction");
    const planSize = plan.reduce((total,group) => total+group.count,0);
    const mix = make("dl","direction-plan");
    const bar = make("div","plan-bar");
    bar.setAttribute("aria-hidden","true");
    for (const [index,group] of plan.entries()) {
      const style = "plan-segment-" + index;
      const units = planSize <= 30 ? group.count : 1;
      for (let i=0;i<units;i++) {
        const segment = make("span",style);
        segment.style.setProperty("--paint",paint(index));
        segment.style.flexGrow = group.count/units;
        bar.append(segment);
      }
      const item = make("div");
      const label = make("dt");
      const swatch=make("span",style);swatch.style.setProperty("--paint",paint(index));label.append(swatch,group.label);
      item.append(label,make("dd","num",group.count + "편"));
      mix.append(item);
    }
    const planTitle = make("h2","","다음 " + planSize + "편 발행 계획");
    planTitle.id = "direction-title";
    direction.append(planTitle,make("p","",account.direction.verdict),bar,mix,make("p","measure",account.direction.measure));
    const assessment=make("details");
    assessment.append(make("summary","","발행 비중에 대한 판단"),make("p","",account.direction.assessment));
    direction.append(assessment);
    direction.hidden = false;
  }
}
function addCheckExample(detail, {evidence, example}) {
  if (example?.context) detail.append(make("p","check-context",example.context));
  if (example?.quote) detail.append(make("blockquote","check-quote","“" + example.quote + "”"));
  detail.append(make("p","",evidence));
  if (example) detail.append(link(example.label,example.url));
}
const principleSources = new Map();
for (const source of account.growthReview?.sources || []) {
  if (!principleSources.has(source.url)) principleSources.set(source.url,{...source,principles:new Set()});
  principleSources.get(source.url).principles.add(source.principle);
}
function principleLinks(urls) {
  const list = make("ul","growth-links cite-principles");
  for (const url of new Set(urls || [])) {
    const source = principleSources.get(url);
    if (!source) continue;
    const item = make("li");
    item.append(link("빌리쌤 원문 · " + source.title,source.url));
    list.append(item);
  }
  return list;
}
// Each mark has its own silhouette so the grades also work in monochrome.
function gradeStamp(grade,label) {
  const mark = make("span","check-status "+grade,label);
  const svg = document.createElementNS(svgNS,"svg");
  svg.setAttribute("viewBox","0 0 64 64");
  svg.setAttribute("aria-hidden","true");
  function draw(d,width,fill="none") {
    const path = document.createElementNS(svgNS,"path");
    path.setAttribute("d",d);
    path.setAttribute("stroke-width",width);
    path.setAttribute("fill",fill);
    svg.append(path);
  }
  const ring = "M32 3a29 29 0 1 1 0 58a29 29 0 1 1 0-58Z";
  if (grade === "excellent") {
    let edge = "";
    for (let i=0;i<32;i++) {
      const a = i*Math.PI/16, r = i%2 ? 27.6 : 30.8;
      edge += (i ? "L" : "M")+(32+r*Math.cos(a))+" "+(32+r*Math.sin(a));
    }
    draw(edge+"Z",2.1);
    draw("M32 8a24 24 0 1 1 0 48a24 24 0 1 1 0-48Z",1.1);
    draw("M32 10.5l1.7 4 4.3.4-3.3 2.9 1 4.1-3.7-2.2-3.7 2.2 1-4.1-3.3-2.9 4.3-.4Z",0,"currentColor");
    draw("M22 44q10 9 20 0",2.1);
  } else if (grade === "fair") {
    draw(ring,2.5);
    draw("M32 7a25 25 0 1 1 0 50a25 25 0 1 1 0-50Z",1);
    draw("M19 18h7m12 0h7M19 46h7m12 0h7",1.6);
    draw("M32 14l3.5 4-3.5 4-3.5-4ZM32 42l3.5 4-3.5 4-3.5-4Z",0,"currentColor");
  } else if (grade === "weak") {
    draw("M17 5H47L59 17V47L47 59H17L5 47V17Z",2.6);
    draw("M19 10H45L54 19V45L45 54H19L10 45V19Z",1);
    draw("M22 18h20M22 46h20",2);
  } else {
    draw(ring,2.2);
    svg.firstChild.setAttribute("stroke-dasharray","4 4");
    draw("M25 17h14M25 47h14",2);
  }
  mark.append(svg);
  return mark;
}

function renderChecklist() {
  if (!reviewItems) return;
  const legacyGrades = {met:"excellent",improve:"fair"};
  const states = {excellent:"우수",fair:"보통",weak:"미흡",unverified:"보류"};
  $("#check-scope").textContent = reviewItems.scope;
  $("#check-count").textContent=reviewItems.items.length+"개 항목";
  if(!(account.growthReview?.sources?.length || account.billyReview))$("#check-title").textContent="글쓰기 원칙 체크리스트";
  const counted = reviewItems.items.some(item => "tally" in item);
  const paired = reviewItems.items.some(item => !("tally" in item) && item.keep?.status && item.gap?.status);
  if (counted || paired) {
    const guide = make("details","check-guide");
    guide.append(make("summary","","도장 기준"));
    if (counted) {
      guide.append(make("p","","원칙에 맞는 글이 한 편이라도 있으면 평가해요. 1~2편은 참고용이고, 해당 글이 없거나 집계가 잘못된 경우에만 보류해요."),
        make("p","","충족은 1점, 일부 충족은 0.5점이에요. 전체 가능 점수의 60% 이상이고 전달이 어려운 글이 25% 이하면 우수예요. 전달이 어려운 글이 40% 이상이면 미흡, 나머지는 보통이에요."));
    }
    if (paired) guide.append(make("p","","편수 없이 두 사례만 평가한 항목은 보통과 우수가 만나면 우수, 보통과 미흡은 미흡으로 표시해요. 우수와 미흡이 맞서면 보통으로 보고, 보류한 사례는 제외해요."));
    $("#check-scope").after(guide);
  }
  for (const {rule,status,evidence,advice,example,keep,gap,sourceUrls,tally} of reviewItems.items) {
    const item = make("details","check-entry");
    item.name = "writing-principle";
    const heading = make("summary","disclosure-summary");
    const body = make("div","check-detail");
    const grade = legacyGrades[status] || status;
    item.dataset.grade = grade;
    const title = make("span","",rule);
    heading.append(gradeStamp(grade,states[grade]),title);
    if (tally) {
      const {clear,partial,blocked} = tally;
      const n = clear + partial + blocked;
      const summary = n ? (n < 3 ? "참고 · " : "") + n+"편 중 "+clear+"편 충족" + (partial ? " · 일부 "+partial+"편" : "") : "평가할 글이 없어요";
      title.append(make("small","check-caption",summary));
      if (n) {
        const breakdown = make("div","check-breakdown");
        for (const [name,count] of [["충족",clear],["일부 충족",partial],["전달 어려움",blocked]]) {
          breakdown.append(make("span","",name+" "+count+"편"));
        }
        body.append(breakdown);
      }
    } else if (tally === null) {
      body.append(make("p","check-breakdown","편수가 맞지 않아 평가를 보류했어요."));
    } else if (keep?.status && gap?.status) {
      body.append(make("p","check-breakdown","사례 기준 · 전체 편수 미집계"));
    }
    if (keep && gap) {
      const notes = make("dl","check-evidence");
      for (const [label,side] of [
        ["강점",keep],
        [grade === "unverified" ? "확인 범위" : "보완점",gap],
        ["다음 글 제안",{evidence:advice}]
      ]) {
        const detail = make("dd");
        addCheckExample(detail,side);
        const sideGrade = tally === undefined && states[legacyGrades[side.status] || side.status];
        notes.append(make("dt","",sideGrade ? label + " · " + sideGrade : label),detail);
      }
      body.append(notes);
    } else {
      const notes = make("dl","check-evidence");
      const detail = make("dd");
      addCheckExample(detail,{evidence,example});
      notes.append(make("dt","",grade === "unverified" ? "확인 범위" : "판정 근거"),detail,
        make("dt","","다음 글 제안"),make("dd","",advice));
      body.append(notes);
    }
    const sources = principleLinks(sourceUrls);
    if (sources.childElementCount) body.append(sources);
    item.append(heading,body);
    $("#checks").append(item);
  }

  $("#writing-checklist").hidden = false;
  const checks=[...$("#checks").children];
  for(const [value,name] of Object.entries({all:"전체",...states})){
   const count=value === "all" ? checks.length : checks.filter(c=>c.dataset.grade===value).length;
   const f=chip(name,"grade",value);
   f.append(make("strong","",String(count)));
   f.setAttribute("aria-label",name+" "+count+"개");
   f.disabled=!count;
   f.className=value;
   f.setAttribute("aria-pressed",value==="all");
   f.onclick=()=>{
    for(const el of $("#grades").children)el.setAttribute("aria-pressed",el===f);
    $("#check-count").textContent = value==="all" ? count+"개 항목" : name+" "+count+"개";
    for(const check of checks) {
      check.hidden=value!=="all" && check.dataset.grade!==value;
      if (!check.hidden) play(check.querySelector(".check-status"),
        {opacity:.3,transform:"scale(1.21) rotate(-12deg)"},{opacity:1,transform:"scale(1) rotate(-7deg)"},210);
    }
   };
   $("#grades").append(f);
  }
}

function renderPrincipleLibrary() {
  const guide = input.fieldGuide || [];
  if (!guide.length && !principleSources.size) return;
  const library = $("#principle-sources");
  for (const topic of guide) {
    const entry = make("details","guide-entry");
    entry.name = "field-guide-concern";
    const heading = make("summary","disclosure-summary",topic.concern);
    const notes = make("dl","review-notes");
    addNote(notes,"살펴볼 단서",topic.look);
    addNote(notes,"다음 한 편",topic.tryNext);
    const citation = make("dd");
    citation.append(link(topic.title,topic.url));
    notes.append(make("dt","","빌리쌤 원문"),citation);
    entry.append(heading,notes);
    $("#guide-concerns").append(entry);
  }
  const countLabel = "빌리쌤 원문 " + principleSources.size + "편";
  $("#source-count").textContent = guide.length ? "빌리쌤 원문과 글쓰기 고민 "+guide.length+"가지" : countLabel;
  const sourceList = $("#source-reading");
  for (const [url,{title,principles}] of principleSources) {
    const item = make("li");
    item.append(link(title,url));
    for (const principle of principles) item.append(make("p","",principle));
    sourceList.append(item);
  }
  if (principleSources.size && guide.length) {
    $("#applied-source-count").textContent = "이번 분석에 적용한 원문 " + principleSources.size + "편";
    $("#report-source-list").hidden = false;
  } else if (principleSources.size) {
    library.append(sourceList);
  }
  library.hidden = false;
}

function renderGrowthReview() {
  const review = account.growthReview;
  if (!review) return;
  const kinds = {keep:"유지",change:"보완",test:"검증"};
  const decisions = $("#growth-decisions");
  for (const finding of review.decisions || []) {
    const entry = make("details","growth-entry");
    entry.name = "growth-decision";
    const summary = make("summary","disclosure-summary");
    summary.append(make("span","growth-kind " + finding.kind,kinds[finding.kind]),make("strong","growth-title",finding.title));
    const detail = make("dl","growth-detail review-notes");
    addNote(detail,"내 글에서",finding.observation);
    if (finding.evidence?.length) {
      const links = make("ul","growth-links");
      for (const source of finding.evidence) {
        const item = make("li");
        item.append(link(source.title,source.url));
        links.append(item);
      }
      const references = make("dd");
      references.append(links);
      detail.append(make("dt","","근거 글"),references);
    }
    addNote(detail,"다음 글에서",finding.action);
    addNote(detail,"확인할 반응",finding.metric);
    const sources = principleLinks(finding.sourceUrls);
    if (sources.childElementCount) {
      const references = make("dd");
      references.append(sources);
      detail.append(make("dt","","적용 원칙"),references);
    }
    entry.append(summary,detail);
    decisions.append(entry);
  }
  if (decisions.childElementCount) $("#growth-review").hidden = false;
  if (review.experiment) {
    renderExperiment(review.experiment);
    $("#experiment-jump").hidden = !decisions.childElementCount;
  }
}
function renderExperiment(experiment) {
  const fields = [
    ["같게 둘 조건",experiment.hold],
    ["바꿀 한 가지",experiment.change],
    ["측정 방법",experiment.measure],
    ["판단 기준",experiment.decision]
  ];
  const card = $("#growth-experiment");
  const dialog = $("#experiment-dialog");
  card.hidden = false;
  for (const container of [card, dialog]) {
    container.querySelector("h3").textContent = experiment.question;
    const notes = container.querySelector("dl");
    for (const [label,text] of fields) addNote(notes,label,text);
  }
  function spotlight() {
    card.focus({preventScroll:true});
    card.scrollIntoView({block:"start",behavior:reduce.matches?"instant":"smooth"});
    play(card,{boxShadow:"0 0 0 6px var(--tint)",backgroundColor:"var(--tint)"},
      {boxShadow:"0 0 0 3px var(--tint)",backgroundColor:"var(--paper)"},950);
  }
  $("#experiment-jump").onclick = () => {
    if (!dialog.showModal) return spotlight();
    dialog.querySelector('[role="status"]').textContent = "";
    dialog.querySelector("textarea").hidden = true;
    dialog.showModal();
    dialog.querySelector(".plan-body").scrollTop = 0;
    play(dialog,{opacity:0,transform:"translateY(10px) scale(.985)"},{opacity:1,transform:"none"},210);
  };
  $("#close-plan").onclick = () => dialog.close();
  dialog.addEventListener("click",event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
  $("#toc").addEventListener("click",event => {
    if (event.target.closest('a[href="#growth-experiment"]') &&
        !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) spotlight();
  });
  const copy = [experiment.question,...fields.filter(([,value]) => value).map(([label,value]) => label + " — " + value)].join("\n\n");
  async function copyPlan(event) {
    const container = event.currentTarget.closest("section,dialog");
    const status = container.querySelector('[role="status"]');
    const manual = container.querySelector("textarea");
    try {
      await navigator.clipboard.writeText(copy);
      status.textContent = "실험 계획을 복사했어요.";
      manual.hidden = true;
      status.scrollIntoView({block:"nearest"});
    } catch {
      manual.value = copy;
      manual.hidden = false;
      manual.focus();
      manual.select();
      status.textContent = "선택한 내용을 복사해 주세요.";
    }
  }
  $("#copy-experiment").addEventListener("click",copyPlan);
  $("#copy-plan").addEventListener("click",copyPlan);
}


function renderRoleMix() {
  const roles = [["info","정보"],["empathy","공감"],["invite","참여"],["identity","소개"],["humor","재미"]];
  const groups = roles.map(([key,label]) => ({label,entries:posts.filter(post => post.role === key)}));
  const classified = groups.reduce((total,group) => total + group.entries.length,0);
  if (!classified) return;
  $("#role-scope").textContent = "분류 " + whole.format(classified) + "편 / 전체 " + whole.format(posts.length) + "편";
  for (const {label,entries} of groups) {
    const row = make("tr");
    const role = make("th","",label);
    role.scope = "row";
    const example = make("td");
    if (entries.length) example.append(link(entries[0].title,entries[0].url));
    else example.textContent = "해당 없음";
    row.append(role,make("td","num",whole.format(entries.length) + "편"),example);
    $("#role-rows").append(row);
  }
  $("#role-mix").hidden = false;
}
function addNote(list, label, text) {
  if (text) list.append(make("dt","",label),make("dd","",text));
}
function postDetail(post, index) {
  const measure = metric;
  const score = measure ? val(post,measure) : null;
  const entry = make("details",index === 0 && score > 0 ? "post-entry spotlight" : "post-entry");
  entry.dataset.key = post.key;
  entry.open = opened.has(post.key);
  entry.addEventListener("toggle",() => {
    if (!entry.isConnected) return;
    if (entry.open) opened.add(post.key);
    else opened.delete(post.key);
  });
  const summary = make("summary","disclosure-summary");
  const heading = make("span");
  heading.append(make("span","post-title",post.title),make("span","post-sub",post.category + " · " + post.date.slice(5).replace("-",".")));
  const valueLabel = make("span","selected-value num",score === null ? "" : numeric(score,measure));

  summary.append(make("span","rank",String(index+1)),heading,valueLabel);
  const body = make("div","entry-detail");
  if (post.excerpt) body.append(make("blockquote","entry-quote",post.excerpt));
  const notes = make("dl","entry-notes");
  const analysis = post.analysis || {};
  addNote(notes,"훅",analysis.hook);
  addNote(notes,"독자",analysis.reader);
  addNote(notes,"반응",analysis.observation);
  addNote(notes,"브랜딩",analysis.brand);
  if (measure && score !== null) {
    const comparable = byType.get(post.category).entries.filter(other => val(other,measure) !== null);
    if (comparable.length > 1) {
      const rank = comparable.filter(other => val(other,measure) > score).length + 1;
      addNote(notes,"유형 내 순위",rank + "위 / " + comparable.length + "편");
    }
  }
  if (notes.childElementCount) body.append(notes);
  if(post.url && !account.demo)body.append(link("Threads 원글 보기",post.url));
  entry.append(summary,body);
  return entry;
}
function updatePosts() {
  const examples = cases.filter(post => !selected || post.category === selected);
  const measured = metric ? examples.filter(post => val(post,metric) > 0) : [];
  const ranked = measured.length > 0;
  const list = ranked
    ? measured.sort((a,b) => val(b,metric)-val(a,metric))
    : examples.sort((a,b) => b.date.localeCompare(a.date));
  $("#posts-title").textContent = ranked ? "반응 상위 글" : "원글 분석 사례";
  $("#posts").replaceChildren(...(expanded ? list : list.slice(0,CASE_LIMIT)).map(postDetail));
  const button = $("#show-all");
  button.hidden = list.length <= CASE_LIMIT;
  button.textContent = expanded ? "추가 사례 접기" : "사례 " + (list.length - CASE_LIMIT) + "편 더 보기";
  button.setAttribute("aria-expanded",String(expanded));
  $("#empty").hidden = Boolean(list.length);
  const measuredInList = metric && list.some(post => val(post,metric) !== null);
  $("#post-scope").textContent = [selected, measuredInList ? config[metric].label + " 기준" : "", list.length + "편"]
    .filter(Boolean).join(" · ");
}
const reviewItems=account.principles || account.billyReview;
const reduce=matchMedia("(prefers-reduced-motion: reduce)");
const svgNS="http://www.w3.org/2000/svg";
const paths={
 close:"M6 6l12 12M18 6 6 18",
 tick:"m5 12 4.5 4.5L19 7",
 search:"M18 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 5 6",
 replay:"M4 4v6h6M4.4 10a8 8 0 1 1 .4 5",
 grid:"M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
 check:"M9 5h11M9 12h11M9 19h11M2 5l1.5 1.5L6 3.5M2 12l1.5 1.5L6 10.5M2 19l1.5 1.5L6 17.5",
 bars:"M3 3v18h18M8 16v-5m5 5V5m5 11V8",
 pages:"M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm3 5h8m-8 4h8m-8 4h4",
 compass:"M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM16.5 7.5l-2.8 6.2-6.2 2.8 2.8-6.2z",
 lab:"M9 3h6M10 3v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8",
 book:"M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1v15",
 help:"M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM9.3 9a2.7 2.7 0 1 1 4.4 2.1q-1.7 1-1.7 2.4M12 17h.01",
 calendar:"M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM7 3v4m10-4v4M3 10h18",
 printer:"M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6zM17 11h1",
 copy:"M9 9h12v12H9zM5 15H3V3h12v2",
 lock:"M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2ZM8 10V7a4 4 0 1 1 8 0v3m-4 5v2",
 moon:"M21 13a9 9 0 1 1-10-10 7.5 7.5 0 0 0 10 10Z",
 sun:"M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19",
 out:"M5 19 19 5M6 5h13v13",down:"m6 9 6 6 6-6",right:"M4 12h16m-6-6 6 6-6 6",
 people:"M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0ZM16 4a3.3 3.3 0 0 1 0 6.4M17 14a5 5 0 0 1 5 5v2",
 type:"M4 7V4h16v3M12 4v16m-4 0h8",
 target:"M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 12h.01",
 eye:"M2 12Q12-3 22 12 12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z",
 scale:"M4 6h16M12 3v17M8 21h8M5 6l-3.5 9a4 4 0 0 0 7 0ZM19 6l-3.5 9a4 4 0 0 0 7 0Z",
 cursor:"M4 3l6 17 2-7 7-2ZM15 5l2-3m2 5 3-1M5 15l-3 2m11-3 7 7",
 chat:"M6 4h12a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H9l-6 3V7a3 3 0 0 1 3-3Z",
 chain:"M9 14a4.5 4.5 0 0 1 0-6l4-4a4.95 4.95 0 0 1 7 7l-2 2m-3-3a4.5 4.5 0 0 1 0 6l-4 4a4.95 4.95 0 0 1-7-7l2-2"
};
function icon(name){
 const s=document.createElementNS(svgNS,"svg"),p=document.createElementNS(svgNS,"path");
 for(const [k,v] of Object.entries({viewBox:"0 0 24 24",class:"ico",fill:"none",stroke:"currentColor","stroke-width":1.8,"stroke-linecap":"round","stroke-linejoin":"round","aria-hidden":"true"}))s.setAttribute(k,v);
 p.setAttribute("d",paths[name]);s.append(p);return s;
}
const colors=["#6055e9","#9783fa","#5d9af7","#35c5b0","#f6b853","#f48173","#cf7ed7","#b7bed3"];
const paint=index=>colors[index]||"hsl("+Math.round(index*137.51%360)+" 58% 56%)";
const tip=$("#tooltip");
function hideTip(){tip.hidden=true}
function showTip(el,text,e){
 tip.textContent=text;
 tip.hidden=false;
 const rect=el.getBoundingClientRect();
 const x=e?.clientX??rect.left+rect.width/2, y=e?.clientY??rect.top;
 tip.style.left=Math.max(6,Math.min(innerWidth-tip.offsetWidth-6,x-tip.offsetWidth/2))+"px";
 tip.style.top=Math.max(6,Math.min(innerHeight-tip.offsetHeight-6,y>tip.offsetHeight+15?y-tip.offsetHeight-10:y+18))+"px";
}
function hoverInfo(el,text,enter=()=>{},leave=()=>{}){
 el.addEventListener("pointerenter",e=>{if(e.pointerType!=="touch"){enter();showTip(el,text,e)}});
 el.addEventListener("pointerleave",()=>{hideTip();leave()});
 el.addEventListener("focus",()=>{enter();showTip(el,text)});
 el.addEventListener("blur",()=>{hideTip();leave()});
}
addEventListener("scroll",hideTip,{passive:true});
addEventListener("keydown",e=>{if(e.key==="Escape"){hideTip();highlight(selected)}});
function play(el,from,to,ms=300,delay=0){
 if(reduce.matches||!el.animate)return;
 el.animate([from,to],{duration:ms,delay,fill:"backwards",easing:"cubic-bezier(.16,.88,.3,1)"});
}
function highlight(name){
 const group=byType.get(name);
 $("#wheel-label").textContent=group?group.name:"전체 원글";
 $("#wheel-total").replaceChildren(whole.format(group?group.entries.length:posts.length),make("small","","편"));
 for(const el of $("#donut").children){
  el.classList.toggle("hot",name===el.dataset.category);
  el.classList.toggle("dim",!!name&&name!==el.dataset.category);
 }
}
// Sweep the real segment lengths in chart order. Hover, keyboard and touch
// interrupt the entrance at once, with all values already available.
function animateBreakdown(lead = 420) {
  const chart = $("#donut");
  const arcs = Array.from(chart.children);
  finishBreakdown();
  if (reduce.matches || !chart.animate || chart.getBoundingClientRect().top >= innerHeight) return;
  chartMotion?.unobserve(chart);
  const time = 920;
  const circumference = 2 * Math.PI * 90;
  let cursor = 0;
  for (const arc of arcs) {
    const full = arc.getAttribute("stroke-dasharray");
    const fraction = parseFloat(full) / circumference;
    arc.animate([
      {strokeDasharray:"0 " + circumference},
      {strokeDasharray:full}
    ], {
      delay:lead + 60 + cursor * time,
      duration:Math.max(16, time * fraction),
      easing:"linear", fill:"backwards"
    });
    cursor += fraction;
  }
  const center = $("#wheel .center");
  center.animate([
    {transform:"scale(.92)",opacity:.75},
    {transform:"scale(1.04)",opacity:1,offset:.6},
    {transform:"scale(1)",opacity:1}
  ],{delay:lead+400,duration:680,easing:"ease-out"});
  chart.animate([
    {transform:"rotate(-134deg) scale(.85)",opacity:.7},
    {transform:"rotate(-90deg) scale(1)",opacity:1}
  ],{delay:lead,duration:1050,easing:"cubic-bezier(.16,.8,.25,1)",fill:"backwards"});
}

function finishBreakdown() {
  for(const animation of $("#wheel").getAnimations?.({subtree:true}) || []) animation.cancel();
}

// Trigger each chart when it first enters view, including below the mobile fold.
// Text, labels and hit areas remain in their final positions throughout.
let chartMotion;
function watchCharts(){
  if (!window.IntersectionObserver || reduce.matches) return;
  const table = $("#comparison-rows"), plot = $("#plot"), ring = $("#donut");
  chartMotion = new IntersectionObserver(entries=>{
    for (const {target,isIntersecting} of entries) {
      if (!isIntersecting) continue;
      chartMotion.unobserve(target);
      if (reduce.matches || matchMedia("print").matches) continue;
      if (target===ring) {
        animateBreakdown(0);
      } else if (target===table) {
        for(const [i,row] of Array.from(table.rows).entries()){
          for (const bar of row.querySelectorAll(".fill")) {
            play(bar,{transform:"scaleX(.03)"},{transform:"scaleX(1)"},540,Math.min(i,8)*42);
          }
        }
      } else {
        const points=plot.querySelectorAll(".point");
        if (points.length>250) continue;
        for (const point of points) {
          const delay = parseFloat(point.style.left)*3;
          play(point,{scale:".35",opacity:.3},{scale:"1",opacity:point.dataset.marker?1:.84},390,delay);
        }
      }
    }
  },{rootMargin:"0px 0px -12% 0px"});
  for (const chart of [table,plot,ring]) {
    if(chart.getBoundingClientRect().top>=innerHeight && chart.clientHeight)chartMotion.observe(chart);
  }
  const stop = () => {
    chartMotion.disconnect();
    for(const node of [table,plot]) {
      for(const effect of node.getAnimations?.({subtree:true}) || [])effect.cancel();
    }
  };
  reduce.addEventListener("change",stop);
  window.addEventListener("beforeprint",stop);
}

function drawWheel(){
 const mix = $("#mix");
 for(const event of ["pointerenter","focusin","pointerdown"]) mix.addEventListener(event,finishBreakdown);
 reduce.addEventListener("change",finishBreakdown);
 window.addEventListener("beforeprint",finishBreakdown);

 let offset=0;
 $("#mix-count").textContent=subset.length+"개 유형";
 for(const [i,g] of subset.entries()){
  const share=g.entries.length/posts.length;
  const arc=document.createElementNS(svgNS,"circle");
  const gap=subset.length===1?0:Math.min(.005,share*.13);
  const length=2*Math.PI*90;
  for(const [k,v] of Object.entries({r:90,fill:"none",stroke:paint(i),"stroke-width":32,"stroke-dasharray":((share-gap)*length)+" "+(length*(1-share+gap)),"stroke-dashoffset":-(offset+gap/2)*length,"data-category":g.name}))arc.setAttribute(k,v);
  offset+=share;$("#donut").append(arc);

  const btn=chip("","category",g.name);
  const dot=make("span","swatch");dot.style.setProperty("--paint",paint(i));
  btn.append(dot,make("span","",g.name),make("span","quiet",g.entries.length+"편"),make("b","",percent.format(share)));
  $("#legend").append(btn);
  for(const el of [btn,arc]){
   const caption=g.name+"\n"+g.entries.length+"편 / "+posts.length+"편  ·  "+percent.format(share);
   hoverInfo(el,caption,()=>highlight(g.name),()=>highlight(selected));
  }
 }
 highlight("");
}
function metricCell(label,ratio,sample,ink,desc){
 const cell=make("td");cell.append(make("strong","num",label));
 if(sample)cell.append(make("span","caption sample",sample));
 if(ratio!==null){
  const track=make("div","track"),fill=make("div","fill");
  fill.style.setProperty("--paint",ink);
  fill.style.width=(ratio*100)+"%";
  track.append(fill);cell.append(track);
  if(chartMotion)play(fill,{transform:"scaleX(.05)"},{transform:"scaleX(1)"},440);
 }
 cell.tabIndex=0;cell.setAttribute("aria-label",desc);
 hoverInfo(cell,desc);
 cell.addEventListener("click",()=>showTip(cell,desc));
 return cell;
}
function updateComparison(){
 for(const el of $("#metric-buttons").children)el.setAttribute("aria-pressed",el.dataset.metric===metric);
 for(const el of $("#legend").children)el.setAttribute("aria-pressed",el.dataset.category===selected);
 for(const el of document.querySelectorAll(".filters,.clear"))el.hidden=!selected;
 for(const el of document.querySelectorAll(".chosen"))el.textContent=selected;
 $("#mix-count").hidden=!!selected;
 $("#compare-link").replaceChildren((selected ? selected + " " : "유형별 ") + "성과 비교", icon("right"));
 highlight(selected);
 if(metric)$("#comparison-metric").textContent=metricHeading(metric);
 const results=subset.map(g=>metric?aggregate(g,metric):null);
 const maximum=Math.max(0,...results.map(r=>r?.value??0));
 const measured=results.reduce((n,r)=>n+(r?.known||0),0);
 $("#comparison-scope").textContent="원글 "+whole.format(posts.length)+"편"+(metric?" 중 "+whole.format(measured)+"편 집계":"");
 const table=$("#comparison-rows");
 const focused=table.contains(document.activeElement)?document.activeElement.dataset.category:null;
 table.replaceChildren();
 for(const [i,{name,entries}] of subset.entries()){
  const row=make("tr"),th=make("th"),btn=chip("","category",name);
  th.scope="row";row.toggleAttribute("data-active",selected===name);
  btn.className="category-button";btn.setAttribute("aria-pressed",selected===name);
  const dot=make("span","swatch");dot.style.setProperty("--paint",paint(i));
  btn.append(dot,name);th.append(btn);
  const share=entries.length/posts.length;
  row.append(th,metricCell(percent.format(share),share,entries.length+"편","#abb1ca",name+" · 발행 비중\n전체 "+posts.length+"편 중 "+entries.length+"편 ("+percent.format(share)+")"));
  if(metric){
   const {value,known}=results[i];
   const label=value==null?"미확인":average.format(value)+config[metric].unit;
   const help=metric==="rate"?"팔로우 합계 ÷ 조회 합계 × 1,000":metric==="views"?"조회수를 정렬한 가운데 값":"확인한 글의 합계 ÷ 확인한 편수";
   row.append(metricCell(label,value===null?null:value/(maximum||1),known?known+"편 기준":"",paint(i),name+" · "+metricHeading(metric)+" "+label+"\n"+entries.length+"편 중 "+known+"편 확인\n"+help));
  }
  table.append(row);
  if(name===focused)btn.focus({preventScroll:true});
 }
 renderRepeatEvidence($("#repeat-evidence"),selected,metric,posts);
}
function refresh(){
 hideTip();expanded=false;updateComparison();updatePosts();drawPairs();
}
function nav(){
 const entries = [
   ["overview","grid","개요"],
   ["writing-checklist","check","체크리스트"],
   ["report-data","bars","유형별 성과"],
   ["pairs","scale","두 글 비교"],
   ["posts-section","pages",metric?"반응 상위 글":"글 분석"],
   ["growth-review","compass","운영 방향"],
   ["brand-direction","calendar","발행 계획"],
   ["growth-experiment","lab","다음 글 실험"]
 ];
 const links=[];
 for(const [id,glyph,label] of entries){
  const section=$("#"+id);
  if(section.hidden)continue;
  const a=make("a");
  a.append(icon(glyph),label);
  a.href="#"+id;$("#toc").append(a);links.push([a,section]);
 }
 let pending=false;
 function mark(){
  pending=false;
  let active=links[0][0];
  for(const [a,section] of links)if(section.getBoundingClientRect().top<Math.max(135,innerHeight*.2))active=a;
  if(scrollY+innerHeight>=document.documentElement.scrollHeight-3)active=links.at(-1)[0];
  if(active.hasAttribute("aria-current"))return;
  for(const [a] of links)a.removeAttribute("aria-current");
  active.setAttribute("aria-current","location");
  if(innerWidth<=730)$("#toc").scrollLeft=active.offsetLeft-28;
 }
 addEventListener("scroll",()=>{if(!pending){requestAnimationFrame(mark);pending=true}},{passive:true});
 mark();
 const menu=$("#toc");
 const fade=()=>{
  menu.classList.toggle("more",menu.scrollLeft+menu.clientWidth<menu.scrollWidth-2);
  menu.classList.toggle("before",menu.scrollLeft>2);
 };
 menu.addEventListener("scroll",fade,{passive:true});
 addEventListener("resize",fade,{passive:true});fade();
 const media=matchMedia("(max-width:1050px)");
 const rearrange=()=>{
  const owner=$("#owner");owner.classList.toggle("inline",media.matches);
  (media.matches?$("#rail"):$(".rail-end")).append(owner);
 };
 media.addEventListener("change",rearrange);rearrange();
}
function start(){
 document.title="Threads 분석 · "+account.handle+(account.demo?" · 가상 계정":"");
 $("#period").append(account.period);
 $("#overview").dataset.account=account.handle;
 $("#access").textContent=account.demo?"가상 계정":account.privateReport?"비공개":"공개 자료";
 if(account.privateReport&&!account.demo)$("#access").prepend(icon("lock"));
 const owner=link(account.handle,account.profile);
 owner.prepend(make("span","avatar",account.handle.replace(/^@/,"").slice(0,1)));
 $("#owner").append(owner);
 $("#posts-section").hidden=!cases.length;$("#metric-buttons").hidden=available.length<2;
 for(const key of available)$("#metric-buttons").append(chip(config[key].label,"metric",key));
 $("#comparison-metric").hidden=!metric;
 $("#method").append(make("p","",account.handle+" · "+account.period+" · "+account.observed+" 관찰"));
 for(const line of account.method)$("#method").append(make("p","",line));
 if(account.references?.length){
  const sources=make("p","source-links");
  for(const source of account.references)sources.append(link(source.label,source.url));
  $("#method").append(sources);
 }
 for(const el of document.querySelectorAll("[data-glyph]"))el.prepend(icon(el.dataset.glyph));
 $("#brand-toggle").append(icon("down"));
 $("#brand-toggle").onclick=()=>{
  const box=$("#report-brand");
  box.hidden=!box.hidden;
  $("#brand-toggle").setAttribute("aria-expanded",!box.hidden);
  if(!box.hidden)play(box,{opacity:.4,transform:"translateY(-8px)"},{opacity:1,transform:"none"});
 };
 $("#theme").append(icon("moon"));
 $("#theme").onclick=()=>{
  const dark=document.documentElement.classList.toggle("dark");
  $("#theme").setAttribute("aria-pressed",dark);
  $("#theme").title=dark?"라이트 모드":"다크 모드";
  $("#theme").replaceChildren(icon(dark?"sun":"moon"));
 };
 $("#print").onclick=()=>window.print();
 $(".duo").classList.toggle("solo",!reviewItems);
 renderBranding();
 renderChecklist();
 renderPrincipleLibrary();
 renderGrowthReview();
 renderRoleMix();
 for(const el of document.querySelectorAll(".rail-end a")) el.onclick=()=>{$(el.hash).open=true};
 drawWheel();
 initPairs();
 refresh();
 nav();
 watchCharts();
 sculpture();
}
document.addEventListener("click",e=>{
 const b=e.target.closest("[data-metric],[data-category],.clear");
 if(!b){if(!e.target.closest("td,.point"))hideTip();return}
 if(b.dataset.metric){
  metric=b.dataset.metric;
  if(pairKeys.includes(metric))metricPicker.set(metric);
 }
 else selected=b.classList.contains("clear")||selected===b.dataset.category?"":b.dataset.category;
 refresh();
});
$("#show-all").onclick=()=>{expanded=!expanded;updatePosts()};
document.addEventListener("toggle",e=>{
 if(!e.target.matches("details[open]"))return;
 const el=e.target.querySelector(":scope > summary + *");
 if(el)play(el,{opacity:.35,transform:"translateY(-5px)"},{opacity:1,transform:"none"},240);
},true);

// Use the same published population as the table. Neither the missing metric
// nor a different observation window is imputed from an older public snapshot.
const pairKeys=["follows","replies","shares","visits","likes","reposts","quotes","rate"].filter(k=>
 posts.filter(p=>val(p,"views")!==null && val(p,k)!==null).length>1);
// All comparison pickers share one popup lifecycle. Build long post lists only on open.
let closePicker = null;
function picker(root, label, choices, change, searchable=false) {
  const button = make("button","picker-button");
  const value = make("span","picker-value");
  const listId = root.id + "-options";
  button.type = "button";
  button.setAttribute("aria-haspopup","listbox");
  button.setAttribute("aria-expanded","false");
  button.append(value,icon("down"));
  root.classList.add("picker");
  root.append(button);
  let current;
  function set(key) {
    current = choices.find(choice => choice.key === key);
    value.textContent = current.title;
    button.setAttribute("aria-label",label + ", " + current.title);
  }

  function open() {
    closePicker?.();
    hideTip();
    const popup = make("div","picker-popup");
    const list = make("div","picker-list");
    const empty = make("p","picker-empty","검색 결과가 없어요");
    empty.setAttribute("role","status");
    list.id = listId;
    list.setAttribute("role","listbox");
    list.setAttribute("aria-label",label);
    const field = searchable ? make("input") : list;
    if (searchable) {
      const search = make("div","picker-search");
      field.placeholder = "제목이나 글 유형 검색";
      field.autocomplete = "off";
      field.setAttribute("role","combobox");
      field.setAttribute("aria-label", label + " 검색");
      field.setAttribute("aria-autocomplete","list");
      field.setAttribute("aria-expanded","true");
      field.setAttribute("aria-controls",listId);
      search.append(icon("search"),field);
      popup.append(search);
    } else list.tabIndex = -1;
    popup.append(list,empty);
    root.append(popup);
    button.setAttribute("aria-expanded","true");
    button.setAttribute("aria-controls",listId);
    const controller = new AbortController();
    const {signal} = controller;
    function close(restore=false) {
      controller.abort();
      closePicker = null;
      popup.remove();
      button.removeAttribute("aria-controls");
      button.setAttribute("aria-expanded","false");
      if (restore) button.focus({preventScroll:true});
    }
    closePicker = close;

    function position() {
      const rect = button.getBoundingClientRect();
      const view = window.visualViewport;
      const top = (view?.offsetTop || 0) + 8;
      const bottom = top + (view?.height || innerHeight) - 16;
      const left = (view?.offsetLeft || 0) + 10;
      const width = Math.min((view?.width || document.documentElement.clientWidth)-20,
        Math.max(rect.width,searchable ? 356 : 188));
      const above = rect.top-top-7, below = bottom-rect.bottom-7;
      const up = below < (searchable ? 330 : 245) && above > below;
      const space = Math.max(above,below);
      const overlay = space < 160 || rect.top > bottom || rect.bottom < top;
      const limit = overlay ? bottom-top : up ? above : below;
      const x = searchable ? (innerWidth<=540 ? (innerWidth-width)/2 : rect.left) : rect.right-width;
      popup.style.width = width+"px";
      popup.style.maxHeight = Math.min(searchable ? 374 : 340,limit)+"px";
      popup.style.left = Math.max(left,Math.min(left+(view?.width || document.documentElement.clientWidth)-20-width,x))+"px";
      popup.style.top = (overlay ? top : up ? rect.top-popup.offsetHeight-7 : rect.bottom+7)+"px";
      popup.dataset.up = String(up);
    }

    let matches, active;
    function move(index) {
      matches[active]?.classList.remove("is-active");
      active = Math.max(0,Math.min(index,matches.length-1));
      const row = matches[active];
      if (!row) return field.removeAttribute("aria-activedescendant");
      row.classList.add("is-active");
      field.setAttribute("aria-activedescendant",row.id);
      const y = row.offsetTop;
      if (y < list.scrollTop) list.scrollTop = y;
      else if (y+row.offsetHeight > list.scrollTop+list.clientHeight)
        list.scrollTop = y+row.offsetHeight-list.clientHeight;
    }
    function choose(index) {
      const row = matches[index];
      if (!row) return;
      close(true);
      if (row.choice !== current) change(row.choice.key);
    }
    const normalize = text => text.normalize("NFC").toLowerCase().replace(/\s+/g,"");
    const options = choices.map((choice,index) => {
      const row = make("div","picker-option");
      row.id = listId+"-"+index;
      row.setAttribute("role","option");
      row.setAttribute("aria-selected",choice === current);
      row.choice = choice;
      const copy = make("div","picker-copy");
      copy.append(make("span","",choice.title));
      if (choice.detail) copy.append(make("small","",choice.detail));
      row.append(copy,icon("tick"));
      row.onmousedown = e => e.preventDefault();
      row.onclick = () => choose(matches.indexOf(row));
      row.onpointermove = e => {
        if (e.pointerType === "mouse" && matches[active] !== row) move(matches.indexOf(row));
      };
      row.searchText = normalize(choice.title+" "+(choice.detail || ""));
      return row;
    });
    function filter() {
      const query = searchable ? normalize(field.value) : "";
      matches?.[active]?.classList.remove("is-active");
      matches = query ? options.filter(row => row.searchText.includes(query)) : options;
      list.replaceChildren(...matches);
      empty.hidden = matches.length > 0;
      position();
      const index = query ? 0 : matches.findIndex(row => row.choice === current);
      list.scrollTop = matches[Math.max(0,index-2)]?.offsetTop || 0;
      move(index);
    }
    field.oninput = filter;
    field.onkeydown = event => {
      if (event.isComposing || event.keyCode === 229) return;
      switch (event.key) {
        case "Tab": if (!event.shiftKey) return; close(true); break;
        case "Escape": close(true); break;
        case "ArrowDown": move(active+1); break;
        case "ArrowUp": move(active-1); break;
        case "Home": if (searchable) return; move(0); break;
        case "End": if (searchable) return; move(matches.length-1); break;
        case " ": if (searchable) return; choose(active); break;
        case "Enter": choose(active); break;
        default: return;
      }
      event.preventDefault();
    };
    const outside = event => { if (!root.contains(event.target)) close(); };
    document.addEventListener("pointerdown",outside,{signal,capture:true});
    document.addEventListener("focusin",outside,{signal});
    window.addEventListener("resize",position,{signal});
    window.addEventListener("scroll",()=>{
      const rect = button.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > innerHeight) close();
      else position();
    },{signal,passive:true});
    window.visualViewport?.addEventListener("resize",position,{signal});
    window.visualViewport?.addEventListener("scroll",position,{signal});
    window.addEventListener("beforeprint",()=>close(),{signal});
    filter();
    field.focus({preventScroll:true});
    const dy = popup.dataset.up === "true" ? 5 : -5;
    play(popup,{opacity:.3,transform:"translateY("+dy+"px)"},{opacity:1,transform:"none"},170);
  }
  button.onclick = () => button.getAttribute("aria-expanded")==="true" ? closePicker(true) : open();
  button.onkeydown = e => {
    if (e.key==="ArrowDown" || e.key==="ArrowUp") {
      e.preventDefault();
      open();
    } else if (e.key==="Escape") closePicker?.(true);
  };
  return {set,get key(){return current.key;}};
}

let metricPicker, postPickers=[];
function initPairs(){
 if(!pairKeys.length)return;
 $("#pairs").hidden=false;
 metricPicker=picker($("#pair-metric"),"조회수와 비교할 지표",
   pairKeys.map(key=>({key,title:config[key].label})),
   key=>{metricPicker.set(key);drawPairs()});
 metricPicker.set(pairKeys[0]);
}
function suggestPair(rows,key){
 // Prefer a same-category pair within 25% reach, then the widest outcome gap.
 const sorted=[...rows].sort((a,b)=>a.metrics.views-b.metrics.views);
 let best=null,score=-Infinity;
 const max=Math.max(1,...rows.map(p=>val(p,key)));
 for(let i=0;i<sorted.length-1;i++){
  const a=sorted[i],low=a.metrics.views;
  for(let j=i+1;j<sorted.length;j++){
   const b=sorted[j],high=b.metrics.views;
   const close=low>0 && high<=low*1.25, same=a.category===b.category;
   if((!close&&j>i+1)||j-i>300)break;
   const gap=Math.abs(val(a,key)-val(b,key))/max;
   const annotated = a.analysis?.hook && b.analysis?.hook;
   const rank=(close?12:0)+(same?3:0)+(gap>0?5:0)+gap+(annotated?1.2:0);
   if(rank>score){score=rank;best=[a,b]}
  }
 }
 return best;
}
function drawPairs(){
 if(!pairKeys.length)return;
 closePicker?.();
 const key=metricPicker.key;
 const rows=(selected?byType.get(selected).entries:posts).filter(p=>val(p,"views")!==null&&val(p,key)!==null);
 $("#plot-content").hidden=rows.length<2;
 $("#pair-empty").hidden=rows.length>=2;
 if(rows.length<2)return;
 const plot=$("#plot");
 const prev=new Map(Array.from(plot.querySelectorAll(".point"),pt=>[pt.dataset.key,parseFloat(pt.style.bottom)]));
 plot.replaceChildren();
 const views=rows.map(p=>val(p,"views")), min=Math.min(...views),max=Math.max(...views,1);
 const lo=min<10?0:Math.floor(Math.log10(min)),hi=Math.max(lo+1,Math.ceil(Math.log10(max)));
 const x=v=>100*((lo===0?Math.log10(1+v)/Math.log10(1+10**hi):(Math.log10(v)-lo)/(hi-lo)));
 const top=Math.max(...rows.map(p=>val(p,key)),1);
 const step=10**Math.floor(Math.log10(top/3));
 const yStep=Math.max(key==="rate" ? 0.01 : 1,Math.ceil(top/3/step)*step);
 for(let i=0;i<=3;i++){
  const axis=make("div","y-axis");
  axis.style.bottom=i*100/3+"%";
  axis.append(make("span","",new Intl.NumberFormat("ko-KR",{notation:"compact",maximumFractionDigits:2}).format(i*yStep)));plot.append(axis);
 }
 const xStep=Math.ceil((hi-lo)/4);
 for(let i=hi;i>=lo;i-=xStep){
  const v=i===0?0:10**i;
  const axis=make("span","x-tick",new Intl.NumberFormat("ko-KR",{notation:"compact"}).format(v));
  axis.style.left=x(v)+"%";plot.append(axis);
 }
 const pins=postPickers.map(menu=>menu.key);
 const manual=pins.map(id=>rows.find(p=>p.key===id));
 const preserve=plot.dataset.manual==="yes"&&manual.length===2&&manual.every(Boolean);
 if(!preserve)plot.dataset.manual="no";
 const chosen=preserve?manual:suggestPair(rows,key);
 const buttons=[];
 postPickers=[];
 let next=0;
 function paintPair(auto=false){
  const [a,b]=chosen;
  const both=chosen.map(p=>val(p,"views")).sort((u,v)=>u-v);
  const similar=both[0]>0&&both[1]<=both[0]*1.25;
  const facts=[];
  if(auto)facts.push("추천 비교");
  if(a.category===b.category)facts.push(a.category);
  if(similar)facts.push("조회수 차이 25% 이내");
  const gap=Math.abs(val(a,key)-val(b,key));
  facts.push(config[key].label+" "+numeric(gap,key)+" 차이");
  $("#pair-hint").textContent=facts.join(" · ");
  const adjacent=Math.abs(x(a.metrics.views)-x(b.metrics.views))*plot.clientWidth/100<25 && gap*plot.clientHeight/(3*yStep)<25;
  for(const [i,btn] of buttons.entries()){
   const idx=chosen.indexOf(rows[i]);
   const marker=idx<0?"":"AB"[idx];
   btn.dataset.marker=marker;
   btn.classList.toggle("adjacent",idx>=0&&adjacent);
   btn.setAttribute("aria-pressed",idx>=0);
   btn.textContent=marker;
  }
  for(const [i,p] of chosen.entries()){
   const col=$("#versus").children[i];
   postPickers[i].set(p.key);
   const info=make("div","compare-copy");
   const summary=make("p","quiet",p.date.replaceAll("-",".")+" · "+p.category);
   const scores=make("p","compare-stats");
   scores.append("조회 "+numeric(val(p,"views"),"views"),make("strong","",config[key].label+" "+numeric(val(p,key),key)));
   info.append(summary,scores);
   if(p.excerpt)info.append(make("blockquote","",p.excerpt));
   if(p.analysis?.observation||p.analysis?.hook)info.append(make("p","",p.analysis.observation||p.analysis.hook));
   if(p.url && !account.demo)info.append(link("원글 보기",p.url));
   col.querySelector(".compare-copy")?.remove();col.append(info);
   play(info,{opacity:.38,transform:"translateY(3px)"},{opacity:1,transform:"none"},210);
  }
 }
 function pick(p,i){
  plot.dataset.manual="yes";
  if(chosen.includes(p))chosen.reverse();
  else chosen[i]=p;
  next=1-i;paintPair();
 }
 $("#pair-scope").textContent=rows.length+"편 · 점을 눌러 글 선택";
 $("#versus").replaceChildren();
 const choices=rows.map(p=>({key:p.key,title:p.title,detail:p.date.replaceAll("-",".")+" · "+p.category}));
 for(let i=0;i<2;i++){
  const col=make("div"),name="AB"[i],heading=make("div","pair-heading");
  const menu=make("div");
  menu.id="pair-post-"+name;
  postPickers.push(picker(menu,"비교할 글 "+name,choices,
    id=>pick(rows.find(p=>p.key===id),i),true));
  heading.append(make("b","marker",name),menu);
  col.append(heading);$("#versus").append(col);
 }
 const indices=new Map(subset.map((g,i)=>[g.name,i]));
 const height=plot.clientHeight;
 for(const p of rows){
  const btn=make("button","point");
  btn.type="button";btn.tabIndex=-1;
  btn.dataset.key=p.key;
  btn.style.left=x(p.metrics.views)+"%";
  btn.style.bottom=100*val(p,key)/(3*yStep)+"%";
  btn.style.setProperty("--paint",paint(indices.get(p.category)));
  const text=p.title+"\n조회 "+numeric(p.metrics.views,"views")+" · "+config[key].label+" "+numeric(val(p,key),key);
  btn.setAttribute("aria-label",text);hoverInfo(btn,text);
  btn.onclick=()=>{if(!chosen.includes(p))pick(p,next);showTip(btn,text)};
  plot.append(btn);buttons.push(btn);
  if(prev.has(p.key)&&rows.length<600){
   const dy=(parseFloat(btn.style.bottom)-prev.get(p.key))*height/100;
   if(Math.abs(dy)>1)play(btn,{transform:"translate(-50%,calc(50% + "+dy+"px))"},{transform:"translate(-50%,50%)"},430);
  }
 }
 paintPair(!preserve);
 play(plot,{opacity:.3},{opacity:1},230);
}
start();
