# Easy Data Analysis 작업 로그 (Worklog)

본 문서는 프로젝트 초기 프로토타입 구축부터 Google Cloud Run 이관, 엔진 고도화, UI·보고서 기능 추가까지의 주요 변경 이력과 의사결정 근거를 시간순으로 기록합니다.

---

## 현재 운영 아키텍처 요약 (2027-01-01 기준)

- **호스팅**: Google Cloud Run (Python FastAPI 컨테이너, `asia-northeast3` 서울 리전)
  - 구 GitHub Pages 정적 사이트 비활성화, Cloud Run Custom URL로 단일화
- **분석 엔진 구성**:
  1. **자동 핵심 발견 분석 (기본 모드)**: 열 유형 자동 분류 후 5개 통계 탐지기(적자·순위 역전 및 비율 격차, 기준선 급변, 시계열 이상·두 지표 최대 격차, 상위 편중도, 평균 이탈 항목)로 핵심 후보를 계산하고 경량 LLM 1회 호출로 상위 3~5건 선별 (`backend/insight_engine.py`, `backend/llm_planner.py`)
  2. **조건 질의·비교·가로형 표 분석**: 읽기 전용 Python(Pandas) AST 샌드박스 (`backend/query_engine.py`, 12초 타임아웃, 파일·네트워크·시스템 호출 차단)
  3. **경량 ML 분석**: `LightGBM`, `XGBoost`, `Random Forest`, `Ridge`, `ARIMA/ETS`, `Isolation Forest + LOF`, `K-Means` 교차검증 비교 (`backend/ml_engine.py`)
  4. **비정형 문서 구조화**: `HWPX`, `DOCX`, `PDF`, `HTML`, `TXT` → `KnowledgeDoc v1.0` 표준 `.md`/`.json` 변환 및 품질 게이트 점검 (`backend/doc_engine.py`)
- **LLM 연동 (Vertex AI ADC · 경량 단일 모델)**:
  - 전 단계 단일 모델 (`GEMINI_MODEL=gemini-3.5-flash-lite`): 작업 계획 분류, AI 요청 다듬기, 자동 핵심 발견 선별, Pandas 질의 코드 생성, 확정 수치 기반 요약, 문서 Q&A
  - 반복 호출 제어: 서버 LRU 캐시(200건), UI 연타·중복 차단 및 5턴 실행 유도

---

## 상세 작업 이력 (최신순)

### 2027-01-01

#### 1. 기본 자동 핵심 분석 도입 및 설정 화면 단순화
- **배경**: 질문을 구체적으로 작성하기 어려운 일반 실무자가 엑셀·CSV 파일을 올리고 요청을 비우거나 포괄적으로 입력("알아서 정리해줘" 등)해도, 6개 분석 유형을 직접 고르지 않고 실무 가치가 높은 핵심 발견을 자동으로 도출하도록 개선 요청.
- **변경 내역**:
  - `backend/insight_engine.py` 신설: 열 자동 분류 후 ① 적자·순위 역전 및 비율 격차, ② 기준선 급변 구간, ③ 시계열 이상 및 두 지표 최대 격차, ④ 상위 편중도, ⑤ 평균 이탈 항목 등 5개 규칙 기반 탐지기를 실행하고 단일·병합 표(`run_auto_discovery_analysis`) 및 분리 다중 표(`run_multi_auto_discovery_analysis`) 모두 지원.
  - `backend/schemas.py`, `backend/llm_planner.py`, `backend/main.py`: 포괄 요청 판별(`is_open_ended_prompt`)과 검증 수치 기반 핵심 발견 선별(`curate_auto_insights`, `gemini-3.5-flash-lite` 1회 호출) 추가 및 `/api/analyze`, `/api/analyze-json`, `/api/analyze-multi` 기본 분기 연결.
  - `app.js`, `styles.css`: 설정 화면 전면에 기본 자동 분석 안내와 선택형 `직접 요청하기`를 배치하고, 기존 6개 세부 분석·모델 선택은 접이식 `세부 분석 · 모델 직접 선택`으로 이동. 결과 화면과 A4 보고서에 번호형 핵심 발견(3~5건)과 클릭형 후속 질문 버튼을 추가.
- **검증**: 로컬 문법·스키마·민감 정보 검사 통과 및 Cloud Run 배포 후 `/api/health` 정상 기동 확인.

#### 2. 무클릭(0-Click) 자동 전처리 · 값 기반 자동 연결 · 단위 통일 · 무관한 다중 표 개별 분석
- **배경**: 열 이름이 다르거나(`시도명`↔`지역`), 배수 단위가 다르거나(`천원`↔`백만원`), 공통 기준이 없는 CSV·Excel 여러 개를 올릴 때 사용자가 열을 직접 고르지 않고도 자동 전처리·안전 분기되도록 개선 요청.
- **변경 내역**:
  - `backend/preprocess_engine.py` 신설 및 `POST /api/prepare-tables` 추가: 상단 제목줄·단위행·합계행 자동 정리, 명시된 동일 차원 배수 단위(`원/천원/백만원/억원`, `배럴/천배럴`, `톤/천톤`, `kWh/MWh` 등) 자동 환산, 셀 값 교집합·행정구역/연도 정규화(`서울특별시`→`서울`, `2025년`→`2025`) 기반 자동 열 연결 및 1:N 중복 키 선집계 구현.
  - 공통 값이 전혀 없는 무관한 표 2개 이상은 탈락·억지 결합 대신 `separate` 모드로 전체 보존하고, `POST /api/analyze-multi`(개별 요약 + 읽기 전용 `dfs` 다중 표 질의 샌드박스)로 파일별 분리 분석 구현 (`backend/query_engine.py`, `backend/llm_planner.py`, `backend/main.py`).
  - 프론트엔드 `acceptFiles`, 설정 화면 1줄 자동 정리 요약 배너, 다중 표 미리보기, AI 다듬기 스키마 연동 (`app.js`).
- **검증**: Cloud Run 라이브 환경에서 ① `시도명`↔`지역` 자동 연결 + `천원→백만원` 단위 통일 + 제목·합계행 제거, ② 무관한 표 2개 개별 분석(`공통 연결 기준이 없어 2개 파일을 각각 나누어 분석합니다`) 모두 정상 통과 확인.

#### 3. `gemini-helium` 혼합 배치 제거 및 `gemini-3.5-flash-lite` 단일 모델 전환 (`86b2fc3`)
- **배경**: `gemini-helium`의 비용 대비 체감 품질 차이가 크지 않아 과금 절감을 위해 상위 모델 분리를 해제 요청.
- **변경 내역**: Cloud Run 환경 변수에서 `GEMINI_SMART_MODEL`, `DAILY_SMART_REFINE_LIMIT`를 제거해 코드 재빌드 없이 전 단계를 `gemini-3.5-flash-lite` 단일 모델로 즉시 전환.
- **검증**: `/api/health`에서 `llm_model`, `llm_smart_model` 모두 `gemini-3.5-flash-lite`로 단일화된 상태 확인.

### 2026-12-31

#### 1. 다중 문서 통합 업로드 · 추가 질의 AI 다듬기 · 질의 코드 절단 오류 수정 · UI 문구 개선
- **배경**: 다중 문서 선택 시 1번째 파일만 로드되던 문제, 설정 화면 다중 파일 목록 미표시, 질의 코드 생성 시 출력 토큰 한도(2,600) 초과로 문법 오류(`expected 'else'`)가 발생하던 문제, 추가 질의 AI 다듬기 부재, 예시 질문·로딩 문구·버튼 안내 개선 요청.
- **변경 내역**:
  - `generate_query_code` 출력 토큰 한도를 2,600→6,000으로 상향하고 75줄 이내 간결 규칙 및 `MAX_TOKENS` 절단 감지 재시도 추가, 원시 파이썬 오류 문구의 화면 노출 제거 (`backend/llm_planner.py`, `backend/main.py`).
  - 다중 문서(HWPX·DOCX·PDF·TXT·MD·HTML 등 최대 10개) 통합 구조화 엔드포인트(`POST /api/document/refine-multi`, `refine_documents_bundle`) 신설 및 프론트엔드 다중 문서 묶음 업로드 지원 (`backend/doc_engine.py`, `backend/main.py`, `app.js`).
  - 설정·결과 상단 파일 바에 접기/펼치기 방식의 다중 파일 목록(`.file-list-fold`) 추가 (`app.js`, `styles.css`).
  - 결과 화면 `추가 질의` 카드에도 `AI 다듬기` 및 `?` 설명 툴팁 추가 (`app.js`, `styles.css`).
  - 예시 질문 생성 로직(`buildDynamicStarters`)을 실제 헤더 탐색·샘플 항목값·문서 제목/다중 문서 기반으로 개편하고, 업로드(`파일을 끌어다 놓으세요`)·설정(`무엇을 분석할까요?`, `직접 요청하기`)·로딩 화면 문구를 일반 실무자 기준으로 단순화 (`app.js`).
- **검증**: Cloud Run 라이브 환경에서 `POST /api/document/refine-multi`(2개 문서 통합 4개 섹션 + Q&A 3건) 및 UI 반영 정상 확인.

#### 2. UX 직관화 · AI 다듬기 자연어화(내부 기술명세 분리) · 보고서 질의 잘림 수정 (`4d6204a`)
- **배경**: 홈 화면 샘플 영역 정리, 모델 목록 버전 드롭다운 텍스트 잘림, 전문 용어 위주의 분석 항목 라벨, AI 다듬기·안내 배너의 코드형 문구 노출, 보고서 만들기 버튼 위치 및 보고서 질의문 90자 잘림 개선 요청.
- **변경 내역**:
  - 홈 화면 `샘플 데이터로 바로 실행` 영역 삭제 및 `시연 한계 · 전처리` 메뉴를 좌측 사이드바 하단 보조 링크로 이동 (`app.js`, `index.html`, `styles.css`).
  - `AI 모델 목록` 버전 선택 UI를 고정 폭 `<select>`에서 줄바꿈 지원 버튼 그룹(`.ver-pills`)으로 교체해 텍스트 잘림 해소 (`app.js`, `styles.css`).
  - 분석 항목 라벨·설명을 일반 실무자 기준으로 직관화(`전체 한눈에 보기`, `등급 · 유형 나누기`, `앞으로의 흐름 예측`, `이상한 값 찾기`, `값 예측 · 원인 찾기`, `비슷한 것끼리 묶기` 등)하고, 지시문 제목을 `직접 요청`으로 단순화 (`app.js`).
  - `/api/refine-prompt` 응답을 화면·보고서용 자연어(`refined_prompt`)와 백엔드 전용 기술 명세(`technical_spec`)로 분리하고, 안내 배너(`inference_note`) 및 요약 단계에서 열 번호·코드성 용어 노출을 차단 (`backend/schemas.py`, `backend/llm_planner.py`, `app.js`).
  - 결과 화면 `보고서 만들기` 버튼을 상단 헤더에서 차트·표 내보내기 영역(`.export-row`)으로 이동하고, `queryHistory` 90자 강제 절단(`.slice(0, 90)`)을 제거해 A4 보고서 질의 전문 출력 복구 (`app.js`).
- **검증**: Cloud Run 재배포 후 `/api/refine-prompt`의 자연어·기술명세 분리, `/api/analyze-json`의 안내 배너 미노출(`notice: None`) 및 정렬·추출 정확도, 정적 UI 반영 여부 확인 완료.

#### 3. 혼합 모델 환경 변수 분리 · 수동 AI 다듬기 · 추가 질의 · A4 보고서 (`53e5de6`)
- **배경**: 실사용자 테스트에서 입력 중 AI 다듬기 자동 실행이 산만하다는 피드백, 결과 화면 후속 질의 필요성, 보고서 전용 출력 요구, 모호한 질문 대응력 개선 필요성 확인.
- **변경 내역**:
  - `GEMINI_MODEL` / `GEMINI_SMART_MODEL` 환경 변수 분리, `thinking_level=LOW` 제어 및 자동 경량 폴백 구현 (`backend/llm_planner.py`, `backend/main.py`).
  - AI 다듬기 자동 디바운스 제거(버튼/`Enter` 전용), 서버 LRU 캐시(200건) 및 일일 한도 초과 시 조용한 경량 전환, 연타·중복 차단·5턴 실행 유도 추가 (`app.js`, `backend/llm_planner.py`).
  - 결과 화면 내 `추가 질의` 카드 추가(직전 질의·요약 맥락 유지 재계산 + 질의 이력 표시) (`app.js`, `styles.css`).
  - 전용 A4 `보고서 만들기` 구현: 웹 UI 배제한 공공기관 보고서 양식(PDF 인쇄, SVG→PNG 변환 내장 한글·워드 `.doc`, 단독 `.html`) (`app.js`).
- **검증**: Cloud Logging에서 `refine_prompt`·`query_codegen`의 `gemini-helium` 정상 실행(`OK: True`), 2차 동일 정제 요청 캐시 적중(0원), 5개년 추가 질의 정확도 확인.

#### 4. AI 지시문 정제 챗봇(하이라이트 애니메이션) · 다중 파일 업로드 · 질의 강제 분기 (`b1207bf`)
- **배경**: `"3년 단위 이상치 국가"` 요청이 ML `Isolation Forest(정상/주의/고위험)`로 오분류되어 국가명이 누락되는 문제, 파일 다중 선택 불가, 설정 화면 중복 미리보기 정리, 지시문 작성 부담 완화 요구.
- **변경 내역**:
  - 자연어 지시문 입력 시 ML 모델명을 명시하지 않으면 `Pandas 질의 엔진`으로 강제 분기하는 결정론적 가드(`_should_force_query`) 추가 (`backend/llm_planner.py`).
  - 3년/5년 단위 구간 집계 + 국가/지역별 편차·이상치 추출 코드 생성 규칙 강화 및 요약 단계 미실행 내용 환각 차단 (`backend/llm_planner.py`).
  - ML `anomaly` 단독 실행 시 분석 열을 12열→200열로 확대하고 행별 주요 변동 항목명(평균 대비 %) 표기 (`backend/ml_engine.py`).
  - `POST /api/refine-prompt` 신설 및 지시문 정제 챗봇 UI 구현: 원본→정제 표현 교체 쌍(`replacements`) 추출, 인라인 둥근 박스 강조 및 순차 전환 애니메이션 적용 (`backend/schemas.py`, `backend/llm_planner.py`, `backend/main.py`, `app.js`, `styles.css`).
  - 파일 다중 선택(`multiple`) 및 동일/유사 구조 세로 병합·공통 키 가로 병합(`acceptFiles`), 동일 파일 재선택 초기화 구현 (`app.js`).
  - 설정 화면 상단 `파일 변경` 제거(`미리보기`로 단일화) 및 하단 중복 `데이터 미리보기` 접기 영역 삭제 (`app.js`).

#### 5. 읽기 전용 Pandas 질의 엔진 이원화 · 유사어 추론 · 공공 표 자동 정제 (`79d2c77`)
- **배경**: `"연도별 전체 평균 대비 30% 이상 낮은 지역 찾기"` 같은 조건 조회를 ML 이상탐지로 오인하는 한계, 388열 가로형 표에서 앞 40열만 전달해 `추가 확인 필요`로 중단되는 문제, 공공데이터 CSV 상단 제목줄·하단 `합계` 행 왜곡 문제.
- **변경 내역**:
  - AST 정적 검증 기반 읽기 전용 Pandas 샌드박스 신설 (`backend/query_engine.py`), 오류 시 1회 자동 수정 재시도 및 종합 분석 대체 경로 구현 (`backend/main.py`).
  - Gemini에 전체 열 이름(최대 400열) 전달 + 지시문 키워드·범주/날짜 열 우선 선별 + 유사어 추론·퍼지 매칭(`_resolve_column`) + `clarify` 중단 대신 대체 분석 실행 및 추론 안내 배너 표시 (`backend/llm_planner.py`, `backend/schemas.py`, `backend/main.py`).
  - 공공데이터 CSV/Excel 상단 제목줄 헤더 승격, `(단위: ...)` 행 제거, 하단 `합계/총계/평균` 요약 행 자동 제외, 중복 열명 정리 (`backend/ml_engine.py`).
  - 7개 이상 항목 또는 긴 라벨 시 자동 가로 막대 차트 전환 및 음수 편차 0 기준선 렌더링 (`app.js`).
  - **인프라 정리**: Cloud Run 무료 단축 주소 연결, 중복 GitHub Pages 비활성화, 월 29,000원(약 20달러) 실제 지출 시 결제 관리자 메일 알림 설정.

#### 6. 업로드와 미리보기 열 제한 분리 (`5ba8177`)
- **배경**: 100열 초과 CSV 업로드 시 구 브라우저 파서가 `"최대 100열까지 미리보기 지원"` 오류를 내며 업로드 자체를 차단하던 설계 결함 수정.
- **변경 내역**: CSV 최대 1,000열·XLSX 최대 500열 수용, 열 개수 불일치 행 자동 보정, 브라우저 파싱 실패 시 서버 폴백, 화면 미리보기 DOM만 30~50열로 제한 (`app.js`, `engine.js`).

#### 7. 전체 폭 결과 화면 및 데이터 기반 설명형 군집 명명 (`89f9016`)
- **배경**: 결과 화면 2단 분할 시 공간 협소 문제 및 무의미한 `그룹 A/B/C` 표기 개선 요구.
- **변경 내역**: 상단 입력 파일 1줄 요약 바 + 100% 전체 폭 결과 레이아웃 개편 (`app.js`, `styles.css`), 전체 평균 대비 z-score 편차 기반 설명형 군집명(예: `판매량↑·평균가격↑`) 자동 생성 (`backend/ml_engine.py`).

#### 8. 파일 전체 열 다각도 종합 분석 (`0cd6cd8`)
- **배경**: 단일 열 중심 분석에서 파일 전체 맥락을 반영하는 종합 분석으로 전환 요청.
- **변경 내역**: `comprehensive` 다각도 분석(모델 비교·영향 요인, 그룹 편차, 다변량 이상치, 군집, 상관 프로파일) 기본값 적용, `+ 모델 더보기` 버튼을 AI 모델 설정 셀 내부로 이동, 목표 열 한글 라벨 단순화 (`backend/ml_engine.py`, `backend/llm_planner.py`, `app.js`, `styles.css`).

#### 9. GitHub Pages → Google Cloud Run 이관 및 Python ML·Vertex AI 구축 (`df7b59b`)
- **배경**: 정적 호스팅(GitHub Pages)의 Python ML·LLM 실행 불가 한계 및 Colab 외부망 접속 불안정으로 서버리스 컨테이너 이관 결정.
- **변경 내역**: FastAPI 백엔드(`backend/`), Dockerfile, 경량 ML 8종 교차검증 파이프라인, 2단계 Vertex AI Gemini 연동(`USE_VERTEX_AI=1`), Compact JSON 전송(`/api/analyze-json`) 및 자동 재시도, `시연 한계 · 전처리 가이드` 페이지 구축.

#### 10. 브라우저 분석 엔진 · FabriX UI 개편 · 보고서 PNG 저장 (`775e4f8`, `1237acb`)
- **변경 내역**: 삼성 SDS FabriX 스타일 UI 개편, 순수 JS 파서(`engine.js`: CSV/XLSX/HWPX/DOCX), 추천 모델·버전 선택 UI, 보고서용 차트 PNG 저장, 문서 정리 Before/After 가이드 반영.

---

### 2026-12-29 ~ 2026-12-30 (회의 직후 초기 개편)

- **결과 화면 단순화 및 원본 보기 (`1442983`, `724c241`, `9051c7a`)**: 불필요한 AI 중간 과정·과다 텍스트 제거, 원본 문서 전체 보기 모달 및 공공기관 공식 원문 링크 추가, 공공기관 실제 사례 8건 반영.
- **범정부 사례집 · AI 파일 표준 가이드 (`be5158d`, `ae0061f`)**: 좌측 `범정부 사례` 메뉴 신설, `AI 파일 표준 가이드` 및 초보자용 입력→결과 흐름 단순화.

---

### 2026-12-24 ~ 2026-12-28 (초기 정적 프로토타입)

- **정적 UI 프로토타입 (`d2fedca` ~ `dca0881`)**: GitHub Pages 초기화, CSV 업로드·열별 기초 통계·상관계수 계산, 업무 질문 기반 모델 선택 시연 흐름 구성.

---

## 추후 예정 및 보류 항목

1. **범정부 데이터 분석 베스트 50선 실데이터 반영**: 로그인·승인 확보 후 `범정부 사례` 상단 추이 막대 실제 집계로 교체
2. **접근 제어 / 비용 상한**: 현재 시연 단계에서 미적용 (공개 데이터 전용 운영 원칙 유지)
3. **3년 구간 마지막 연도 라벨 보정**: 필요 시 마지막 1년 구간 표기를 실제 최대 연도 기준으로 절삭 개선
