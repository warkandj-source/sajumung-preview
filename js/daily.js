(function (root) {
  const c = root.SajuCore;
  const animals =
    "rat ox tiger rabbit dragon snake horse sheep monkey rooster dog pig".split(
      " ",
    );
  const elements = Array.from("木火土金水");
  function summary(chart, gender) {
    const p = chart.pillars;
    const toHan = (obj) =>
      Object.fromEntries(elements.map((v, i) => [v, obj[c.ELEMS[i]]]));
    return {
      gender,
      pillars: {
        year: p.year.ganZhi,
        month: p.month.ganZhi,
        day: p.day.ganZhi,
        hour: p.time?.ganZhi ?? null,
      },
      timeKnown: !!p.time,
      dayMaster: p.day.gan.hanja,
      zodiac: animals[chart.yearZhi],
      ohaeng: toHan(chart.ohaeng.counts),
      ohaengRatio: toHan(chart.ohaeng.pct),
      siShenCount: chart.siShenCount,
      groups: chart.groups,
      year2027: {
        gan: chart.year2027.ganSiShen,
        zhi: chart.year2027.zhiSiShen,
        relations: chart.year2027.relations.map((r) => r.type),
        months: c
          .year2027Months(chart)
          .map((m) => [m.ganZhi, m.ganSiShen, m.zhiSiShen]),
      },
    };
  }
  function daily(chart, date) {
    const n = c.dayIndex(...date.split("-").map(Number));
    const self = c.GAN.indexOf(chart.dayMaster),
      branch = c.ZHI.indexOf(chart.pillars.day[1]),
      god = c.tenGod(self, n % 10);
    const delta = (c.GAN_ELEM[n % 10] - c.GAN_ELEM[self] + 5) % 5;
    const linked = (branch + (n % 12)) % 12 === 1,
      clash = Math.abs(branch - (n % 12)) === 6;
    const score = Math.max(
      0,
      Math.min(
        100,
        68 +
          [6, 9, 3, -7, 12][delta] +
          (linked ? 10 : clash ? -10 : 0) +
          (chart.siShenCount[god] || 0) -
          chart.ohaeng[elements[c.GAN_ELEM[n % 10]]] +
          (n % 7),
      ),
    );
    const line = [
      "익숙한 일을 하나 마무리해 봐요",
      "작은 아이디어를 글로 남겨 봐요",
      "미뤄 둔 약속을 정리해 봐요",
      "서두르지 말고 한 번 더 살펴봐요",
      "배우고 싶던 것에 시간을 내봐요",
    ][delta];
    return {
      score,
      headline: linked
        ? "마음이 맞는 사람과 함께 시작해 봐요"
        : clash
          ? "계획 사이에 잠깐 쉴 틈을 남겨요"
          : line,
    };
  }
  root.SajuDaily = { summary, daily };
})(globalThis);
