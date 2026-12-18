// Run with node --test tests/brief.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const {parseBrief} = vm.runInNewContext(fs.readFileSync(__dirname+"/../site/brief.js","utf8")+"\n({parseBrief})");
const rules = Array.from({length:12},(_,i)=>"원칙 "+(i+1));
const brief = [
  "계정|@sample|2026-01-05|1|출근길 기록|원글 한 편",
  "인상|직장인|도보 시간을 적어요.|가격 기준일도 써요.",
  "글|1|2025-12-22|현장|출근길|abc_1|3,0,-,1,0,-",
  ...rules.map((_,i)=>"평가|"+(i+1)+"|1,0,0|구체적인 시간|동선을 함께 써요."),
  "사례|1|12분|이미지 확인 불가",
  "방향|출근길|동선 기록|도착 시각도 써요.|반응",
  "실험|질문|유지|변경|측정|결정",
  "끝"
].join("\n");

test("preserve measured zeroes, dates, links, evidence and rule order",()=>{
  const {account,posts} = parseBrief(brief.replaceAll("\n","\r\n"),rules);
  assert.equal(account.period,"2025-12-22 ~ 2026-01-05");
  assert.equal(posts[0].url,"https://www.threads.com/@sample/post/abc_1");
  assert.equal(posts[0].metrics.replies,"0");
  assert.ok(!("views" in posts[0].metrics));
  assert.equal(posts[0].analysis.observation,"이미지 확인 불가");
  assert.equal(account.principles.items[11].rule,rules[11]);
});
test("continue after a cutoff without duplicating the last row",()=>{
  const index = brief.indexOf("평가|8|");
  const cut = brief.slice(0,index+7);
  assert.throws(()=>parseBrief(cut,rules));
  assert.deepEqual(parseBrief(cut+"\n계속\n"+brief.slice(index),rules),parseBrief(brief,rules));
});
test("reject missing or duplicate rows, dates outside the period and shifted metrics",()=>{
  for (const invalid of [brief.replace("평가|1|","평가|2|"),brief.replace("2025-12-22","2025-12-21"),
    brief.replace("3,0,-,1,0,-","3,0"),brief.replace("글|1|","글|2|"),brief.slice(0,-1)]) {
    assert.throws(()=>parseBrief(invalid,rules));
  }
});

const detailed = brief
  .replace("사례|1|12분|이미지 확인 불가","총평|출근길의 기준|걸어 본 12분이 구체적이에요. 두 번째 문장이에요.|비 오는 날도 기록해요.")
  .replaceAll("1,0,0|구체적인 시간|동선을 함께 써요.","1,0,0|1|구체적인 시간|1|출발 지점이 빠졌어요.|동선을 함께 써요.")
  .replace("방향|출근길|동선 기록|도착 시각도 써요.|반응","방향|유지|출근길|관찰|행동|반응|1\n방향|검증|동선|해석|제안|지표|-");
test("one reply preserves the full review, paired examples and decisions",()=>{
  const {account} = parseBrief(detailed,rules);
  assert.match(account.growthReview.summary.evidence,/두 번째 문장이에요/);
  assert.equal(account.growthReview.decisions.length,2);
  assert.equal(account.growthReview.decisions[0].evidence[0].url,account.profile+"/post/abc_1");
  assert.equal(account.principles.items[0].keep.example.label,"출근길");
  assert.equal(account.principles.items[0].gap.evidence,"출발 지점이 빠졌어요.");
  assert.equal(account.growthReview.experiment.measure,"측정");
});
test("single-sided checks, unknown evidence, mixed versions and truncated review",()=>{
  const oneSide = detailed.replace("1|출발 지점이 빠졌어요.","-|-");
  const {account} = parseBrief(oneSide,rules);
  assert.equal(account.principles.items[0].evidence,"구체적인 시간");
  assert.throws(()=>parseBrief(detailed.replace("|1|구체적인 시간","|2|구체적인 시간"),rules));
  assert.throws(()=>parseBrief(detailed.replace(/^총평.*\n/m,""),rules));
  const cut = detailed.indexOf("총평");
  assert.deepEqual(parseBrief(detailed.slice(0,cut+8)+"\n계속\n"+detailed.slice(cut),rules),parseBrief(detailed,rules));
});
