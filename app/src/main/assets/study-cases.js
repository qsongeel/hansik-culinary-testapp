"use strict";

// Each case teaches one concept with two separate questions. The candidates
// for each question come from the other cases in the same group of five.
function addStudyCases(id, name, note, cases) {
  let lesson = ALL_LESSONS.find(item => item.id === id);
  if (!lesson) {
    lesson = {id, name, note, rows: [], topics: []};
    LESSONS.push(lesson);
    ALL_LESSONS.push(lesson);
  }
  const first = lesson.rows.length;
  for (const column of [1, 3]) {
    cases.forEach((item, index) => {
      const start = index - index % 5;
      const alternatives = [1, 2, 3].map(offset => cases[start + (index + offset) % 5][column + 1]);
      lesson.rows.push([item[column], item[column + 1], ...alternatives, item[5]]);
    });
  }
  lesson.concepts = cases.map(([title, , , , , explanation], index) => ({
    title, explanation, numbers: [first + index + 1, first + cases.length + index + 1]
  }));
}

const originalSummaries = {
  "practice-grain": ["전분의 호화·노화·호정화", "물과 함께 가열하면 전분이 팽윤하고, 식혀 보관하면 일부 사슬이 다시 배열된다. 빵 껍질처럼 건열에서는 호정화가 일어날 수 있다.", "글루텐", "밀가루에 물을 넣고 치대면 단백질 그물이 발달한다. 탄력이 필요한 면과 부드러움이 필요한 과자는 반죽 방법이 다르다."],
  "practice-protein": ["달걀의 선도와 응고", "저장 중 수분과 이산화탄소가 빠지면 기실이 커지고 흰자가 묽어진다. 가열하면 단백질이 변성·응고한다.", "육류의 조직", "근육의 결과 결합조직을 보고 칼질과 가열법을 고른다. 결을 끊어 썰면 씹어야 할 섬유가 짧아진다."],
  "practice-plants": ["식품 색과 갈변", "절단한 과일은 산소·효소·기질이 만나 갈변한다. 갈색이 보이면 효소의 개입 여부와 가열 조건을 먼저 구별한다.", "겔 형성", "묽은 액체도 분자들이 그물 구조를 만들어 물을 잡으면 겔이 된다. 과일 잼에서는 펙틴의 종류와 당·산 조건이 중요하다."],
  "practice-oils": ["유지의 변질", "산가는 유리지방산, 과산화물가는 초기 산화물, 요오드가는 불포화 정도를 반영한다.", "생선의 냄새", "어취에는 휘발성 아민이 관여한다. 레몬즙의 산은 아민을 덜 휘발하는 형태로 바꾼다."],
  "practice-math": ["가식률과 발주", "필요한 가식부 중량을 가식률의 소수값으로 나눈 것이 구매 중량이다. 폐기율과 가식률을 더하면 100%다.", "원가와 판매가", "재료비율은 재료비를 판매가로 나눈 값이다. 판매가를 구할 때는 재료비를 목표 비율로 나눈다."],
  "practice-nutrition": ["비타민", "수용성 비타민은 조리수에 녹아 나올 수 있다. 지용성 비타민 A·D·E·K는 지방과 함께 흡수된다.", "에너지 계산", "탄수화물과 단백질은 1 g당 약 4 kcal, 지방은 약 9 kcal다. 각 무게에 환산값을 곱한 뒤 더한다."],
  "practice-sanitation": ["자연독", "자연독은 원료의 종류와 부위에 따라 다르다. 위험 원료를 선별하고 독성 성분에 맞게 관리한다.", "식중독 예방", "원재료의 오염, 조리 중 교차오염, 조리 뒤 보관을 나누어 살핀다. 이미 형성된 일부 독소는 재가열만으로 제거하기 어렵다."],
  "practice-storage": ["저장과 동결", "동결 속도는 얼음 결정의 크기와 해동 시 조직 손상에 영향을 준다. 보관 중 온도 변동도 줄인다.", "수분활성도", "총수분량과 미생물이 이용할 수 있는 물은 다르다. 당장·염장·건조는 이용 가능한 물을 줄인다."],
  "practice-processing": ["첨가물의 기능", "유화제·증점제·산화방지제는 각각 분산·점도·산화라는 다른 성질을 조절한다.", "세척과 소독", "세척으로 오물을 제거한 뒤 목적에 맞는 방법으로 소독한다. 농도와 접촉 시간은 제품의 사용 기준을 따른다."],
  "practice-public": ["보건 지표", "새 환자는 발생률, 현재 환자는 유병률로 살핀다. 지표를 계산할 때는 기간과 분모를 먼저 정한다.", "수질 지표", "DO는 물에 녹아 있는 산소, BOD는 유기물 분해에 소비되는 산소다. 현재 농도와 요구량을 구별한다."]
};
