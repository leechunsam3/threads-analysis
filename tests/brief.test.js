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
