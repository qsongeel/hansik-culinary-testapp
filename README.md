# 한식조리기능사 완전정복 1.2.0

갤럭시에서 한식조리기능사 필기 기출을 회차별로 풀고, 틀린 문항을 반복해서 복습하는 개인 학습 앱이다. 기존 조리기능사 앱의 공개 기능을 참고하여 별도의 소스와 화면으로 구현했다.

## 갤럭시에서 사용하기

1. Android 8.0 이상 기기에서 `Hansik-Mastery-1.2.0.apk`를 내려받는다. ‘내 파일 → 다운로드’에서 APK를 열어 설치하고 ‘한식조리기능사 완전정복’을 실행한다. 운영체제와 함께 Android System WebView를 최신 지원 버전으로 유지한다.
2. ‘기출문제’에서 연도와 시행일을 고른다. 2004~2016년 47회차가 등록돼 있다. 선택한 회차를 처음 열 때 인터넷에서 문제·정답·해설을 읽어 기기에 저장한다. 저장한 회차는 오프라인에서 다시 열 수 있다. 연결 오류 화면에서는 ‘다시 시도’하거나 ‘쿡패스에서 원문 열기’로 해당 페이지 전체를 복사한 뒤 ‘원문을 복사해 가져오기’를 쓸 수 있다.
3. 보기를 누르면 정답과 해설이 바로 나온다. ‘다음 문제’로 이동하며, 나갔다 돌아오면 풀던 위치에서 이어진다.
4. ‘오답노트’에는 틀린 문제가 쌓인다. 개별 문제 또는 전체 묶음으로 복습하고, 복습에서 두 번 연속 맞히면 ‘복습 완료’로 이동한다. 완료된 문제도 다시 풀 수 있고, 다시 틀리면 복습 목록으로 돌아온다.
5. ‘내 학습 기록’에서 기출 회차 이름을 누르면 매번의 완료 일시, 몇 번째 풀이인지, 100점 환산 점수, 맞힌 수를 볼 수 있다. 마지막 문제에 답할 때 한 번만 저장한다. 예를 들어 60개 중 50개를 맞히면 83.3점이다. 개념 연습과 오답 복습은 기출 응시 횟수에서 제외한다.
6. ‘개념 연습’에서 27개 단원 중 하나를 고른다. 단원마다 자체 제작한 4지선다 20문항이 들어 있고, 총 540문항을 오프라인으로 풀 수 있다. 단원 결과 화면의 ‘단원 핵심 개념’에서 요약을 읽고 관련 문항을 펼치면 질문·정답·해설을 확인할 수 있다. 이번에 틀린 문항은 번호가 표시된다.

| 학습 영역 | 앱에 표시되는 단원 |
| --- | --- |
| 위생과 안전 | 식품위생, 식품 위해와 예방, 첨가물과 위생관리, 공중보건과 수질, 안전과 보관 |
| 재료와 구매 | 한식 재료관리, 곡류와 반죽, 달걀과 육류, 색소와 겔, 유지와 생선, 비타민과 열량, 저장과 수분, 구매와 원가, 발주와 원가 |
| 한식 기초 | 조리원리, 한식 조리실무 |
| 조리법별 연습 | 밥, 죽, 국·탕, 찌개, 전·적, 생채·회, 조림·초, 구이, 숙채, 볶음, 김치 |

앱은 2026~2028년 필기 주요항목을 학습용으로 나누어 구성했다. 문제는 자체 연습용이며, 별점은 기출 표본을 조사한 기존 문항에 표시한다. [큐넷 출제기준 원문](https://www.q-net.or.kr/pageLink.do?jmCd=7910&link=cst/cstReport&mcrtrNo=1030) · [식품위생법 제53조](https://www.law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1029484599)

### 업데이트와 이전 기록

패키지는 `kr.studynote.hansik`, versionCode는 3이다. 기존 배포본이 설치된 기기에서는 같은 서명의 새 APK를 열어 ‘업데이트’를 선택한다. 기존 앱을 삭제하면 기기의 학습 기록도 삭제된다. 1.0·1.1의 단원과 문항 ID, 기존 보기 순서를 유지한다. 10문항을 마친 단원은 11번부터 이어지며, 풀이 중이던 단원은 같은 위치에서 계속한다.

### 빈출도 계산

2004~2016년 지필 기출 가운데 서로 다른 10개 연도의 첫 회차를 선택했다. 총 600문항의 질문을 대조한 뒤 주제와 직접 관련 있는 문항의 시행일과 번호를 기록했다. 같은 주제가 한 회차에서 여러 번 나오면 한 회차로 집계했다. 별은 예시문제가 다루는 **개념 단위**의 표본 집계이며 해당 예시 지문이 그대로 출제된 횟수나 앞으로의 출제 확률과는 다르다.

| 표본에서 확인한 회차 수 | 표시 |
| --- | --- |
| 1~2회 | ★☆☆☆☆ |
| 3~4회 | ★★☆☆☆ |
| 5~6회 | ★★★☆☆ |
| 7~8회 | ★★★★☆ |
| 9~10회 | ★★★★★ |

표본 시행일은 2004-02-01, 2005-01-30, 2006-01-22, 2008-02-03, 2009-01-18, 2010-01-31, 2012-02-12, 2014-01-26, 2015-01-25, 2016-01-24다. 각 개념에서 확인한 대표 기출 문항 ID는 `core.js`의 `TOPIC_EVIDENCE`에 있다. 예를 들어 밀가루와 글루텐은 6회차, 식품 색소와 갈변은 10회차에서 확인했다. [2008년 2월 3일 기출](https://www.cookpass.life/exams/2008-02-03) · [2016년 1월 24일 기출](https://www.cookpass.life/exams/2016-01-24)


회차 원문과 풀이 기록은 해당 기기의 앱 데이터에 저장된다. 앱을 삭제하거나 데이터를 초기화하면 지워진다. 일부 원문은 제공처에서 현행 법령에 맞게 수정한 판본이며 해당 문항에 표시가 붙는다.

## 자료

- [쿡패스 한식조리기능사 필기 47회차 목록](https://www.cookpass.life/exams)
- [실제 원문 형식을 확인한 2016년 1월 24일 회차](https://www.cookpass.life/exams/2016-01-24)
- [전자문제집 CBT 한식조리기능사 자료실](https://www.comcbt.com/xe/ja)
- [큐넷 한식조리기능사 종목 정보](https://www.q-net.or.kr/crf005.do?id=crf00503&jmCd=7910)
- [참고 앱의 Google Play 소개](https://play.google.com/store/apps/details?hl=ko&id=com.odapnote.cookodapnote)

## 소스 위치

| 경로 | 내용 |
| --- | --- |
| `app/src/main/java/kr/studynote/hansik/` | Android 실행 화면, WebView 설정, 원문 요청과 브라우저 링크 처리 |
| `app/src/main/assets/app.js` | 연도별 목록, 풀이 화면, 채점, 이어풀기, 오답노트, 기출 회차별 점수 이력 |
| `app/src/main/assets/reader.js` | 회차 파싱, 수동 가져오기, 기기 저장 및 학습 기록 복구 |
| `app/src/main/assets/catalog.js` | 기존에 수집한 47개 시행일과 원문 주소 규칙 |
| `app/src/main/assets/core.js` | 기존 두 버전의 160문항과 빈출 근거, 안정적인 문항 ID 및 보기 순서 |
| `study-cases.js`, `foundations.js`, `basics.js`, `staples.js`, `sides.js`, `vegetables.js` (assets) | 추가 380문항의 자체 보기·정답·해설 및 문제 번호별 개념 정리 |
| `app/src/main/assets/index.html`, `style.css` | 화면 구성과 모바일 레이아웃 |
| `tools/portable/` | Android SDK 없이 배포용 APK를 조립하고 서명하는 빌드 코드 |
| `tests/` | 서명·패키지 검사, 브라우저 기반 풀이 흐름 테스트 |
| `PROGRESS.md` | 중단 당시 상태, 완료한 수정·검증, 남은 실기기 확인 항목 |

## 다시 빌드하기

**Android Studio 또는 Gradle.** 압축을 푼 뒤 `settings.gradle`이 있는 폴더를 연다. JDK 17, Gradle 8.9, Android Gradle Plugin 8.7.3, Android SDK Platform 35를 사용한다. 터미널에서 설치된 Gradle로 다음 명령을 실행하면 Java 소스가 컴파일된다.

```sh
gradle :app:assembleDebug
```

디버그 APK는 `app/build/outputs/apk/debug/app-debug.apk`에 생성된다. Android Studio에서 네이티브 기능을 수정할 때는 이 빌드 경로를 사용한다.

**이 배포본과 같은 방식.** Python 3와 `cryptography` 패키지가 있는 환경에서는 아래 명령으로 APK를 만들 수 있다. `shell.py`는 Java에 대응하는 두 Android 클래스의 Dalvik 명령을 직접 정의한다. 화면·문제·스타일 파일은 원본 그대로 패키징한다. 네이티브 Java를 수정하고 이 경로를 유지하려면 `shell.py`에도 수정을 반영한다.

```sh
python3 -m pip install cryptography
python3 tools/portable/package.py --key-dir ../hansik-private-signing --out ../HansikNote-local.apk
python3 tests/check_apk.py ../HansikNote-local.apk
```

지정한 키 폴더가 비어 있으면 개인 서명키를 생성한다. 개인키는 소스 ZIP에서 제외했다. 같은 앱을 기기에 덮어써서 업데이트하려면 기존 설치본과 같은 서명키가 필요하다.

## 화면 회귀 테스트

Python 3.10 이상과 Playwright Chromium을 사용한다. APK를 지정하면 APK 안의 실제 화면 파일을 읽는다. 자동 테스트용 회차는 직접 만든 보기·정답으로 구성하며 외부 원문의 사본을 포함하지 않는다.

```sh
python3 -m pip install playwright cryptography
python3 -m playwright install chromium
python3 tests/test_study.py ../HansikNote-local.apk
```

이미 설치한 Chromium 실행 파일을 사용하려면 환경 변수 `CHROMIUM_PATH`에 경로를 지정한다. 이번 배포 시 실제 실행 결과와 갤럭시 실기기에서 추가로 확인할 항목은 `PROGRESS.md`에 기록했다.
