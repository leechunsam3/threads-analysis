// Expand the short, line-based AI reply into the same model as saved JSON reports.
function parseBrief(text, rules) {
  const rows = [];
  for (let line of text.split(/\r?\n/)) {
    line = line.trim().replaceAll("｜","|").replace(/^\|\s*|\s*\|$/g,"");
    if (!line || line.startsWith("```")) continue;
    if (line === "계속") {
      // A continuation repeats the last (possibly truncated) line in full.
      rows.pop();
      continue;
    }
    rows.push(line.split("|").map(field => field.trim()));
  }
  if (rows.at(-1)?.[0] !== "끝") throw new Error("답변의 마지막 줄이 없어요.");
  const widths = new Map([["계정",6],["인상",4],["글",7],["평가",5],["사례",4],["방향",5],["실험",6],["끝",1]]);
  const groups = new Map([...widths.keys()].map(key => [key,[]]));
  for (const [i,row] of rows.entries()) {
    if (row.length !== widths.get(row[0]) || row.some(field => !field)) {
      throw new Error((i+1)+"번째 줄의 항목과 구분 기호(|)를 확인해 주세요.");
    }
    groups.get(row[0]).push(row.slice(1));
  }
  function single(key) {
    const group = groups.get(key);
    if (group.length !== 1) throw new Error(key+" 항목은 한 줄이 필요해요.");
    return group[0];
  }
  single("끝");
  const [id,observed,count,headline,method] = single("계정");
  if (!/^@?[a-z\d._]+$/i.test(id)) throw new Error("계정 아이디를 확인해 주세요.");
  const handle = "@"+id.replace(/^@/,"");
  const profile = "https://www.threads.com/"+handle;
  const last = new Date(observed+"T00:00:00Z");
  if (!Number.isFinite(+last) || last.toISOString().slice(0,10) !== observed) throw new Error("계정 줄의 확인일을 확인해 주세요.");
  const first = new Date(+last - 14*86400000).toISOString().slice(0,10);
  const period = first+" ~ "+observed;
  const [reader,insight,feedback] = single("인상");
  const [title,observation,action,metric] = single("방향");
  const [question,hold,change,measure,decision] = single("실험");
  function numbered(key,total) {
    const group = groups.get(key);
    const byNumber = new Map(group.map(([number,...row]) => [Number(number),row]));
    const numbers = Array.from({length:total},(_,i)=>i+1);
    if (group.length !== total || numbers.some(i=>!byNumber.has(i))) {
      throw new Error(key+" 번호가 1부터 "+total+"까지 한 번씩 필요해요.");
    }
    return numbers.map(i=>byNumber.get(i));
  }
  if (!/^(?:[1-9]|[12]\d|30)$/.test(count)) throw new Error("계정 줄의 분석 편수는 1~30 사이의 숫자로 적어 주세요.");
  const missing = value => /^(?:-|—|–|null|확인 불가)$/i.test(value);
  const keys = ["likes","replies","views","reposts","quotes","shares"];
  const posts = numbered("글",Number(count)).map(([date,category,title,code,stats],index) => {
    if (date < first || date > observed) throw new Error((index+1)+"번 글이 최근 15일 범위를 벗어났어요.");
    const post = {date,category,title,metrics:{}};
    if (!missing(code)) {
      if (/^[a-z\d_-]+$/i.test(code)) post.url = profile+"/post/"+code;
      else post.url = threadURL(code,handle,true);
    }
    const values = stats.split(",").map(v=>v.trim());
    if (!missing(stats) && values.length !== keys.length) throw new Error((index+1)+"번 글은 수치 6칸이 필요해요. 모르는 값은 -로 적어 주세요.");
    values.forEach((v,i)=>{ if (!missing(v) && v) post.metrics[keys[i]]=v; });
    return post;
  });
  if (!groups.get("사례").length) throw new Error("대표 글 사례가 필요해요.");
  for (const [number,excerpt,observation] of groups.get("사례")) {
    const post = posts[Number(number)-1];
    if (!post || post.analysis) throw new Error("사례의 글번호가 없거나 중복됐어요.");
    if (!missing(excerpt)) post.excerpt = excerpt;
    post.analysis = {observation};
  }
  const items = numbered("평가",rules.length).map(([counts,evidence,advice],i) => {
    const values = counts.split(",").map(v=>v.trim());
    const [clear,partial,blocked] = values.map(Number);
    const tally = values.length === 3 && values.every(v=>/^\d+$/.test(v)) ? {clear,partial,blocked} : null;
    return {rule:rules[i],tally,evidence,advice};
  });
  const account = {handle,profile,observed,period,headline,method:[method],branding:[{label:"글에서 찾은 단서",insight}],
    perception:{headline,insight:reader,feedback},
    principles:{scope:period+" · 원글 "+posts.length+"편 중 각 원칙에 해당하는 글만 평가했어요.",items},
    growthReview:{decisions:[{kind:"test",title,observation,action,metric}],experiment:{question,hold,change,measure,decision}}};
  return {v:1,account,posts};
}
