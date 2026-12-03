// Recompute the comparison-table statistic after removing one top contributor.
function renderRepeatEvidence(container, category, key, allPosts) {
  const wasOpen = container.querySelector("details")?.open || false;
  container.replaceChildren();
  container.hidden = !key;
  if (!key) return;

  const entries = category ? allPosts.filter(post => post.category === category) : allPosts;
  const measured = entries.filter(post => val(post, key) !== null);
  const details = make("details", "repeat-proof");
  details.open = wasOpen;
  const summary = make("summary", "disclosure-summary", key === "rate" ? "직접 팔로우가 가장 많은 한 편을 빼면" : "상위 한 편을 빼면");
  const body = make("div", "repeat-body");
  details.append(summary, body);
  container.append(details);
  const scope = (category || "전체 유형") + " · " + config[key].label + " 확인 " + measured.length + "/" + entries.length + "편";
  body.append(make("p", "caption", scope));
  if (measured.length < 2) {
    body.append(make("p", "", "같은 지표가 확인된 글이 두 편 이상 있어야 비교할 수 있어요."));
    return;
  }
  // For a pooled rate, exclude the post contributing the most follows, not a tiny denominator with a high rate.
  const countKey = key === "rate" ? "follows" : key;
  const top = measured.reduce((best, post) => val(post, countKey) > val(best, countKey) ? post : best);
  const tied = measured.filter(post => val(post, countKey) === val(top, countKey)).length;
  const remaining = measured.filter(post => post !== top);
  const total = measured.reduce((sum, post) => sum + val(post, countKey), 0);
  if (total === 0) {
    body.append(make("p", "", "확인한 " + measured.length + "편 모두 같은 결과예요. " + config[countKey].label + " 0" + config[countKey].unit));
    return;
  }
  const display = group => average.format(aggregate({entries:group}, key).value) + config[key].unit;
  body.append(make("p", "repeat-change", metricHeading(key) + "  " + display(measured) + " → " + display(remaining)));
  const topValue = val(top, countKey);
  const note = make("p");
  note.append(link(top.title, top.url), " 한 편이 ", config[countKey].label, " ", whole.format(total), config[countKey].unit,
    " 중 ", whole.format(topValue), config[countKey].unit, "에 해당해요 (", percent.format(topValue / total), ").");
  if (tied > 1) note.append(" 공동 1위 " + tied + "편 중 목록의 첫 글을 뺐어요.");
  body.append(note);
  if (key !== "views") {
    const positive = remaining.filter(post => val(post, countKey) > 0).length;
    body.append(make("p", "caption", "그 밖의 " + remaining.length + "편 중 " + positive + "편에서도 " + config[countKey].label + " 기록이 있어요."));
  }
}
