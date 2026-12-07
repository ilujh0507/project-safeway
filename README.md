# Safeway (세이프웨이)

A Korean-language mobile web app prototype that guides people out of a burning large public building and helps them recover afterwards. It is opened from a link in an emergency alert message (cell broadcast), so nothing needs to be installed.

Important: this is a university course prototype, not an official or certified safety service. Do not rely on it in a real emergency. Danger-zone radii are team-defined values, not official figures.

---

## English

### What it is

Safeway is built for people caught in a fire inside large public buildings such as department stores, supermarkets, cultural complexes and university buildings (apartments are out of scope). It has two parts:

- Evacuation: guide the user out of the building and then on foot to the nearest outdoor shelter
- Recovery: help with compensation, counseling and paperwork after evacuation

The problem comes from a survey of people with real fire experience (20 valid answers): 11 judged by watching other people's behavior, 10 had trouble deciding where to go, 9 could not tell whether the fire was real, 7 said guidance was missing or could not be heard, and only 2 said they got the information they needed in time.

Assumed operation model (a team decision): a public service, funded by national and local budgets and by compulsory insurance paid by large buildings, free for victims.

### Features

- Alert screen and link: the alert link carries the fire information, so the same screen opens on another phone without a server
- Branching by location: safe area (map only), control zone (route guidance right away), or near the building or unknown location ("Are you inside the building on fire?")
- Emergency evacuation mode: choose floor and position, then see a stair route on the floor plan with one short sentence (stairs instead of elevators)
- Outside detection: compares GPS accuracy with the building outline and asks "Did you get out of the building?"
- Walking guidance: route to the nearest outdoor shelter outside the control zone, danger area in orange, safe area in blue, Korean voice guidance, re-routing when off route
- Recovery support: simple authentication, choose concerns (belongings, body, mind, compensation and insurance, family, business loss), consultation method, document photos, e-signature, progress view, one recovery manager
- Normal mode: place search, shelters, fire stations, hospitals and pharmacies
- Settings: light, dark and system themes, reduced animation, 5 text sizes, voice on and off, offline cache, add to home screen

Demo-only parts: real-time fire data, the alert message sending, simple authentication and the recovery manager's handling are simulated. GPS, map, walking route, facilities, voice, document photos and signature work for real.

Not included: rescue requests, family location sharing, indoor positioning, multiple languages, sign-up.

### Tech

- Plain HTML, CSS and JavaScript. No build step, no bundler, no npm
- `index.html`, `app.css`, `app.js` (app logic), `plan.js` (floor plan generator), `sw.js` (offline cache), `manifest.webmanifest`
- Map: MapLibre GL (vendored in `vendor/`)
- No backend. Data is kept in the browser (localStorage)
- Free services without keys: OpenFreeMap (map), OSRM (walking route), Nominatim (reverse geocoding), Overpass (phone numbers), Pretendard (font)
- `places-seoul.json`: pre-extracted facilities for Seoul (hospitals, pharmacies, outdoor shelters, fire stations)

### Run locally

```
python3 -m http.server 8000
```

Open http://localhost:8000 in a browser. GPS and compass need HTTPS on a real phone, so the app is deployed with GitHub Pages.

### Data sources and licenses

The MIT license covers the code only. Data keeps the terms of its original source:

- Hospitals and pharmacies: Health Insurance Review and Assessment Service (HIRA), national hospital and pharmacy status (Sep 2026)
- Outdoor shelters: Seoul Metropolitan Government (earthquake outdoor shelter data)
- Fire stations: OpenStreetMap contributors (ODbL)
- Map, routing and geocoding: OpenFreeMap, OSRM, Nominatim and Overpass (OpenStreetMap data)

### Status

Prototype 1.0 was completed in Nov 2026 and is still being refined. Evaluated with heuristic evaluation (6 findings applied, with before and after captures). Not yet tested with external users.

### Contributing

Small project with one maintainer. Issues and suggestions are welcome.

### License

MIT License. See `LICENSE`. MapLibre GL and other bundled or linked resources keep their own licenses.

---

## 한국어

### 소개

세이프웨이는 다중이용 건물(백화점, 마트, 복합문화공간, 대학 건물)에서 화재가 났을 때 건물 밖 안전한 곳까지 대피를 안내하고, 대피 뒤 회복(보상, 상담, 서류)까지 돕는 한국어 모바일 웹앱 시제품임. 재난문자 링크로 열리기 때문에 설치가 필요 없음. 아파트 등 주거 건물은 대상이 아님.

주의: 수업 프로젝트의 시제품이며 공식 안전 서비스가 아님. 실제 재난 상황에서 이 앱에 의존하면 안 됨. 위험 구역 반경은 팀이 정한 값이고 공식 수치가 아님.

### 문제 근거

실제 화재 경험자 설문(유효 20명): 주변 사람 행동을 보고 판단함 11명, 어디로 갈지 어려움 10명, 실제 화재인지 판단 어려움 9명, 안내가 없거나 안 들림 7명, 필요한 정보를 제때 얻음 2명.

### 주요 기능

- 재난문자 수신 화면과 링크 열기(링크에 화재 정보가 들어 있어 서버 없이 같은 화면이 열림)
- 위치에 따른 분기: 안전 구역, 통제 구역 안, 건물 근처 또는 위치 모름
- 긴급 대피 모드: 층과 위치를 고르면 피난안내도에 계단 경로와 한 문장 안내(엘리베이터 대신 계단)
- 건물 밖 감지: GPS 오차를 반영해 외곽선 밖으로 나오면 확인 질문
- 도보 길 안내: 통제 구역 밖 가장 가까운 옥외대피장소까지, 한국어 음성, 경로 이탈 시 재탐색
- 회복 지원: 간편인증, 걱정 고르기, 상담 방법, 서류 촬영, 전자서명, 진행 상황, 회복 매니저 1명
- 평소 모드, 라이트와 다크 테마, 글자 크기 5단계, 오프라인 캐시, 홈 화면 추가

시연용(모의)인 부분: 실시간 화재 정보 연동, 재난문자 발송, 간편인증, 회복 지원 담당자 처리. GPS, 지도, 도보 경로, 시설, 음성, 서류 촬영, 서명은 실제로 동작함.

### 기술

- 빌드 도구 없는 HTML, CSS, JavaScript. 번들러와 npm 없음
- 지도는 MapLibre GL을 `vendor/`에 직접 포함
- 백엔드 없음. 저장은 브라우저 localStorage
- 무료 외부 서비스(키 없음): OpenFreeMap, OSRM, Nominatim, Overpass, Pretendard

### 실행

```
python3 -m http.server 8000
```

브라우저에서 http://localhost:8000 을 열면 됨. 실제 폰에서 GPS와 나침반을 쓰려면 HTTPS가 필요해서 GitHub Pages로 배포함.

### 데이터 출처와 라이선스

MIT 라이선스는 코드에만 적용됨. 데이터는 원래 출처의 조건을 따름.

- 병원과 약국: 건강보험심사평가원 전국 병의원 및 약국 현황(2026.9.)
- 옥외대피장소: 서울특별시 지진옥외대피소 자료
- 소방서: OpenStreetMap 기여자(ODbL)
- 지도, 경로, 주소 변환: OpenFreeMap, OSRM, Nominatim, Overpass

### 현재 상태

1.0 시제품은 2026년 11월에 완성했고 계속 다듬는 중임. 휴리스틱 평가로 지적 사항 일부를 반영함(수정 전후 캡처 있음). 외부 사용자 테스트는 아직 하지 않음.

### 기여

1인이 관리하는 작은 프로젝트임. 이슈와 제안은 환영함.

### 라이선스

MIT License. `LICENSE` 파일 참고. MapLibre GL 등 포함된 자료는 각자의 라이선스를 따름.
