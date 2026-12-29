'use strict';
const content = document.querySelector('#content');
const pages = {
  home:'데이터 선택',
  data:'데이터 확인',
  workflow:'모델 선택',
  results:'분석 결과',
  stats:'CSV 기초 통계',
  cases:'범정부·공공 사례집',
  guide:'AI 파일 표준 가이드',
  models:'AI 모델 둘러보기'
};

const modelList = [
  {
    id:'xgb',name:'XGBoost',type:'머신러닝',task:'예측·분류',input:'정형데이터',
    desc:'트리 기반 그라디언트 부스팅을 이용한 수치 예측 및 상태 분류 모델',
    why:'변수 간 비선형 관계가 복잡한 정형 데이터에서 정확도와 처리 속도의 균형이 뛰어납니다.',
    mode:'지도학습',support:'경량 우선 검토 (현업 최적화 버전 반영 예정)',
    learning:'잔차(오차)를 순차적으로 보완하는 결정트리 앙상블 학습 (hist 경량 분할)',
    usagePoint:'설비 전력·수요 예측, 고장 위험도 분류, 우선 점검 대상 스코어링',
    versionNote:'경량 실행 기준(tree_method=hist) · 현업 검증 최적화 버전 반영 예정',
    matchReason:'수치형·범주형 열이 함께 있는 정형 표 데이터에서 변수 중요도와 비선형 패턴을 안정적으로 설명합니다.'
  },
  {
    id:'rf',name:'Random Forest',type:'머신러닝',task:'예측·분류',input:'정형데이터',
    desc:'다수의 결정 트리를 병렬 결합하여 수치 예측 또는 분류를 수행하는 모델',
    why:'과적합에 강하고 하이퍼파라미터 민감도가 낮아 정형 데이터의 기준 모델로 적합합니다.',
    mode:'지도학습',support:'경량 우선 검토',
    learning:'부트스트랩 표본과 무작위 특성 선택으로 다수 트리를 병렬 학습 후 다수결·평균 집계',
    usagePoint:'정비 우선순위 분류, 다변수 기준 예측, 변수 영향도 비교',
    versionNote:'병렬 경량 구성(트리 100~200개 기준) · 시각화 연계 안정성 우수',
    matchReason:'복합 운전 조건과 정비 이력을 조합해 안정적인 기준선(Baseline) 결과를 도출하기에 적합합니다.'
  },
  {
    id:'linear',name:'Linear Regression',type:'머신러닝',task:'예측',input:'정형데이터',
    desc:'입력 변수와 목표 수치 간의 선형 관계를 추정하는 해석 중심 모델',
    why:'회귀 계수로 각 변수의 증감 효과를 보고서에 직관적으로 설명할 수 있습니다.',
    mode:'지도학습',support:'경량 우선 검토',
    learning:'최소제곱법(OLS) 또는 규제화(Ridge/Lasso)로 입력 변수별 가중치 추정',
    usagePoint:'요인별 기여도 설명, 정책·운전 조건 변화 시 단순 민감도 분석',
    versionNote:'초경량 통계·회귀 기준 · 보고서 설명력 최우선 시 권장',
    matchReason:'가동시간·온도 등 주요 수치 변수와 결과값의 직관적 비례 관계를 설명하는 데 가장 가깝습니다.'
  },
  {
    id:'isolation',name:'Isolation Forest',type:'머신러닝',task:'이상탐지',input:'정형·센서 데이터',
    desc:'일반적인 데이터 패턴과 크게 다른 이상 관측치를 빠르게 격리하는 모델',
    why:'고장·이상 라벨이 없는 운전 이력에서도 평소와 다른 시간대나 설비를 탐지할 수 있습니다.',
    mode:'비지도학습',support:'경량 우선 검토',
    learning:'무작위 분할 트리에서 소수 이상치가 적은 분할 횟수로 고립되는 성질을 이용해 이상 점수 산출',
    usagePoint:'설비 센서 이상징후 조기 감지, 비정상 운전 구간 우선 점검',
    versionNote:'비지도 경량 기준 · 라벨 없는 현장 계측 CSV에 즉시 적용 가능',
    matchReason:'정상/고장 정답 라벨이 별도로 없는 연속 운전·센서 기록에서 특이 패턴을 찾는 데 최적화되어 있습니다.'
  },
  {
    id:'kmeans',name:'K-Means',type:'머신러닝',task:'군집화',input:'정형데이터',
    desc:'유사한 수치 특성을 가진 데이터를 K개 그룹으로 묶는 군집화 모델',
    why:'정답 라벨 없이 설비·기관·업무 유형을 몇 개의 대표 그룹으로 나눌 수 있습니다.',
    mode:'비지도학습',support:'경량 우선 검토',
    learning:'군집 중심점(Centroid)과 데이터 간 거리를 반복 최소화하여 유사 그룹 형성',
    usagePoint:'설비 운전 패턴 유형화, 부서·현장별 특성 군집 도출',
    versionNote:'경량 표준 스케일링 + 엘보우(Elbow) K 선정 기준',
    matchReason:'여러 수치 지표를 기준으로 비슷한 특성의 설비·업무 대상을 묶어 관리 기준을 세울 때 적합합니다.'
  },
  {
    id:'arima',name:'ARIMA',type:'통계 모델',task:'시계열',input:'시계열 데이터',
    desc:'과거 수치의 자기상관과 추세·차분을 기반으로 미래 값을 예측하는 통계 모델',
    why:'월별·일별 등 일정 간격의 단일 지표 이력에 대해 설명 가능한 기준 예측을 제공합니다.',
    mode:'시계열 통계 학습',support:'경량 우선 검토',
    learning:'자기회귀(AR), 차분(I), 이동평균(MA) 차수를 추정해 시계열 추세와 계절성 반영',
    usagePoint:'월별 입출하량·재고 추세 예측, 예산·수요 기초 전망',
    versionNote:'단일 지표 초경량 통계 기준 · 짧은 월별 이력(24~60개월)에 안정적',
    matchReason:'날짜·월 컬럼이 일정 간격으로 정렬된 정형 시계열 데이터에 가장 직접적으로 적용할 수 있습니다.'
  },
  {
    id:'chronos',name:'Chronos',type:'딥러닝',task:'시계열',input:'시계열 데이터',
    desc:'대규모 시계열로 사전 학습된 제로샷(Zero-shot) 시계열 예측 모델 계열',
    why:'별도 장기 학습 없이도 새로운 시계열 지표의 변화 방향과 예측 구간을 빠르게 확인할 수 있습니다.',
    mode:'사전학습 추론',support:'시연 후보',hub:'time-series-forecasting',
    learning:'시계열 값을 토큰화해 사전 학습한 언어모델 기반 아키텍처로 미래 분포를 예측',
    usagePoint:'신규 지표 단기 전망, 예측 상·하한 신뢰구간 기반 리스크 검토',
    versionNote:'Chronos-Tiny/Mini 경량 추론 후보 · 사내 GPU/CPU 자원 기준 검토',
    matchReason:'이력이 길지 않거나 다수의 품목·지표를 빠르게 예측해야 하는 시계열 데이터에 적합합니다.'
  },
  {
    id:'lstm',name:'LSTM',type:'딥러닝',task:'시계열',input:'시계열 데이터',
    desc:'장기 시간 의존성과 반복 주기를 학습하는 순환 신경망(RNN) 모델',
    why:'복합 센서나 장기 누적 이력에서 비선형 시계열 흐름을 포착할 때 후보가 됩니다.',
    mode:'딥러닝 학습',support:'시연 후보',
    learning:'게이트(입력·망각·출력) 구조로 장기 기억과 단기 변화를 함께 학습',
    usagePoint:'다변량 센서 시계열 예측, 반복 주기 기반 부하 전망',
    versionNote:'데이터 규모가 충분할 때 적용 권장 (소규모 데이터는 ARIMA/XGBoost 우선)',
    matchReason:'시간 순서가 중요한 연속 센서·운영 이력에서 장기 반복 패턴을 학습하는 데 활용됩니다.'
  },
  {
    id:'vit',name:'Vision Transformer',type:'딥러닝',task:'이미지',input:'이미지',
    desc:'이미지를 패치 단위로 분할해 전체 맥락과 상태를 분류하는 비전 모델 계열',
    why:'현장 점검 사진 전체가 정상인지 확인이 필요한 상태인지 빠르게 구분할 수 있습니다.',
    mode:'사전학습 추론·미세조정',support:'시연 후보',hub:'image-classification',
    learning:'이미지 패치 시퀀스에 셀프 어텐션을 적용해 시각적 특징과 상태 클래스를 학습',
    usagePoint:'현장 점검 사진 정상/이상 1차 분류, 문서 스캔 유형 자동 분류',
    versionNote:'경량 ViT-Small/Base 추론 후보 · 소량 라벨 미세조정 가능',
    matchReason:'현장 설비·시설의 전체 외관 상태를 정상/확인 필요 등으로 구분하는 이미지 업무에 가깝습니다.'
  },
  {
    id:'yolo',name:'YOLO',type:'딥러닝',task:'이미지',input:'이미지',
    desc:'이미지 속 특정 객체의 위치와 개수를 실시간으로 검출하는 객체 탐지 모델 계열',
    why:'사진 내 결함 부위, 안전 장비 착용 여부, 설비 부품 위치를 바운딩 박스로 표시할 수 있습니다.',
    mode:'사전학습 추론·미세조정',support:'시연 후보',hub:'object-detection',
    learning:'단일 패스 합성곱 신경망으로 객체 위치 좌표와 클래스 확률을 동시 예측',
    usagePoint:'안전모·결함 부위 자동 검출, 현장 사진 내 객체 수량 집계',
    versionNote:'YOLOv8n/v11n 나노 경량 모델 기준 · CPU 환경에서도 빠른 추론 가능',
    matchReason:'이미지 안에서 특정 결함·장비의 위치와 개수를 정확히 짚어내야 하는 점검 업무에 적합합니다.'
  },
  {
    id:'bert',name:'BERT (KoBERT / 임베딩)',type:'딥러닝',task:'텍스트',input:'문서·텍스트 (MD·JSON·HWPX)',
    desc:'문맥 의미를 이해해 문서 주제 분류 및 RAG 검색용 벡터 임베딩을 수행하는 모델 계열',
    why:'민원·보고서·규정 문서를 업무 유형별로 자동 분류하거나 Mini-RAG 검색 인덱스에 활용할 수 있습니다.',
    mode:'사전학습 추론·RAG 임베딩',support:'시연 후보',hub:'text-classification',
    learning:'양방향 트랜스포머 인코더로 문장 내 단어 문맥을 학습하고 분류기·벡터 검색에 적용',
    usagePoint:'민원·업무 문서 자동 분류, 사내 규정·사례집 의미 기반 검색(Mini-RAG)',
    versionNote:'한국어 특화 경량 인코더(KoBERT/BGE-M3-ko 후보) · 표준 MD/JSON 입력 시 정확도 향상',
    matchReason:'비정형 문서·보고서·민원 텍스트의 주제를 분류하거나 RAG 검색 청크로 구조화하는 데 최적화되어 있습니다.'
  },
  {
    id:'bart',name:'BART (KoBART / LLM 요약)',type:'딥러닝',task:'텍스트',input:'문서·텍스트 (MD·JSON·HWPX)',
    desc:'긴 업무 문서와 회의록에서 핵심 결정 사항과 조치 항목을 요약하는 생성 모델 계열',
    why:'NotebookLM·Mini-RAG 형태로 다수의 보고서를 읽고 핵심 표·요약문을 만드는 데 활용됩니다.',
    mode:'사전학습 추론·RAG 생성',support:'시연 후보',hub:'summarization',
    learning:'인코더-디코더 구조로 문맥을 압축 이해한 뒤 핵심 문장과 구조화 요약을 생성',
    usagePoint:'장문 보고서·시행계획 요약, 회의록 액션아이템 추출, 근거 기반 질의응답',
    versionNote:'한국어 요약 특화 경량 모델(KoBART) 또는 사내 LLM 연계 · MD/JSON 청킹 표준 필수',
    matchReason:'비정형 업무 문서·회의록·공공데이터 시행계획에서 핵심 요지와 후속 조치를 빠르게 추출하는 데 가깝습니다.'
  },
  {
    id:'whisper',name:'Whisper',type:'딥러닝',task:'음성',input:'음성',
    desc:'회의·현장 인터뷰 음성 데이터를 타임스탬프 포함 텍스트로 변환하는 모델 계열',
    why:'회의 녹취를 텍스트(MD/JSON)로 표준화해 이후 요약·RAG 파이프라인에 바로 연결할 수 있습니다.',
    mode:'사전학습 추론',support:'시연 후보',hub:'automatic-speech-recognition',
    learning:'다국어 음성-텍스트 쌍으로 사전 학습된 인코더-디코더 기반 음성 인식',
    usagePoint:'현업 인터뷰·회의 녹취 자동 텍스트화, 후속 요약용 MD 원문 생성',
    versionNote:'Whisper-small/medium 경량 기준 · 출력 텍스트를 표준 MD로 저장해 RAG 연계',
    matchReason:'음성 녹음 파일을 시간대별 회의록으로 변환해 후속 문서 분석과 연결하는 업무에 적합합니다.'
  }
];

const sampleDefs = [
  {
    id:'operation',name:'설비 운전 데이터',file:'sample_operation.csv',unit:'CSV',
    detail:'온도 · 압력 · 유량 · 전력사용량 (우리 팀 가상 샘플)',
    cols:['일자','온도(°C)','압력(bar)','유량(m³/h)','전력(kWh)'],
    rows:Array.from({length:48},(_,i)=>['2026-01-'+String(i%28+1).padStart(2,'0')+' '+String(Math.floor(i/28)*12).padStart(2,'0')+':00',(54+(i*7%19)*.6).toFixed(1),(3.2+(i*5%13)*.11).toFixed(2),(110+(i*11%31)).toFixed(1),(75+(i*13%37)*.4).toFixed(1)]),
    tasks:['predict','anomaly','cluster']
  },
  {
    id:'volume',name:'월별 입출하 이력',file:'sample_monthly_volume.csv',unit:'CSV',
    detail:'월별 입고량 · 출고량 · 재고량 (우리 팀 가상 샘플)',
    cols:['월','입고량','출고량','기말재고량'],
    rows:Array.from({length:36},(_,i)=>[String(2023+Math.floor(i/12))+'-'+String(i%12+1).padStart(2,'0'),String(9500+i*78+(i*97%1500)),String(9000+i*62+(i*67%1100)),String(38000+i*180+(i*91%750))]),
    tasks:['forecast','predict','anomaly']
  },
  {
    id:'maintenance',name:'설비 정비 이력',file:'sample_maintenance.csv',unit:'CSV',
    detail:'정비 유형 · 가동시간 · 고장 여부 (우리 팀 가상 샘플)',
    cols:['설비 구분','가동시간(h)','정비횟수','고장 여부'],
    rows:Array.from({length:40},(_,i)=>[['펌프','모터','밸브'][i%3],String(1200+i*37),String(i*3%7),i%7===0?'고장':'정상']),
    tasks:['classify','cluster','anomaly']
  }
];

/* 범정부 · 공공기관 · 우리 팀 대표 사례집 (v1.1 레퍼런스) */
const publicCases = [
  {
    id:'team-maint',
    category:'우리 팀',
    badgeClass:'team',
    org:'우리 팀 · 설비 운영 사례',
    title:'설비 정비 이력 기반 점검 우선순위 및 고장 위험 분류',
    desc:'가동시간·정비횟수·고장 이력을 종합해 우선 점검이 필요한 설비를 선별하고 보고서용 우선순위 대시보드를 생성합니다.',
    rawData:'설비 정비 이력 CSV (40건 · 가동시간/정비횟수/고장여부)',
    modelId:'xgb',
    task:'classify',
    learning:'지도학습 (트리 부스팅 분류 · 경량 기준)',
    insight:'고장 이력 + 장시간 가동·저정비 조합을 우선 점검군으로 분리해 현장 점검 리소스를 집중할 수 있습니다.',
    sampleId:'maintenance'
  },
  {
    id:'team-forecast',
    category:'우리 팀',
    badgeClass:'team',
    org:'우리 팀 · 수급/재고 사례',
    title:'월별 입출하 이력 기반 단기 수요·재고 추세 예측',
    desc:'36개월 입출하 및 기말재고 시계열 데이터를 바탕으로 향후 3개월 출하 추세와 입고 검토 시점을 시각화합니다.',
    rawData:'월별 입출하 이력 CSV (36개월 · 입고/출고/재고)',
    modelId:'chronos',
    task:'forecast',
    learning:'시계열 사전학습 추론 / ARIMA 비교',
    insight:'피크 예상 월(2개월 후)과 직후 하락 구간(1,600배럴 차이)을 보고서 추세선으로 제시해 재고 여유를 선제 검토합니다.',
    sampleId:'volume'
  },
  {
    id:'gov-civil',
    category:'범정부',
    badgeClass:'gov',
    org:'범정부 데이터 분석 · 행정/민원',
    title:'민원·업무 보고서 비정형 텍스트 자동 분류 및 핵심 요약 (Mini-RAG)',
    desc:'다수의 HWPX·PDF 업무 문서와 민원 기록을 표준 Markdown/JSON으로 정제한 뒤 주제별 분류·요약 대시보드로 정리합니다.',
    rawData:'민원·현안 문서 JSON/MD (33건 · 운영/정비/안전 분야)',
    modelId:'bert',
    task:'text',
    learning:'사전학습 언어모델 분류 + RAG 청킹·요약',
    insight:'원본 문서를 표준 MD/JSON으로 먼저 구조화하면 문서 분류 정확도와 요약 근거 추적성이 크게 높아집니다.',
    customDataset:{
      id:'gov-civil-data',name:'범정부 민원·보고서 표준 샘플',file:'gov_civil_docs_standard.json',ext:'json',sample:true,
      cols:['문서ID','분야','원본형식','표준변환','청크수','핵심키워드'],
      rows:[
        ['DOC-001','운영','HWPX','MD+JSON','6','정기점검, 설비일정, 보고기한'],
        ['DOC-002','안전','PDF','MD+JSON','9','안전수칙, 현장점검, 위험요인'],
        ['DOC-003','정비','DOCX','MD+JSON','5','펌프교체, 부품재고, 정비주기'],
        ['DOC-004','운영','HWPX','MD+JSON','7','월간실적, 출하계획, 협업부서'],
        ['DOC-005','정비','PPTX','MD+JSON','4','고장이력, 조치결과, 예방정비']
      ],
      tasks:['text']
    }
  },
  {
    id:'gov-safety',
    category:'범정부',
    badgeClass:'gov',
    org:'범정부 데이터 분석 · 안전/재난',
    title:'시설·센서 운전 이상징후 조기 탐지 및 시간대별 위험 집계',
    desc:'시간대별 온도·압력·유량·전력 계측 자료에서 평상시 패턴을 벗어난 구간을 탐지해 점검 우선 시간대를 도출합니다.',
    rawData:'설비·시설 계측 CSV (48건 · 온도/압력/유량/전력)',
    modelId:'isolation',
    task:'anomaly',
    learning:'비지도학습 (Isolation Forest 이상 점수)',
    insight:'이상 탐지 건수가 특정 시간대(12시 구간 61.5%)에 집중되는 패턴을 차트로 확인해 부하 변경 이력과 즉시 대조합니다.',
    sampleId:'operation'
  },
  {
    id:'pub-energy',
    category:'공공기관',
    badgeClass:'public',
    org:'공공기관 활용 사례 · 에너지/설비',
    title:'설비별 전력 사용량 예측 및 피크 부하 요인 분석',
    desc:'가동시간·유량·온도 변수를 결합해 호기별 예상 전력 사용량을 산출하고 에너지 절감 포인트를 보고서 표로 정리합니다.',
    rawData:'설비 운전 계측 CSV (48건 · 호기별 운전/전력 지표)',
    modelId:'xgb',
    task:'predict',
    learning:'지도학습 (XGBoost 회귀 예측 · 변수 중요도)',
    insight:'1호기 예상 사용량(82kWh)이 2호기 대비 28% 높게 나타나 가동시간과 부하 편차 점검 근거를 제공합니다.',
    sampleId:'operation'
  },
  {
    id:'pub-vision',
    category:'공공기관',
    badgeClass:'public',
    org:'공공기관 활용 사례 · 현장 점검',
    title:'현장 설비 점검 사진 자동 판별 및 확인 필요 대상 선별',
    desc:'현장에서 수집된 다수의 설비 점검 이미지를 정상·확인 필요·판단 보류로 자동 분류해 담당자 검토 범위를 줄입니다.',
    rawData:'현장 설비 점검 이미지 세트 (25장 · JPG/PNG)',
    modelId:'yolo',
    task:'image',
    learning:'사전학습 비전 객체 탐지 / 분류 미세조정',
    insight:'전체 25장 중 확인 필요 5장·보류 2장(28%)만 우선 검토 대상으로 압축해 현장 확인 시간을 단축합니다.',
    customDataset:{
      id:'pub-vision-data',name:'공공기관 현장 점검 이미지 샘플',file:'public_inspection_images.json',ext:'png',sample:true,
      cols:['이미지ID','설비구분','촬영위치','예비판별','신뢰도'],
      rows:[
        ['IMG-01','펌프 외관','1구역','정상','97.2%'],
        ['IMG-02','배관 연결부','1구역','확인 필요','88.4%'],
        ['IMG-03','밸브 게이지','2구역','정상','95.8%'],
        ['IMG-04','모터 커버','2구역','판단 보류','64.1%'],
        ['IMG-05','배관 보온재','3구역','확인 필요','91.0%']
      ],
      tasks:['image']
    }
  }
];

const govOverviewModels = [
  {label:'XGBoost·트리 부스팅',value:34,color:'#087e78'},
  {label:'LLM·RAG·문서요약',value:26,color:'#2a648b'},
  {label:'시계열(ARIMA·Chronos)',value:16,color:'#3e8e86'},
  {label:'Random Forest·회귀',value:11,color:'#5c88a5'},
  {label:'이상탐지(Isolation F.)',value:8,color:'#c48b2c'},
  {label:'비전(YOLO·ViT)',value:5,color:'#7c909c'}
];

const govOverviewMethods = [
  {label:'지도학습 (예측·분류)',value:45,color:'#087e78'},
  {label:'비정형 NLP·RAG',value:26,color:'#2a648b'},
  {label:'시계열 추세 예측',value:16,color:'#4ca69a'},
  {label:'비지도 이상·군집',value:13,color:'#c48b2c'}
];

const formatCatalog = [
  {ext:'MD / TXT',group:'비정형 문서 표준',readiness:'최상',badge:'high',issue:'구조가 단순하고 텍스트 추출 오류 거의 없음',action:'Mini-RAG · NotebookLM 적재 기본 표준 (제목 계층 # / ## 유지)'},
  {ext:'JSON / JSONL',group:'구조화 문서·메타데이터',readiness:'최상',badge:'high',issue:'키-값 스키마가 명확해 메타데이터 필터링에 최적',action:'문서ID·부서·작성일·본문 청크를 함께 저장하는 데이터 레이크 표준'},
  {ext:'CSV',group:'정형 수치 데이터',readiness:'최상',badge:'high',issue:'우리 팀 정형 데이터는 결측치·이상치가 적어 바로 활용 가능',action:'UTF-8 인코딩, 1행 단일 헤더 유지(병합 셀·단위 중복 행 제거)'},
  {ext:'HTML',group:'웹 문서·통계표',readiness:'양호',badge:'mid',issue:'불필요한 메뉴·스타일 태그가 섞이면 토큰 낭비 발생',action:'HTML 표(table)는 CSV로 추출, 본문은 태그 제거 후 Markdown 변환'},
  {ext:'HWPX / HWP',group:'한글 보고서',readiness:'변환 필요',badge:'low',issue:'자유도가 매우 높음(다단, 병합 표, 글상자, 이미지 내 텍스트)',action:'표/본문 분리 파싱 후 우리 팀 표준 MD 또는 JSON으로 변환 권장'},
  {ext:'DOCX / PPTX / PDF',group:'오피스·스캔 문서',readiness:'변환 필요',badge:'low',issue:'슬라이드 레이아웃·머리글·스캔 이미지로 인한 문맥 단절',action:'텍스트·표 추출 + 이미지 캡션 보완 후 표준 MD/JSON 변환 권장'}
];

const standardTemplates = {
  md:`---
doc_id: KNOC-2026-OPS-001
title: 2026년 1분기 설비 점검 및 이상징후 요약 보고
department: 데이터·AI 추진팀
source_format: HWPX -> Markdown (팀 표준 v1.1)
created_at: 2026-03-15
security_level: 사내 공개 (개인정보·민감정보 제거 완료)
tags: [설비정비, 이상탐지, 공공데이터, 요약]
---

# 1. 추진 배경 및 목적
- 목적: 정기 점검 이력과 운전 계측 데이터를 연계해 우선 점검 대상을 선별
- 대상 기간: 2026-01-01 ~ 2026-03-31

# 2. 핵심 분석 결과 요약
| 구분 | 건수 | 비중(%) | 조치 기준 |
| --- | ---: | ---: | --- |
| 우선 점검 | 11건 | 27.5% | 즉시 현장 확인 및 정비 일정 배정 |
| 관찰 필요 | 16건 | 40.0% | 차기 정기점검 시 부하 이력 대조 |
| 정기 점검 | 13건 | 32.5% | 기존 주기 유지 |

# 3. 주요 인사이트 및 후속 조치
1. 가동시간 2,000시간 이상이면서 정비횟수 2회 이하인 설비에서 이상 빈도가 높음.
2. 12시 전후 부하 변동 구간의 운전 일지를 우선 대조할 것.
`,
  json:`{
  "schema_version": "easy-data-standard-v1.1",
  "doc_id": "KNOC-2026-OPS-001",
  "title": "2026년 1분기 설비 점검 및 이상징후 요약 보고",
  "metadata": {
    "department": "데이터·AI 추진팀",
    "source_format": "hwpx",
    "converted_to": "json",
    "created_at": "2026-03-15",
    "public_data_eligible": true
  },
  "chunks": [
    {
      "chunk_id": "KNOC-2026-OPS-001-C01",
      "section": "1. 추진 배경 및 목적",
      "content": "정기 점검 이력과 운전 계측 데이터를 연계해 우선 점검 대상을 선별한다.",
      "keywords": ["설비정비", "우선점검", "계측데이터"]
    },
    {
      "chunk_id": "KNOC-2026-OPS-001-C02",
      "section": "2. 핵심 분석 결과",
      "content": "전체 40건 중 우선 점검 11건(27.5%), 관찰 필요 16건(40.0%), 정기 점검 13건(32.5%)으로 분류되었다.",
      "metrics": {
        "total": 40,
        "urgent": 11,
        "watch": 16,
        "routine": 13
      }
    }
  ]
}`,
  checklist:`[우리 팀 비정형 문서 파싱·청킹 표준 체크리스트 v1.1]

1. 정형 vs 비정형 구분 원칙
   - 정형 데이터(DB/CSV): 우리 팀 데이터는 결측치·이상치가 적으므로 UTF-8 CSV + 단일 헤더 유지.
   - 비정형 문서(HWPX/DOCX/PPTX/PDF): 그대로 넣지 말고 표준 MD 또는 JSON으로 변환 후 적재.

2. HWPX / DOCX / PPTX 사전 정제 항목
   - [필수] 문서 상단 YAML 메타데이터(문서ID, 부서, 작성일, 출처) 부여
   - [필수] 병합 셀 해제 및 1행 1헤더 표 구조(Markdown 표 또는 별도 CSV)로 분리
   - [필수] 머리글·꼬리글·쪽번호·반복 로고 텍스트 제거
   - [권장] 이미지·차트 내부 핵심 수치는 텍스트 캡션으로 보완

3. Mini-RAG / NotebookLM 청킹(Chunking) 권장 기준
   - 청크 크기: 한국어 기준 500 ~ 800자 단위 (문단·소제목 경계 우선 분할)
   - 오버랩(중복): 앞뒤 10 ~ 15% (약 60 ~ 100자) 유지해 문맥 단절 방지
   - 표 데이터: 행 단위로 쪼개지지 않도록 표 전체 또는 헤더 포함 분할 유지`
};

const taskDefs = {
  predict:{name:'수치 예측',desc:'입력 변수를 이용해 목표 수치를 예측합니다.',models:['xgb','rf','linear']},
  anomaly:{name:'이상징후 탐지',desc:'평상시 패턴과 다른 값이나 조건을 찾아봅니다.',models:['isolation','kmeans']},
  cluster:{name:'데이터 유형 분류',desc:'유사한 데이터끼리 그룹으로 묶습니다.',models:['kmeans']},
  forecast:{name:'미래 추세 예측',desc:'시간 흐름에 따른 값을 예측하는 방법입니다.',models:['chronos','arima','lstm']},
  classify:{name:'고장·상태 분류',desc:'상태 라벨이 있는 자료에서 분류 모델을 검토합니다.',models:['xgb','rf']},
  image:{name:'이미지 분석',desc:'이미지 분류 또는 객체 탐지를 검토합니다.',models:['yolo','vit']},
  text:{name:'문서 이해 및 요약',desc:'문서 분류 및 텍스트 요약(Mini-RAG) 후보를 탐색합니다.',models:['bert','bart']},
  audio:{name:'음성 인식',desc:'음성 기록을 텍스트로 변환하는 후보입니다.',models:['whisper']}
};

let state = {
  dataset:null,
  caseRef:null,
  task:null,
  model:null,
  modelDetail:'xgb',
  filter:'예측',
  caseFilter:'전체',
  guideTab:'md',
  suggestedOnly:false,
  preferredTask:null,
  query:'',
  node:0,
  result:false,
  settings:{missing:'결측치 확인',target:'자동 추천',validation:'학습·검증 구분'}
};

const esc = x => String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const model = id => modelList.find(m=>m.id===id) || null;
const arrow = '<span class="button-arrow" aria-hidden="true">→</span>';
const button = (label,action,variant='primary',attrs='')=>'<button type="button" class="'+variant+'-button" data-action="'+action+'" '+attrs+'>'+label+'</button>';
const header = (title,desc,extra='')=>'<div class="page-heading"><div><h1>'+title+'</h1><p class="description">'+desc+'</p></div>'+extra+'</div>';

const supportedExts = [
  'csv','xlsx','xls','json','jsonl',
  'md','markdown','txt','html','htm','xml',
  'hwpx','hwp','docx','doc','pptx','ppt','pdf',
  'png','jpg','jpeg','webp','wav','mp3','m4a'
];

function formatBytes(bytes){
  if(!Number.isFinite(bytes)||bytes<0)return '크기 확인 전';
  if(bytes<1024)return bytes+' B';
  if(bytes<1024*1024)return (bytes/1024).toFixed(1)+' KB';
  if(bytes<1024*1024*1024)return (bytes/(1024*1024)).toFixed(2)+' MB';
  return (bytes/(1024*1024*1024)).toFixed(2)+' GB';
}

function fileReadiness(ext){
  if(['csv','json','jsonl','md','markdown','txt'].includes(ext)){
    return {
      level:'high',
      badge:'AI 친화 포맷 · 즉시 활용 권장',
      title:'AI 학습·RAG에 바로 사용하기 좋은 형식입니다.',
      notes:[
        ext==='csv'?'정형 수치 분석과 기초 통계·시각화 대시보드에 바로 연결됩니다.':'텍스트·구조 정보가 명확해 Mini-RAG 및 NotebookLM 인덱싱 인식률이 높습니다.',
        '파일 크기에 관계없이 대용량 파일은 앞부분 미리보기 기준으로 안전하게 확인합니다.'
      ]
    };
  }
  if(['html','htm','xml','xlsx','xls'].includes(ext)){
    return {
      level:'mid',
      badge:'양호 · 표준 정제 권장',
      title:ext==='html'||ext==='htm'?'HTML 표 추출 또는 Markdown 정제를 권장합니다.':'스프레드시트·마크업 형식은 단일 헤더 CSV/JSON 정제 시 인식률이 높아집니다.',
      notes:[
        ext==='html'||ext==='htm'?'문서 내 HTML 표(table)가 있으면 자동으로 감지해 CSV로 바로 추출할 수 있습니다.':'병합 셀·다중 시트·서식 행을 정리한 UTF-8 CSV로 저장하면 오류를 줄일 수 있습니다.',
        '세부 변환 규칙은 좌측 「AI 파일 표준 가이드」에서 확인할 수 있습니다.'
      ]
    };
  }
  if(['hwpx','hwp','docx','doc','pptx','ppt','pdf'].includes(ext)){
    return {
      level:'low',
      badge:'자유도 높음 · 표준 MD/JSON 변환 권장',
      title:ext.toUpperCase()+' 형식은 문서 자유도가 높아 AI 파싱 시 인식률 저하가 발생할 수 있습니다.',
      notes:[
        '다단 편집, 병합된 표, 글상자, 이미지 내 텍스트는 일반 RAG에서 문맥이 끊어지기 쉽습니다.',
        '우리 팀 표준 구조(YAML 헤더 + Markdown 또는 구조화 JSON)로 변환해 적재하면 정확도가 크게 개선됩니다.',
        '현재 시연 환경에서는 파일 메타정보를 기준으로 문서 분류·요약(BERT/BART) 흐름을 바로 체험할 수 있습니다.'
      ]
    };
  }
  return {
    level:'mid',
    badge:'멀티모달 파일 · 전용 모델 안내',
    title:'이미지·음성 파일은 전용 사전학습 모델(YOLO·ViT·Whisper)과 연결합니다.',
    notes:[
      '음성 파일은 Whisper로 텍스트 변환 후 표준 Markdown으로 저장해 Mini-RAG에 연계할 수 있습니다.',
      '이미지는 현장 점검 분류·객체 탐지 모델로 바로 시연 결과를 확인할 수 있습니다.'
    ]
  };
}

function fileInput(){
  return '<input type="file" id="local-file" class="file-input" accept="'+supportedExts.map(e=>'.'+e).join(',')+'" aria-label="분석할 파일 선택" tabindex="-1">';
}

function uploadPanel(){
  return '<section class="panel upload-panel"><div class="panel-head"><div><h2>파일 업로드 (형식 확장 · 용량 제한 없음)</h2><p>CSV·JSON·MD·TXT·HTML은 브라우저에서 내용을 바로 확인하고, HWPX·DOCX·PPTX·PDF 등은 AI 표준 변환 가이드를 함께 안내합니다.</p></div></div>'+
    '<div id="dropzone" class="dropzone"><span class="file-symbol" aria-hidden="true">↑</span><strong>파일을 끌어다 놓으세요</strong>'+
    '<div class="format-chips" aria-label="지원 파일 형식">'+
    '<span class="format-chip">CSV · JSON · MD · TXT (AI 최적)</span>'+
    '<span class="format-chip warn">HWPX · DOCX · PPTX · PDF (표준 변환 안내)</span>'+
    '<span class="format-chip alt">HTML (표→CSV 추출) · Excel · 이미지 · 음성</span>'+
    '</div>'+
    button('내 PC에서 파일 선택','choose-file')+fileInput()+'</div>'+
    '<div class="privacy-note"><span class="shield" aria-hidden="true">✓</span><span>파일 크기 제한 없이 선택 가능 · 대용량 텍스트/CSV는 앞부분을 안전하게 미리보기하며 서버로 전송되지 않습니다.</span></div></section>';
}

const categories=['예측','분류','이상탐지','군집화','시계열','이미지','텍스트','음성','전체'];

function matchingTasks(d,id){
  if(!d||!id)return [];
  return availableTasks(d).filter(t=>taskDefs[t]?.models.includes(id));
}

function stepLine(page){
  const steps=page==='stats'?[['home','데이터 선택'],['stats','기초 통계']]:[['home','데이터 선택'],['workflow','모델 선택'],['results','결과 대시보드']];
  return '<nav class="step-line" aria-label="분석 진행 순서">'+steps.map(([id,label],i)=>{
    const current=page===id;
    const dest=id==='home'&&state.dataset?'data':id;
    const ready=dest==='home'||dest==='data'||(dest==='workflow'&&state.dataset)||(dest==='results'&&(state.result||state.dataset?.stats));
    const body='<span class="step-index">'+(i+1)+'</span>'+label;
    const item=current?'<span class="step-part current" aria-current="step">'+body+'</span>':
      ready?'<a class="step-part step-link" href="#'+dest+'">'+body+'</a>':'<span class="step-part">'+body+'</span>';
    return item+(i<steps.length-1?'<span class="step-divider" aria-hidden="true">›</span>':'');
  }).join('')+'</nav>';
}

function resumeBar(){
  const d=state.dataset;
  const dest=state.result?'results':d.stats?'stats':'data';
  const label=state.result?'분석 결과로 돌아가기':d.stats?'통계로 돌아가기':'선택한 데이터 확인';
  return '<div class="current-selection resume-bar"><span><small>이전에 선택한 데이터</small><strong>'+esc(d.name||d.file)+'</strong></span>'+
    '<div>'+button(label,'resume','secondary','data-id="'+dest+'"')+button('선택 해제','clear-data','text')+'</div></div>';
}

function uploadView(){
  const selected=state.dataset?null:model(state.model);
  return '<div class="guided-page team-start">'+stepLine('home')+
    header('우리 팀 데이터로 무엇을 알아볼까요?',selected?'선택한 모델에 사용할 데이터를 준비하세요.':'업무 파일을 올리거나 범정부·공공기관 사례집을 선택해 AI 분석 가이드와 보고서 대시보드를 확인하세요.')+
    (state.dataset?resumeBar():selectionBar())+uploadPanel()+samplesPanel()+
    '<div class="home-quick-links">'+
      '<button type="button" class="quick-card" data-action="go-cases"><span><strong>범정부·공공기관 분석 사례집</strong><span class="meta">공공기관 최다 활용 모델 통계와 대표 사례 6건을 바로 시연해 보세요.</span></span><span class="sample-action" aria-hidden="true">→</span></button>'+
      '<button type="button" class="quick-card teal" data-action="go-guide"><span><strong>AI 파일 표준 가이드 (MD·JSON)</strong><span class="meta">HWPX·DOCX를 Mini-RAG/NotebookLM용 표준 구조로 변환하는 기준을 확인하세요.</span></span><span class="sample-action" aria-hidden="true">→</span></button>'+
    '</div>'+
    '<p class="security-reminder">공개 시연 사이트(v1.1)입니다. 가상 데이터 또는 공개 사용이 승인된 파일만 선택하세요.</p></div>';
}

const sampleQuestions={
  operation:'설비 운전 중 이상이 생긴 시점은 언제일까요?',
  volume:'다음 달 출하량은 얼마나 될까요?',
  maintenance:'어떤 설비를 먼저 점검해야 할까요?'
};

function samplesPanel(){
  const options=sampleDefs.map(d=>{
    const label=sampleQuestions[d.id]||d.detail;
    return '<button type="button" class="sample-row" data-action="sample" data-id="'+d.id+'"><span class="sample-name"><span class="sample-title">'+esc(d.name)+'</span><span class="sample-meta">'+esc(label)+'</span></span><span class="sample-action" aria-hidden="true">→</span></button>';
  });
  return '<details class="sample-prompt"><summary>우리 팀 가상 샘플 데이터를 사용할까요?</summary><div class="samples-list">'+options.join('')+'</div></details>';
}

function selectionBar(){
  const m=model(state.model);
  return m?'<div class="current-selection"><span><small>선택한 AI 모델</small><strong>'+esc(m.name)+'</strong></span>'+button('모델 변경','go-models','secondary')+'</div>':'';
}

function profileRows(d){
  const values=d.rows||[],columns=d.cols||[];
  const missing=values.reduce((sum,row)=>sum+columns.filter((_,i)=>String(row[i]??'').trim()==='').length,0);
  return [
    ['파일 형식',d.ext.toUpperCase()],
    [d.truncated?'미리보기 행':'데이터 행',values.length?values.length.toLocaleString():'확인 전'],
    ['컬럼 수',columns.length?columns.length:'확인 전'],
    ['결측값',columns.length?missing.toLocaleString():'확인 전']
  ];
}

function dataPreview(d){
  if(d.cols?.length){
    return '<details open class="preview-details panel"><summary>데이터 미리보기 <span class="small-muted">('+d.rows.length.toLocaleString()+'행 · '+d.cols.length+'열'+(d.truncated?' · 대용량 앞부분 미리보기':'')+')</span></summary><div class="profile-grid">'+profileRows(d).map(v=>'<div class="profile-stat"><p>'+v[0]+'</p><strong>'+v[1]+'</strong></div>').join('')+'</div><div class="table-wrap"><table><thead><tr>'+d.cols.map(c=>'<th scope="col">'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+d.rows.slice(0,6).map(r=>'<tr>'+d.cols.map((_,i)=>'<td>'+esc(r[i]??'')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div></details>';
  }
  if(d.textPreview){
    const chars=d.textLength||d.textPreview.length;
    const chunks=Math.max(1,Math.ceil(chars/600));
    return '<details open class="preview-details panel"><summary>문서 내용 미리보기 <span class="small-muted">(약 '+chars.toLocaleString()+'자 · RAG 예상 청크 약 '+chunks.toLocaleString()+'개'+(d.truncated?' · 앞부분 기준':'')+')</span></summary><pre class="text-preview-box">'+esc(d.textPreview)+'</pre></details>';
  }
  return '<p class="plain-note">바이너리 오피스/멀티모달 파일은 브라우저에서 형식과 용량을 확인한 뒤 적합한 AI 모델과 표준 변환 가이드를 안내합니다.</p>';
}

const questions={
  predict:'목표 수치를 예측하고 싶어요',
  anomaly:'평소와 다른 기록을 찾고 싶어요',
  cluster:'비슷한 항목끼리 묶고 싶어요',
  forecast:'앞으로의 추세를 보고 싶어요',
  classify:'정상과 고장을 구분하고 싶어요',
  text:'문서를 분류하거나 요약하고 싶어요 (Mini-RAG)',
  image:'사진 속 대상을 구분하고 싶어요',
  audio:'녹음을 글로 옮기고 싶어요'
};

const modelUse={
  xgb:'여러 조건이 복잡하게 얽혀 있을 때 (경량 부스팅 추천)',
  rf:'여러 조건을 종합해 안정적으로 판단할 때',
  linear:'어떤 요인이 수치에 영향을 주는지 보고서에 설명할 때',
  isolation:'정답 라벨 없이 평소와 크게 다른 운전 기록을 찾을 때',
  kmeans:'비슷한 특성을 가진 설비·업무 항목을 그룹으로 묶을 때',
  arima:'일정 간격으로 기록한 한 지표의 추세를 볼 때',
  chronos:'사전학습 모델로 새로운 시계열 변화 방향을 빠르게 볼 때',
  lstm:'긴 기간에 걸쳐 반복되는 복합 시계열 흐름을 볼 때',
  vit:'사진 전체가 어떤 상태 유형인지 구분할 때',
  yolo:'사진 속 결함·객체의 위치와 개수를 검출할 때',
  bert:'문서 주제를 분류하거나 Mini-RAG 검색 인덱스를 만들 때',
  bart:'긴 보고서·시행계획의 핵심 내용과 조치를 요약할 때',
  whisper:'회의나 인터뷰 녹음을 표준 텍스트(MD)로 옮길 때'
};

function availableTasks(d){
  if(!d)return [];
  if(d.sample)return d.tasks;
  if(['csv','xlsx','xls'].includes(d.ext)||(d.cols?.length&&['json','jsonl','html','htm'].includes(d.ext))){
    const choices=['predict','anomaly','cluster','forecast','classify'];
    if(d.rows?.length&&!d.rows.some(row=>row.some(v=>csvNumber(v)!==null)))return ['text'];
    if(d.cols?.some(c=>/날짜|월|일자|date|time/i.test(c)))return ['forecast','predict','anomaly','cluster','classify'];
    return choices;
  }
  return d.tasks?.length?d.tasks:['text'];
}

function readinessCard(d){
  const r=fileReadiness(d.ext);
  return '<section class="panel readiness-panel '+(r.level==='low'?'needs-convert':'')+'">'+
    '<div class="readiness-head"><div><h2 style="font-size:16px">AI 학습·활용 적합도 진단</h2></div><span class="readiness-badge '+r.level+'">'+esc(r.badge)+'</span></div>'+
    '<p style="font-size:14px;color:var(--ink);font-weight:600">'+esc(r.title)+'</p>'+
    '<ul class="readiness-list">'+r.notes.map(n=>'<li>'+esc(n)+'</li>').join('')+'</ul>'+
    '<div class="readiness-actions">'+
      (d.htmlTableExtracted?button('HTML 표 → CSV 다운로드','export-html-csv','primary'):'')+
      button('AI 파일 표준 가이드 보기','go-guide','secondary')+
    '</div></section>';
}

function analysis(){
  const d=state.dataset;
  if(!d)return uploadView();
  const infoParts=[];
  if(d.size)infoParts.push(d.size);
  if(d.cols?.length)infoParts.push(d.rows.length.toLocaleString()+'행 · '+d.cols.length+'열');
  else if(d.textLength)infoParts.push('약 '+d.textLength.toLocaleString()+'자');
  else infoParts.push('형식 확인 완료');
  if(d.htmlTableExtracted)infoParts.push('HTML 표 자동 추출됨');
  if(d.truncated)infoParts.push('대용량 앞부분 미리보기');
  return '<div class="guided-page data-ready">'+stepLine('home')+
    header('분석할 데이터',d.sample?(state.caseRef?'선택한 사례집 데이터입니다.':'가상 샘플을 선택했습니다.'):'파일의 AI 적합도를 확인하고 업무에 맞는 분석 모델을 선택하세요.')+
    '<section class="panel file-selected"><div class="analysis-head"><div class="file-summary"><span class="sample-icon">'+esc(d.ext.toUpperCase())+'</span><div><span class="filename">'+esc(d.name||d.file)+'</span><small>'+esc(infoParts.join(' · '))+'</small></div></div>'+button('데이터 변경','reset-data','secondary')+'</div></section>'+
    '<section class="panel next-panel"><div><h2>AI 분석 모델 선택 및 대시보드 시연</h2><p>업무 목적과 모델을 고르면 Raw 데이터–모델 매칭 근거와 보고서용 시각화 대시보드를 볼 수 있습니다.</p></div>'+button('분석 모델 선택 '+arrow,'go-workflow')+'</section>'+
    (isTabularCalculable(d)?'<div class="stats-route"><span>선택한 표 데이터의 평균·중앙값·결측치와 상관계수를 브라우저에서 바로 계산할 수 있습니다.</span>'+button('기초 통계 계산','run-csv','secondary')+'</div>':'')+
    readinessCard(d)+
    dataPreview(d)+'</div>';
}

function filteredModels(){
  const q=state.query.trim().toLowerCase();
  return modelList.filter(m=>(state.filter==='전체'||m.task.includes(state.filter))&&(!state.suggestedOnly||matchingTasks(state.dataset,m.id).length)&&[m.name,m.type,m.task,m.input,m.desc,m.versionNote].join(' ').toLowerCase().includes(q));
}

function library(){
  const m=model(state.model);
  return '<div class="guided-page">'+header('AI 모델 둘러보기','직접 사용할 모델을 선택하거나 데이터에 맞는 경량·현업 후보 모델을 확인하세요.')+
    (state.dataset?'<div class="data-context"><span>선택한 데이터: <strong>'+esc(state.dataset.name||state.dataset.file)+'</strong></span><button type="button" class="text-button" data-action="go-data">데이터 확인</button></div>':'')+
    '<section class="panel picker-panel"><div class="picker-top"><h2>분석 목적</h2><label class="searchbox"><span aria-hidden="true">⌕</span><input id="model-search" type="search" placeholder="모델·경량 기준 검색" aria-label="모델 검색" value="'+esc(state.query)+'"></label></div><div id="model-categories" class="category-tabs" role="group" aria-label="분석 목적">'+categoryTabs()+'</div>'+
    '<div id="model-list">'+modelListView()+'</div></section>'+
    '<div class="picker-footer">'+(state.dataset?'<button type="button" class="text-button" data-action="toggle-suggestions">'+(state.suggestedOnly?'전체 모델 보기':'데이터에 맞는 후보만 보기')+' '+arrow+'</button>':'<button type="button" class="text-button" data-action="start-data">데이터 업로드 '+arrow+'</button>')+'</div>'+
    (m?'<p class="plain-note">현재 선택: '+esc(m.name)+'</p>':'')+'<p class="security-reminder">모델 목록은 경량·안정성 기준의 v1.1 검토용 카탈로그입니다. 현업 검증 버전은 협의 후 확정 반영합니다.</p></div>';
}

function categoryTabs(){
  return categories.map(t=>'<button type="button" class="category-tab '+(state.filter===t?'active':'')+'" data-action="set-category" data-id="'+t+'" aria-pressed="'+(state.filter===t)+'">'+t+'</button>').join('');
}

function modelListView(){
  const list=filteredModels();
  return '<p class="picker-count">'+(state.suggestedOnly?'데이터 특성 기반 참고 후보 · ':'')+list.length+'개 모델</p>'+
    (list.length?'<div class="model-choice-list">'+list.map(m=>'<article class="model-choice"><div class="choice-main"><div class="choice-text"><div class="choice-name"><h3>'+esc(m.name)+'</h3><span class="choice-type">'+esc(m.type)+'</span></div><p>'+esc(m.desc)+'</p></div>'+(state.dataset&&!matchingTasks(state.dataset,m.id).length?'<span class="small-muted">다른 데이터 필요</span>':button(state.model===m.id?'다시 선택':'선택 '+arrow,'select-model','primary','data-id="'+m.id+'" aria-label="'+esc(m.name)+' 모델 선택"'))+'</div><details class="model-extra"><summary>학습 방식 · 경량 버전 정보 보기</summary><div><p>'+esc(m.why)+'</p><dl><div><dt>입력 데이터</dt><dd>'+esc(m.input)+'</dd></div><div><dt>학습·활용 방식</dt><dd>'+esc(m.mode)+'</dd></div><div><dt>경량·버전 기준</dt><dd>'+esc(m.versionNote)+'</dd></div></dl><p style="margin-top:8px"><strong>학습 원리:</strong> '+esc(m.learning)+'</p><p style="margin-top:4px"><strong>주요 적용점:</strong> '+esc(m.usagePoint)+'</p>'+(m.hub?'<p style="margin-top:8px"><a href="https://huggingface.co/models?pipeline_tag='+encodeURIComponent(m.hub)+'" target="_blank" rel="noopener noreferrer">Hugging Face 관련 모델 보기 ↗</a></p>':'')+'</div></details></article>').join('')+'</div>':'<div class="empty-state"><p>조건에 맞는 모델이 없습니다.</p><button type="button" class="text-button" data-action="clear-filter">전체 모델 보기</button></div>');
}

function refreshModels(){
  document.querySelector('#model-categories').innerHTML=categoryTabs();
  document.querySelector('#model-list').innerHTML=modelListView();
}

function selectModel(id){
  const m=model(id);
  if(!m)return;
  const tasks=matchingTasks(state.dataset,id);
  if(state.dataset&&!tasks.length){toast('데이터에 맞는 모델을 선택해 주세요.');return;}
  state.model=id;
  state.modelDetail=id;
  state.result=false;
  state.node=0;
  state.preferredTask=state.filter==='분류'?'classify':state.filter==='예측'?'predict':null;
  state.task=tasks.includes(state.preferredTask)?state.preferredTask:tasks.includes(state.task)?state.task:tasks[0]||null;
  go(state.dataset?'workflow':'home');
}

function setDataset(d,opts={}){
  readSequence++;
  if(state.dataset&&!opts.keepModel){state.model=null;state.preferredTask=null;}
  state.dataset=d;
  state.caseRef=opts.caseRef||null;
  const tasks=matchingTasks(d,state.model);
  const firstTask=opts.task||{operation:'anomaly',volume:'forecast',maintenance:'classify'}[d.id];
  state.task=opts.task||(tasks.includes(state.preferredTask)?state.preferredTask:tasks[0]||firstTask||availableTasks(d)[0]);
  state.model=opts.model||(tasks.length?state.model:taskDefs[state.task].models[0]);
  state.result=Boolean(opts.openResults);
  state.node=0;
  state.showSteps=false;
  go(opts.openResults?'results':'data');
}

const workflowItems=()=>[
  {title:'데이터 입력',sub:state.dataset?.file||'데이터 미선택',desc:'선택한 파일을 분석 파이프라인에 연결합니다.'},
  {title:'표준화·전처리',sub:state.settings.missing,desc:'정형 결측치 점검 또는 비정형 MD/JSON 청킹 구조를 확인합니다.'},
  {title:'AI 모델 설정',sub:model(state.model)?.name||'모델 미선택',desc:'선택한 경량 AI 모델과 분석 목적을 설정합니다.'},
  {title:'검증 및 평가',sub:state.settings.validation,desc:'학습·검증 구분 및 시각화 연계 안정성을 확인합니다.'},
  {title:'대시보드·보고서 출력',sub:'차트·요약표·JSON',desc:'사무직 보고서용 표·차트와 데이터 레이크 추출물을 생성합니다.'}
];

function inspector(){
  const w=workflowItems()[state.node];
  const opt=(name,label,choices)=>'<label for="setting-'+name+'">'+label+'</label><select data-setting="'+name+'" id="setting-'+name+'">'+choices.map(v=>'<option '+(state.settings[name]===v?'selected':'')+'>'+v+'</option>').join('')+'</select>';
  return '<aside class="panel inspector"><h2>'+esc(w.title)+'</h2><p>'+esc(w.desc)+'</p>'+(state.node===0?'<div class="notice">'+esc(state.dataset?.file||'데이터를 선택하지 않았습니다.')+'</div>'+button('데이터 선택','go-home','secondary'):state.node===1?opt('missing','전처리·표준화 방식',['결측치 확인','평균값 대체 (설정 예시)','비정형 MD/JSON 청킹 (설정 예시)']):state.node===2?'<label>선택된 모델</label><div class="notice">'+esc(model(state.model)?.name||'미선택')+'</div>'+button('모델 변경','go-models','secondary'):state.node===3?opt('validation','검증 방법',['학습·검증 구분','시계열 검증 (설정 예시)','교차검증 (설정 예시)']):'<div class="notice">보고서용 대시보드(차트·요약표)와 추출물(MD/CSV/JSON)을 시연합니다.</div>')+'<hr style="border:0;border-top:1px solid var(--line);margin:20px 0 0"><p style="font-size:12px">실제 학습이 아닌 v1.1 가이드 시연입니다.</p>'+button('분석 결과 대시보드 보기 '+arrow,'demo-run')+'</aside>';
}

function workflowDetails(){
  return '<div class="workflow-layout"><section class="panel"><div class="panel-head"><div><h2>분석 흐름</h2><p>노드를 선택하면 오른쪽에 설정 항목이 표시됩니다.</p></div></div><div class="canvas">'+workflowItems().map((w,i)=>'<button type="button" class="flow-node '+(state.node===i?'active':'')+'" data-action="pick-node" data-id="'+i+'" aria-pressed="'+(state.node===i)+'"><span class="node-number">'+(i+1)+'</span><span><strong>'+esc(w.title)+'</strong><small>'+esc(w.sub)+'</small></span></button>'+(i<4?'<div class="flow-connector" aria-hidden="true"></div>':'')).join('')+'</div></section><div>'+inspector()+'</div></div>';
}

function workflow(){
  const d=state.dataset;
  if(!d)return '<div class="guided-page">'+stepLine('workflow')+header('분석할 데이터를 먼저 선택하세요','파일을 올리거나 범정부·공공 사례집에서 샘플을 고르면 알맞은 분석 목적을 확인할 수 있습니다.')+button('데이터 선택 '+arrow,'go-home')+'</div>';
  const tasks=availableTasks(d);
  const ids=taskDefs[state.task]?.models||[];
  const choices=tasks.map(t=>'<button type="button" class="business-question" data-action="choose-purpose" data-id="'+t+'" aria-pressed="'+(t===state.task)+'"><strong>'+questions[t]+'</strong><small>'+taskDefs[t].name+'</small></button>').join('');
  const models=ids.map(id=>'<button type="button" class="model-option" data-action="pick-model" data-id="'+id+'" aria-pressed="'+(state.model===id)+'"><span class="radio-mark" aria-hidden="true"></span><span><strong>'+esc(model(id).name)+'</strong><small>'+esc(modelUse[id])+'</small></span></button>').join('');
  return '<div class="guided-page">'+stepLine('workflow')+header('어떤 업무에 활용하고 싶으세요?',esc(d.name||d.file)+' · '+(d.sample?'사례/샘플 데이터':'업로드 파일 형식 기준'),button('데이터로 돌아가기','go-data','secondary'))+
    '<div class="choice-layout"><section class="panel"><h2>분석 목적</h2>'+choices+'</section>'+
    '<section class="panel"><h2>추천 AI 모델</h2>'+models+
    '<div class="demo-action"><p>선택한 데이터와 모델의 매칭 근거 및 보고서용 대시보드를 시연합니다.</p>'+button('데이터 분석하기 '+arrow,'demo-run','primary',ids.includes(state.model)?'':'disabled')+'</div></section></div>'+
    '<p class="security-reminder">분석 목적을 바꾸면 경량 우선 모델이 기본으로 선택됩니다. 원하는 모델로 변경할 수 있습니다.</p>'+
    '<details class="flow-details" '+(state.showSteps?'open':'')+'><summary>분석 단계와 파이프라인 설정 예시 보기</summary>'+workflowDetails()+'</details></div>';
}

/* 순수 경량 SVG 차트 렌더러 (외부 라이브러리 의존성 0, 런타임 에러 방지) */
const palette=['#087e78','#2a648b','#48a397','#c48b2c','#5f7c8a','#8ba4ad'];

function svgBarChart(labels,values,unit){
  if(!labels?.length||!values?.length)return '';
  const max=Math.max(...values,1);
  const W=520,H=230,padL=52,padR=20,padT=28,padB=38;
  const chartW=W-padL-padR,chartH=H-padT-padB;
  const step=chartW/labels.length;
  const barW=Math.min(54,Math.max(22,step*0.5));
  const grid=[0,0.25,0.5,0.75,1].map(r=>{
    const y=(padT+chartH*(1-r)).toFixed(1);
    const val=Math.round(max*r);
    return '<line x1="'+padL+'" y1="'+y+'" x2="'+(W-padR)+'" y2="'+y+'" stroke="'+(r===0?'#9eb2ba':'#e4ecef')+'" stroke-width="1"/>'+
      '<text x="'+(padL-8)+'" y="'+(Number(y)+4)+'" text-anchor="end" font-size="11" fill="#62717d">'+val.toLocaleString()+'</text>';
  }).join('');
  const bars=labels.map((label,i)=>{
    const v=Number(values[i])||0;
    const h=Math.max(2,chartH*(v/max));
    const x=padL+step*i+(step-barW)/2;
    const y=padT+chartH-h;
    const col=palette[i%palette.length];
    return '<rect x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+barW.toFixed(1)+'" height="'+h.toFixed(1)+'" rx="2" fill="'+col+'"/>'+
      '<text x="'+(x+barW/2).toFixed(1)+'" y="'+(y-7).toFixed(1)+'" text-anchor="middle" font-size="12" font-weight="700" fill="#192b39">'+v.toLocaleString()+esc(unit)+'</text>'+
      '<text x="'+(x+barW/2).toFixed(1)+'" y="'+(H-14)+'" text-anchor="middle" font-size="12" fill="#415560">'+esc(label)+'</text>';
  }).join('');
  return '<svg class="svg-chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="분석 결과 막대 차트">'+grid+bars+'</svg>';
}

function svgLineChart(labels,values,unit){
  if(!labels?.length||!values?.length)return '';
  const max=Math.max(...values,1)*1.08;
  const min=Math.max(0,Math.min(...values)*0.85);
  const span=Math.max(1,max-min);
  const W=520,H=230,padL=60,padR=30,padT=28,padB=38;
  const chartW=W-padL-padR,chartH=H-padT-padB;
  const pts=values.map((v,i)=>{
    const x=labels.length===1?padL+chartW/2:padL+(chartW*i)/(labels.length-1);
    const y=padT+chartH*(1-(v-min)/span);
    return [x,y,v];
  });
  const grid=[0,0.33,0.66,1].map(r=>{
    const y=(padT+chartH*(1-r)).toFixed(1);
    const val=Math.round(min+span*r);
    return '<line x1="'+padL+'" y1="'+y+'" x2="'+(W-padR)+'" y2="'+y+'" stroke="'+(r===0?'#9eb2ba':'#e4ecef')+'" stroke-width="1"/>'+
      '<text x="'+(padL-8)+'" y="'+(Number(y)+4)+'" text-anchor="end" font-size="11" fill="#62717d">'+val.toLocaleString()+'</text>';
  }).join('');
  const poly=pts.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ');
  const area='M '+pts[0][0].toFixed(1)+' '+(padT+chartH)+' L '+pts.map(p=>p[0].toFixed(1)+' '+p[1].toFixed(1)).join(' L ')+' L '+pts[pts.length-1][0].toFixed(1)+' '+(padT+chartH)+' Z';
  const dots=pts.map((p,i)=>
    '<circle cx="'+p[0].toFixed(1)+'" cy="'+p[1].toFixed(1)+'" r="5" fill="#fff" stroke="#087e78" stroke-width="3"/>'+
    '<text x="'+p[0].toFixed(1)+'" y="'+(p[1]-12).toFixed(1)+'" text-anchor="middle" font-size="12" font-weight="700" fill="#192b39">'+p[2].toLocaleString()+esc(unit)+'</text>'+
    '<text x="'+p[0].toFixed(1)+'" y="'+(H-14)+'" text-anchor="middle" font-size="12" fill="#415560">'+esc(labels[i])+'</text>'
  ).join('');
  return '<svg class="svg-chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="시계열 예측 추세 차트">'+
    grid+'<path d="'+area+'" fill="#087e781f"/>'+
    '<polyline fill="none" stroke="#087e78" stroke-width="3" points="'+poly+'"/>'+dots+'</svg>';
}

function svgDonutChart(items,unit=''){
  const total=items.reduce((s,it)=>s+(Number(it.value)||0),0)||1;
  const r=58,cx=85,cy=85,circ=2*Math.PI*r;
  let offset=0;
  const segs=items.map((it,i)=>{
    const frac=(Number(it.value)||0)/total;
    const len=frac*circ;
    const col=it.color||palette[i%palette.length];
    const el='<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="none" stroke="'+col+'" stroke-width="22" stroke-dasharray="'+len.toFixed(2)+' '+(circ-len).toFixed(2)+'" stroke-dashoffset="'+(-offset).toFixed(2)+'" transform="rotate(-90 '+cx+' '+cy+')"/>';
    offset+=len;
    return el;
  }).join('');
  const svg='<svg width="170" height="170" viewBox="0 0 170 170" role="img" aria-label="구성비 도넛 차트">'+
    '<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="none" stroke="#edf2f4" stroke-width="22"/>'+segs+
    '<text x="'+cx+'" y="'+(cy-4)+'" text-anchor="middle" font-size="11" fill="#62717d">합계</text>'+
    '<text x="'+cx+'" y="'+(cy+16)+'" text-anchor="middle" font-size="17" font-weight="750" fill="#192b39">'+total.toLocaleString()+esc(unit)+'</text></svg>';
  const legend='<div class="donut-legend">'+items.map((it,i)=>{
    const pct=(total?((Number(it.value)||0)/total*100):0).toFixed(1);
    const col=it.color||palette[i%palette.length];
    return '<div class="donut-item"><span class="donut-label"><i class="legend-dot" style="background:'+col+'"></i><span>'+esc(it.label)+'</span></span><span class="donut-val">'+Number(it.value).toLocaleString()+esc(unit)+' ('+pct+'%)</span></div>';
  }).join('')+'</div>';
  return '<div class="donut-layout">'+svg+legend+'</div>';
}

function svgHBarChart(items,unit='%'){
  const max=Math.max(...items.map(i=>i.value),1);
  return '<div style="display:grid;gap:12px">'+items.map(it=>{
    const pct=(it.value/max*100).toFixed(1);
    return '<div><div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:5px"><span style="font-weight:600;color:var(--ink)">'+esc(it.label)+'</span><strong style="font-variant-numeric:tabular-nums">'+it.value.toLocaleString()+esc(unit)+'</strong></div>'+
      '<div style="height:10px;background:#eaf0f2;border-radius:2px;overflow:hidden"><i style="display:block;height:100%;width:'+pct+'%;background:'+(it.color||'#087e78')+'"></i></div></div>';
  }).join('')+'</div>';
}

const examples={
  predict:['수치 예측','설비별 예상 전력 사용량','전력 사용량을 예상해 설비별 운영·피크 부하 계획을 세울 수 있습니다.',['1호기','2호기','3호기'],[82,64,73],'kWh'],
  anomaly:['이상징후 탐지','시간대별 우선 확인 운전 기록','평소 범위를 벗어난 시간대의 운전 일지와 센서 점검 기록을 함께 확인합니다.',['09시','12시','15시'],[2,8,3],'건'],
  cluster:['유형별 그룹화','운전 조건 유사 그룹 분포','같은 유형에 속한 설비를 모아 공통 점검 기준과 관리 주기를 정할 수 있습니다.',['유형 A','유형 B','유형 C'],[18,12,9],'건'],
  forecast:['추세 예측','향후 3개월 예상 출하량','다음 달 예상 출하량을 재고와 비교해 입고 일정과 여유 물량을 검토합니다.',['현재(기준)','다음 달','2개월 후','3개월 후'],[10200,10800,11400,9800],'배럴'],
  classify:['상태 분류','설비 정비 점검 우선순위','우선 점검 대상으로 분류된 설비의 정비 이력과 부하 조건을 우선 검토합니다.',['우선 점검','관찰 필요','정기 점검'],[11,16,13],'건'],
  image:['이미지 분석','현장 점검 사진 분류 현황','확인이 필요한 사진과 보류 항목부터 담당자가 우선 검토합니다.',['정상','확인 필요','판단 보류'],[18,5,2],'장'],
  text:['문서 분석','업무 문서 주제별 분류 현황','유형별 담당자에게 문서를 배분하고 Mini-RAG 검색 인덱스로 정리합니다.',['운영','안전','정비'],[15,7,11],'건'],
  audio:['음성 인식','회의 녹취 발화 구간 요약','회의 중 결정된 업무, 일정, 담당자를 구조화해 후속 보고서에 반영합니다.',['일정·점검','담당 배정','참고 논의'],[4,3,5],'구간']
};

function interpretation(id){
  if(id==='bart')return '요약문에는 점검 일자, 담당 부서, 자료 공유 기한이 핵심 구조로 추출되었습니다. 일정과 책임자가 함께 정리되어 보고서와 후속 업무 지정에 바로 쓸 수 있습니다.';
  if(id==='whisper')return '09시 10분 발화에 점검 시점과 대상 설비가 함께 등장합니다. 담당자가 원음과 대조할 핵심 구간은 날짜와 설비 번호입니다.';
  return {
    predict:'1호기의 예상 사용량은 82kWh로 2호기(64kWh)보다 18kWh(+28.1%) 높습니다. 가동시간과 처리량 차이를 함께 비교하면 피크 원인을 보고서에 명확히 설명할 수 있습니다.',
    anomaly:'탐지된 13건 중 8건(61.5%)이 12시 구간에 집중되었습니다. 해당 시간의 부하 변경이나 센서 점검 여부를 운전 일지와 우선 대조해야 합니다.',
    cluster:'39건 중 유형 A가 18건(46.2%)으로 가장 큰 비중을 차지합니다. 각 그룹의 대표 운전 조건을 비교해 유형별 표준 점검 기준을 수립할 수 있습니다.',
    forecast:'2개월 후 출하량이 11,400배럴로 정점을 찍고 3개월 후 9,800배럴로 1,600배럴(-14.0%) 감소할 전망입니다. 이를 기준으로 재고 여유와 입고 일정을 선제 조정합니다.',
    image:'전체 25장 중 확인 필요 5장(20%)과 판단 보류 2장(8%)이 선별되었습니다. 7장의 원본만 우선 확인하면 전체 검토 시간을 약 72% 절감할 수 있습니다.',
    text:'전체 33건 중 운영 문서가 15건(45.5%)으로 가장 많고 정비 11건, 안전 7건 순입니다. 표준 MD/JSON 변환 후 주제별 담당자에게 자동 배분할 수 있습니다.'
  }[state.task]||'';
}

function buildReportData(d){
  const m=model(state.model);
  if(state.task==='classify'){
    const fields=['가동시간(h)','정비횟수','고장 여부'];
    const useSelected=fields.every(col=>d.cols?.includes(col))&&d.rows?.length>0;
    const source=useSelected?d:sampleDefs.find(sample=>sample.id==='maintenance');
    const [hours,services,status]=fields.map(col=>source.cols.indexOf(col));
    let failed=0,combined=0,watch=0,routine=0,omitted=0;
    for(const row of source.rows){
      if(row[status]==='고장'){failed++;continue;}
      const h=csvNumber(row[hours]),n=csvNumber(row[services]);
      if(row[status]!=='정상'||h===null||n===null||h<0||n<0){omitted++;continue;}
      if(h>=2000&&n<=2)combined++;
      else if(h>=2000||n<=2)watch++;
      else routine++;
    }
    const urgent=failed+combined,total=urgent+watch+routine;
    return {
      isClassify:true,useSelected,failed,combined,watch,routine,omitted,urgent,total,
      taskName:'상태 분류',
      title:'정비 이력별 점검 우선순위 대시보드',
      labels:['우선 점검','관찰 필요','정기 점검'],
      values:[urgent,watch,routine],
      unit:'건',
      comments:['고장 '+failed+'건 + 장시간/저정비 '+combined+'건 (즉시 확인)','가동시간·정비횟수 중 1개 기준 초과 (추적 관찰)','정상 범위 내 설비 (정기 주기 유지)'],
      use:'고장 기록의 조치 완료 여부를 먼저 확인하고, 장시간 가동·저정비 조합 설비의 최근 정비일과 운전 부하를 함께 검토합니다.',
      interp:'분류 대상 '+total+'건 중 '+urgent+'건('+(total?(urgent/total*100).toFixed(1):'0.0')+'%)이 우선 점검 대상으로 도출되었습니다. 2,000시간 이상 가동 및 정비 2회 이하 기준이 핵심 분류 근거로 작동했습니다.',
      m
    };
  }
  const [taskName,title,use,labels,values,unit]=examples[state.task];
  const total=values.reduce((a,b)=>a+b,0);
  const maxVal=Math.max(...values);
  const comments=labels.map((l,i)=>values[i]===maxVal?'최고/집중 구간 (보고서 강조 권장)':'기준 대비 '+((values[i]/Math.max(maxVal,1))*100).toFixed(0)+'% 수준');
  return {
    isClassify:false,taskName,
    title:m.id==='bart'?'문서 핵심 요약 대시보드':title,
    labels,values,unit,total,comments,
    use:m.id==='bart'?'긴 보고서의 핵심 결정 사항, 담당 부서, 후속 기한을 보고서 표로 정리합니다.':use,
    interp:interpretation(m.id),
    m
  };
}

function modelTracePanel(d,rep){
  const m=rep.m;
  const colSummary=d.cols?.length?d.cols.slice(0,5).join(', ')+(d.cols.length>5?' 외 '+(d.cols.length-5)+'열':''):d.ext.toUpperCase()+' 비정형/멀티모달 파일';
  const score=d.sample?94:(['csv','json','md','txt'].includes(d.ext)?92:85);
  return '<section class="panel match-panel">'+
    '<div class="match-top"><div><h2>Raw 데이터 ↔ AI 모델 매칭 및 학습 근거</h2><p class="plain-note" style="margin:4px 0 0">업로드·선택한 원본 데이터가 왜 이 모델에 가까운지, 어떤 학습과 최적화 과정을 거치는지 투명하게 보여줍니다.</p></div>'+
    '<div class="match-score-box"><small>데이터–모델 구조 적합도 (가이드 기준)</small><strong>'+score+'% 적합</strong><div class="match-meter"><i style="width:'+score+'%"></i></div></div></div>'+
    '<dl class="match-meta-grid">'+
      '<div class="match-meta-box"><dt>1. Raw 데이터 ↔ 모델 연결 근거</dt><dd><strong>입력 구조:</strong> '+esc(colSummary)+'<br>'+esc(m.matchReason)+'</dd></div>'+
      '<div class="match-meta-box"><dt>2. 모델이 활용된 업무 포인트</dt><dd><strong>'+esc(m.name)+' ('+esc(m.type)+')</strong><br>'+esc(m.usagePoint)+'</dd></div>'+
      '<div class="match-meta-box"><dt>3. 경량화 · 현업 버전 기준</dt><dd>'+esc(m.versionNote)+'<br><span style="color:var(--muted)">시각화 연계 시 오류 없는 경량 구성 지향</span></dd></div>'+
    '</dl>'+
    '<h3 style="margin-top:8px">학습 · 추론 파이프라인 상세</h3>'+
    '<div class="pipeline-grid">'+
      '<div class="pipeline-step"><span class="step-tag">STEP 1 · 입력/전처리</span><strong>데이터 표준화</strong><p>'+esc(d.cols?.length?'정형 컬럼 검증('+state.settings.missing+') 및 숫자·날짜 형변환':'비정형 문서 파싱 및 표준 MD/JSON 청킹 적용 기준')+'</p></div>'+
      '<div class="pipeline-step"><span class="step-tag">STEP 2 · 학습 방식</span><strong>'+esc(m.mode)+'</strong><p>'+esc(m.learning)+'</p></div>'+
      '<div class="pipeline-step"><span class="step-tag">STEP 3 · 검증 기준</span><strong>'+esc(state.settings.validation)+'</strong><p>과적합 방지 및 현업 기준 지표(오차·정확도·재현율) 점검 후 경량 파라미터 확정</p></div>'+
      '<div class="pipeline-step"><span class="step-tag">STEP 4 · 보고서 연계</span><strong>대시보드·추출물 생성</strong><p>사무직 보고서 삽입용 SVG 차트·요약표와 데이터 레이크용 JSON 스키마 출력</p></div>'+
    '</div></section>';
}

function demoResults(d){
  const rep=buildReportData(d);
  const m=rep.m;
  const total=rep.values.reduce((a,b)=>a+b,0);
  const maxIdx=rep.values.indexOf(Math.max(...rep.values));
  const peakLabel=rep.labels[maxIdx];
  const peakVal=rep.values[maxIdx];
  const primaryChart=state.task==='forecast'
    ? svgLineChart(rep.labels,rep.values,rep.unit)
    : svgBarChart(rep.labels,rep.values,rep.unit);
  const donutItems=rep.labels.map((l,i)=>({label:l,value:rep.values[i],color:palette[i%palette.length]}));
  const secondaryVisual=(m.id==='whisper'||m.id==='bart')
    ? '<div><blockquote style="margin:0 0 14px;padding:14px 16px;background:#f4f9f8;border-left:3px solid var(--teal);font-size:14px">'+(m.id==='whisper'?'09:10 &nbsp; “다음 주 월요일에 2호기 정기 점검을 진행하겠습니다. 설비팀은 금요일까지 점검표를 공유해 주세요.”':'[핵심 요약] 정기 점검은 다음 주 월요일 2호기 대상으로 진행하며, 설비팀은 금요일까지 점검표를 공유합니다.')+'</blockquote>'+svgDonutChart(donutItems,rep.unit)+'</div>'
    : svgDonutChart(donutItems,rep.unit);

  const tableRows=rep.labels.map((l,i)=>{
    const v=rep.values[i];
    const pct=total?(v/total*100):0;
    const status=i===maxIdx?'주요/집중 구간':'일반 범위';
    return '<tr><td><strong>'+esc(l)+'</strong></td><td style="text-align:right;font-variant-numeric:tabular-nums">'+v.toLocaleString()+esc(rep.unit)+'</td>'+
      '<td><div class="share-bar-cell"><div class="share-track"><i style="width:'+pct.toFixed(1)+'%;background:'+palette[i%palette.length]+'"></i></div><span style="font-variant-numeric:tabular-nums;min-width:44px;text-align:right">'+pct.toFixed(1)+'%</span></div></td>'+
      '<td><span class="type-label '+(i===maxIdx?'':'blue')+'">'+status+'</span></td><td>'+esc(rep.comments[i])+'</td></tr>';
  }).join('');

  const kpiCards=[
    {cls:'',label:'분석 기준 건수 / 규모',val:(rep.isClassify?rep.total:d.rows?.length||total).toLocaleString()+(rep.isClassify?'건':d.rows?.length?'행':rep.unit),sub:d.name||d.file},
    {cls:'amber',label:rep.isClassify?'우선 점검 대상':'핵심 강조 구간',val:peakLabel+' · '+peakVal.toLocaleString()+rep.unit,sub:'전체 대비 '+(total?(peakVal/total*100).toFixed(1):'0.0')+'% 비중'},
    {cls:'blue',label:'적용 모델 · 학습 방식',val:m.name,sub:m.mode+' · 경량 기준'},
    {cls:'navy',label:'보고서·데이터레이크 추출',val:'MD · CSV · JSON',sub:'아래 버튼으로 즉시 추출 가능'}
  ];

  const caseBanner=state.caseRef
    ? '<div class="insight-banner"><strong>참고 사례 연동:</strong> ['+esc(state.caseRef.org)+'] '+esc(state.caseRef.title)+' — '+esc(state.caseRef.insight)+'</div>'
    : '';

  return '<div class="guided-page">'+stepLine('results')+
    header('분석 결과 대시보드',esc(d.name||d.file)+' · '+rep.taskName+' · '+esc(m.name),button('모델 변경','go-workflow','secondary'))+
    '<div class="notice warn">'+(rep.isClassify?'시연용 분류 기준 · 모델 학습 및 추론 미실행 (보고서 대시보드 형식 검토용)':'시연 데이터 · 사무직 보고서 시각화 및 데이터 레이크 추출물 구조 검토용 v1.1 화면입니다.')+'</div>'+
    caseBanner+
    '<div class="kpi-grid">'+kpiCards.map(k=>'<div class="kpi-card '+k.cls+'"><span class="kpi-label">'+esc(k.label)+'</span><strong class="kpi-value">'+esc(k.val)+'</strong><span class="kpi-sub">'+esc(k.sub)+'</span></div>').join('')+'</div>'+
    '<div class="dash-grid">'+
      '<section class="panel chart-panel"><h2>'+esc(rep.title)+'</h2><p class="chart-sub">'+(state.task==='forecast'?'시계열 예측 추세선 차트 (경량 SVG)':'구간별 비교 막대 차트 (보고서 삽입용 경량 SVG)')+'</p>'+primaryChart+'</section>'+
      '<section class="panel chart-panel"><h2>'+(m.id==='bart'||m.id==='whisper'?'핵심 추출 결과 및 구간 비중':'구성비 요약 (도넛 차트)')+'</h2><p class="chart-sub">전체 대비 항목별 비율을 한눈에 확인합니다.</p>'+secondaryVisual+'</section>'+
    '</div>'+
    '<section class="panel report-table-panel"><div class="panel-head"><div><h2>보고서용 요약 표 · 데이터 레이크 추출물</h2><p>사무직 보고서(한글/PPT)에 바로 옮기거나 데이터 레이크 표준 JSON으로 저장할 수 있습니다.</p></div></div>'+
      '<div class="table-wrap"><table><thead><tr><th>구분</th><th style="text-align:right">분석 수치</th><th>구성비</th><th>상태 구분</th><th>보고서 핵심 코멘트</th></tr></thead><tbody>'+tableRows+'</tbody></table></div>'+
      '<div class="export-bar"><p><strong>보고서·레이크 추출:</strong> 차트 요약과 모델 메타정보를 표준 형식으로 내보냅니다.</p><div class="export-actions">'+
        button('보고서 요약 복사 (MD)','export-report-md','secondary')+
        button('요약표 CSV 다운로드','export-report-csv','secondary')+
        button('데이터 레이크 JSON 다운로드','export-report-json','primary')+
      '</div></div></section>'+
    modelTracePanel(d,rep)+
    '<section class="panel demo-report"><h2>결과 해석 및 업무 활용 가이드</h2>'+
      '<p>'+esc(rep.interp)+'</p>'+
      (rep.isClassify?'<h3>분류 세부 근거</h3><p>고장 기록 '+rep.failed+'건과 정상 기록 중 가동시간 2,000시간 이상·정비횟수 2회 이하인 '+rep.combined+'건을 합쳐 총 <strong>'+rep.urgent+'건</strong>을 우선 점검으로 분류했습니다. 한 가지 조건만 충족한 '+rep.watch+'건은 관찰 필요, 나머지 '+rep.routine+'건은 정기 점검 대상입니다.'+(rep.omitted?' (결측/형식 오류 '+rep.omitted+'건 제외)':'')+'</p>':'')+
      '<h3>업무에 어떻게 활용할 수 있나요?</h3><p>'+esc(rep.use)+'</p></section>'+
    '<div class="demo-return">'+
      button('다른 데이터로 시작','reset-data','secondary')+
      button('범정부·공공 사례집 보기','go-cases','secondary')+
      (isTabularCalculable(d)?button('내 표 데이터 기초 통계 계산','run-csv','secondary'):'')+
    '</div></div>';
}

/* 좌측 신규 메뉴 1: 범정부·공공 사례집 */
function casesView(){
  const filters=['전체','우리 팀','범정부','공공기관'];
  const list=publicCases.filter(c=>state.caseFilter==='전체'||c.category===state.caseFilter);
  return '<div class="guided-page">'+
    header('범정부·공공기관 데이터 분석 사례집','범정부·공공기관 및 우리 팀의 대표 분석 과제를 한눈에 보고, 사례를 클릭해 바로 데이터 분석 대시보드를 시연할 수 있습니다.')+
    '<div class="kpi-grid">'+
      '<div class="kpi-card"><span class="kpi-label">수록 대표 사례</span><strong class="kpi-value">'+publicCases.length+'건</strong><span class="kpi-sub">범정부 · 공공기관 · 우리 팀 통합</span></div>'+
      '<div class="kpi-card blue"><span class="kpi-label">최다 활용 모델군</span><strong class="kpi-value">XGBoost · 부스팅</strong><span class="kpi-sub">정형 예측·분류 과제 약 34% 비중</span></div>'+
      '<div class="kpi-card amber"><span class="kpi-label">최근 급증 분야</span><strong class="kpi-value">비정형 RAG · 요약</strong><span class="kpi-sub">민원·보고서 표준화 후 약 26% 확대</span></div>'+
      '<div class="kpi-card navy"><span class="kpi-label">현업 선호 산출물</span><strong class="kpi-value">대시보드 · 요약표</strong><span class="kpi-sub">보고서 즉시 활용 가능한 표·차트 형태</span></div>'+
    '</div>'+
    '<div class="dash-grid equal">'+
      '<section class="panel chart-panel"><h2>공공기관 분석 과제 최다 활용 모델 추이</h2><p class="chart-sub">범정부·공공기관 분석 레퍼런스 기준 모델군 활용 비중 (참고 개요)</p>'+svgHBarChart(govOverviewModels,'%')+'</section>'+
      '<section class="panel chart-panel"><h2>학습 · 분석 기법별 비중</h2><p class="chart-sub">정형 지도학습 중심에서 비정형 RAG·시계열 예측으로 다각화되는 추세</p>'+svgDonutChart(govOverviewMethods,'%')+'</section>'+
    '</div>'+
    '<div class="insight-banner"><strong>공공기관 분석 추이 인사이트:</strong> 기존 공공데이터 분석은 정형 수치 기반의 <strong>XGBoost·Random Forest 예측/분류</strong>와 <strong>시계열 추세 분석</strong>이 주축이었으나, 최근에는 <strong>HWPX·PDF 보고서를 표준 MD/JSON으로 정제한 뒤 Mini-RAG·NotebookLM 형태로 요약하고 대시보드 표·차트로 추출</strong>하는 하이브리드 워크플로우로 빠르게 이동하고 있습니다.</div>'+
    '<div class="case-filter-row" role="group" aria-label="사례 구분 필터">'+
      filters.map(f=>'<button type="button" class="filter-pill '+(state.caseFilter===f?'active':'')+'" data-action="set-case-filter" data-id="'+f+'" aria-pressed="'+(state.caseFilter===f)+'">'+f+' ('+(f==='전체'?publicCases.length:publicCases.filter(c=>c.category===f).length)+')</button>').join('')+
    '</div>'+
    '<div class="case-grid">'+list.map(c=>{
      const m=model(c.modelId);
      return '<article class="case-card">'+
        '<div class="case-badges"><span class="badge '+c.badgeClass+'">'+esc(c.category)+'</span><span class="badge model">'+esc(m?.name||c.modelId)+'</span><span class="badge model">'+esc(taskDefs[c.task]?.name||c.task)+'</span></div>'+
        '<div><p style="font-size:12px;color:var(--muted);margin-bottom:4px">'+esc(c.org)+'</p><h3>'+esc(c.title)+'</h3></div>'+
        '<p class="case-desc">'+esc(c.desc)+'</p>'+
        '<dl class="case-specs">'+
          '<div><dt>Raw 데이터</dt><dd>'+esc(c.rawData)+'</dd></div>'+
          '<div><dt>학습 방식</dt><dd>'+esc(c.learning)+'</dd></div>'+
          '<div><dt>핵심 인사이트</dt><dd>'+esc(c.insight)+'</dd></div>'+
        '</dl>'+
        '<div class="case-actions">'+
          button('분석 결과 대시보드 보기 '+arrow,'run-case','primary','data-id="'+c.id+'"')+
          button('데이터부터 보기','load-case-data','secondary','data-id="'+c.id+'"')+
        '</div></article>';
    }).join('')+'</div>'+
    '<p class="security-reminder">※ 본 화면의 통계와 사례는 범정부·공공기관 데이터 분석 동향 및 우리 팀 과제를 기반으로 구성한 v1.1 레퍼런스입니다. 현업 인터뷰 및 팀 보유 50+ 데이터 목록 반영 후 지속적으로 보강합니다.</p></div>';
}

/* 좌측 신규 메뉴 2: AI 파일 표준 가이드 */
function guideView(){
  const tabs=[['md','Markdown (.md) 표준'],['json','JSON (.json) 표준'],['checklist','파싱·청킹 체크리스트']];
  const activeCode=standardTemplates[state.guideTab]||standardTemplates.md;
  return '<div class="guided-page">'+
    header('AI 파일 표준 가이드 (v1.1)','Mini-RAG · NotebookLM 형태의 사내 AI 서비스에서 인식률을 극대화하기 위한 우리 팀 문서·데이터 준비 표준입니다.')+
    '<div class="insight-banner"><strong>핵심 원칙:</strong> 우리 팀의 <strong>정형 데이터(CSV/DB)</strong>는 결측치·이상치가 적어 현행 스키마로도 활용성이 높습니다. 따라서 v1.1의 핵심은 자유도가 높은 <strong>비정형 문서(HWPX · DOCX · PPTX · PDF)를 AI가 읽기 좋은 표준 Markdown(MD)·JSON 구조로 변환·청킹</strong>하는 기준을 세우는 것입니다.</div>'+
    '<section class="panel report-table-panel"><div class="panel-head"><div><h2>파일 형식별 AI 인식률 및 표준 변환 가이드</h2><p>업무에서 자주 쓰이는 파일 형식별 한계와 우리 팀 권장 표준을 비교합니다.</p></div></div>'+
      '<div class="table-wrap"><table><thead><tr><th>파일 형식</th><th>분류</th><th>AI 인식률</th><th>주요 이슈</th><th>우리 팀 권장 표준 조치</th></tr></thead><tbody>'+
      formatCatalog.map(f=>'<tr><td><strong>'+esc(f.ext)+'</strong></td><td>'+esc(f.group)+'</td><td><span class="readiness-badge '+f.badge+'">'+esc(f.readiness)+'</span></td><td>'+esc(f.issue)+'</td><td>'+esc(f.action)+'</td></tr>').join('')+
      '</tbody></table></div></section>'+
    '<div class="guide-grid">'+
      '<section class="guide-card"><h3>Mini-RAG / NotebookLM 적재 원칙</h3><p>검색 정확도(Retrieval)와 답변 근거 제시를 높이기 위한 문서 구조 기준입니다.</p><ul class="check-list"><li><strong>YAML 메타데이터 헤더</strong>: 문서ID, 부서, 작성일, 보안등급을 최상단에 고정 표기</li><li><strong>계층형 제목(#, ##)</strong>: 소제목 단위로 문맥을 묶어 검색 시 출처 추적이 가능하도록 구성</li><li><strong>권장 청킹 크기</strong>: 한국어 500~800자 단위, 10~15% 오버랩으로 문맥 단절 최소화</li><li><strong>표 분리 원칙</strong>: 복잡한 표는 Markdown 표 또는 별도 UTF-8 CSV로 분리 저장</li></ul></section>'+
      '<section class="guide-card"><h3>HWPX · DOCX · PPTX 변환 시 주의사항</h3><p>자유도가 높은 한글·오피스 문서를 그대로 넣을 때 발생하는 오류를 예방합니다.</p><ul class="check-list"><li><strong>병합 셀 해제</strong>: 세로·가로 병합 셀은 파싱 시 열이 밀리므로 단일 헤더 1행 구조로 정규화</li><li><strong>반복 요소 제거</strong>: 쪽번호, 머리글·꼬리글, 워터마크 텍스트를 사전 제거</li><li><strong>이미지·차트 캡션화</strong>: 그림 속 핵심 수치와 결론을 1~2줄 텍스트로 보완</li><li><strong>HTML 표 추출 활용</strong>: 웹/HTML 통계표는 본 사이트의 「데이터 선택」에서 바로 CSV 추출 가능</li></ul></section>'+
    '</div>'+
    '<section class="panel code-panel"><div class="code-head"><div class="category-tabs" style="border-bottom:0;padding:0" role="group" aria-label="표준 템플릿 선택">'+
      tabs.map(([id,label])=>'<button type="button" class="category-tab '+(state.guideTab===id?'active':'')+'" data-action="set-guide-tab" data-id="'+id+'" aria-pressed="'+(state.guideTab===id)+'">'+label+'</button>').join('')+
    '</div><div class="export-actions">'+
      button('템플릿 복사','copy-guide-template','secondary')+
      button('샘플 파일 다운로드','download-guide-template','primary')+
    '</div></div><pre class="code-block">'+esc(activeCode)+'</pre></section>'+
    '<div class="demo-return">'+button('파일 올려서 AI 적합도 진단해 보기 '+arrow,'go-home')+'</div></div>';
}

let demoTimer=null;
function cancelPreview(){
  if(demoTimer!==null){
    clearTimeout(demoTimer);
    demoTimer=null;
  }
}

function startPreview(){
  if(demoTimer!==null||getPage()!=='workflow'||!matchingTasks(state.dataset,state.model).includes(state.task))return;
  const name=esc(model(state.model).name);
  content.innerHTML='<div class="guided-page">'+stepLine('workflow')+
    '<section class="panel preview-wait"><div role="status"><h1>AI 분석 대시보드 준비 중 <small>v1.1 시연</small></h1>'+
    '<p>'+name+' 모델의 매칭 근거와 보고서용 시각화 차트를 구성하고 있습니다.</p>'+
    '<div class="preview-track" aria-hidden="true"><i></i></div></div>'+
    button('모델 선택으로 돌아가기','cancel-preview','secondary')+'</section></div>';
  content.focus();
  demoTimer=setTimeout(()=>{
    demoTimer=null;
    if(getPage()!=='workflow')return;
    state.result=true;
    go('results');
  },1800);
}

function results(){
  const d=state.dataset;
  if(d&&state.result&&matchingTasks(d,state.model).includes(state.task))return demoResults(d);
  if(isTabularCalculable(d)&&d.stats)return csvResults(d);
  return '<div class="guided-page">'+stepLine('results')+header('분석 결과',d?'분석 목적과 모델을 선택하면 보고서용 분석 대시보드를 볼 수 있습니다.':'데이터를 선택하거나 사례집에서 과제를 고르면 분석 결과를 볼 수 있습니다.')+
    '<div class="demo-return">'+button(d?'분석 모델 선택':'데이터 선택',d?'go-workflow':'go-home')+button('범정부·공공 사례집 보기','go-cases','secondary')+'</div></div>';
}

function toast(msg){
  const t=document.querySelector('#toast');
  t.textContent=msg;
  t.style.display='block';
  clearTimeout(toast.timer);
  toast.timer=setTimeout(()=>t.style.display='none',3600);
}

function getPage(){
  const p=location.hash.slice(1);
  if((p==='data'||p==='workflow'||p==='results')&&!state.dataset)return 'home';
  if(p==='stats'&&!state.dataset?.stats)return state.dataset?'data':'home';
  return Object.hasOwn(pages,p)?p:'home';
}

function render(focus=false){
  cancelPreview();
  const p=getPage();
  document.title=pages[p]+' | Easy Data Analysis';
  document.querySelector('#current-page').textContent=pages[p];
  document.querySelectorAll('.nav-link').forEach(a=>{
    const active=a.dataset.page===({data:'home',stats:'results'}[p]||p);
    a.classList.toggle('active',active);
    if(active)a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  });
  content.innerHTML=({
    home:uploadView,
    data:analysis,
    stats:()=>csvResults(state.dataset),
    models:library,
    cases:casesView,
    guide:guideView,
    workflow,
    results
  })[p]();
  attachFile();
  if(focus){window.scrollTo(0,0);content.focus({preventScroll:true});}
}

function go(p){
  closeNav();
  if(location.hash==='#'+p||(!location.hash&&p==='home'))render(true);
  else location.hash=p;
}

function focusOption(action,id){
  document.querySelector('[data-action="'+action+'"][data-id="'+id+'"]')?.focus({preventScroll:true});
}

function closeNav(){
  document.querySelector('#sidebar').classList.remove('open');
  const toggle=document.querySelector('#mobile-menu');
  toggle.setAttribute('aria-expanded','false');
  toggle.setAttribute('aria-label','메뉴 열기');
}

window.addEventListener('hashchange',()=>{closeNav();render(true);});

function loadSample(id){
  const sample=sampleDefs.find(x=>x.id===id);
  if(!sample)return;
  setDataset({...sample,ext:'csv',sample:true});
  toast(sample.name+' 샘플을 열었습니다.');
}

function openCase(caseId,openResults){
  const c=publicCases.find(x=>x.id===caseId);
  if(!c)return;
  let d;
  if(c.customDataset){
    d={...c.customDataset};
  }else{
    const base=sampleDefs.find(x=>x.id===c.sampleId)||sampleDefs[0];
    d={...base,name:c.title,ext:'csv',sample:true};
  }
  setDataset(d,{caseRef:c,task:c.task,model:c.modelId,openResults,keepModel:true});
  toast('['+c.category+'] '+c.title+' 사례를 불러왔습니다.');
}

function parseCsv(text){
  const rows=[];
  let row=[],cell='',quoted=false,closed=false;
  function finishCell(){
    if(row.length>=100)throw Error('CSV는 최대 100열까지 미리보기할 수 있습니다.');
    row.push(cell.trim());
    cell='';
    closed=false;
  }
  function finishRow(){
    finishCell();
    if(row.some(Boolean)){
      if(rows.length&&row.length!==rows[0].length)throw Error((rows.length+1)+'번째 레코드의 열 수가 머리글과 다릅니다.');
      if(rows.length>50000||rows.length*row.length>1000000)throw Error('CSV 미리보기는 최대 5만 행, 100만 칸까지 지원합니다.');
      rows.push(row);
    }
    row=[];
  }
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(quoted){
      if(c!=='"')cell+=c;
      else if(text[i+1]==='"'){cell+='"';i++;}
      else {quoted=false;closed=true;}
    }else if(c===',')finishCell();
    else if(c==='\r'||c==='\n'){
      if(c==='\r'&&text[i+1]==='\n')i++;
      finishRow();
    }else if(c==='"'&&!cell&&!closed)quoted=true;
    else if(closed&&!/\s/.test(c))throw Error('CSV의 따옴표와 쉼표 위치를 확인하세요.');
    else cell+=c;
  }
  if(quoted)throw Error('닫히지 않은 따옴표가 있습니다.');
  if(row.length||cell||closed)finishRow();
  if(rows.length<2)throw Error('첫 행에 열 이름을 넣고 데이터 행을 추가하세요.');
  return rows;
}

function csvEscape(v){
  const s=String(v??'');
  return /[",\r\n]/.test(s)?'"'+s.replaceAll('"','""')+'"':s;
}

function toCsvString(cols,rows){
  return '\uFEFF'+[cols,...rows].map(r=>r.map(csvEscape).join(',')).join('\r\n');
}

function downloadFile(filename,text,mime){
  const blob=new Blob([text],{type:mime});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;
  a.download=filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

async function copyText(text,okMsg){
  try{
    if(navigator.clipboard?.writeText){
      await navigator.clipboard.writeText(text);
    }else{
      const ta=document.createElement('textarea');
      ta.value=text;
      ta.style.position='fixed';
      ta.style.opacity='0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    toast(okMsg);
  }catch{
    toast('클립보드 복사에 실패했습니다. 다운로드 버튼을 이용해 주세요.');
  }
}

function csvNumber(value){
  if(!value)return null;
  const clean=/^[+-]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(value)?value.replaceAll(',',''):value;
  if(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(clean))return null;
  const n=Number(clean);
  return Number.isFinite(n)?n:null;
}

function csvStats(d){
  return d.cols.map((label,i)=>{
    let missing=0;
    const numbers=[];
    for(const row of d.rows){
      if(!row[i])missing++;
      else {
        const n=csvNumber(row[i]);
        if(n!==null)numbers.push(n);
      }
    }
    const count=d.rows.length-missing;
    const summary={label,i,missing,count,type:count?'문자':'빈 열'};
    if(!numbers.length)return summary;
    if(numbers.length!==count)return {...summary,type:'혼합'};
    numbers.sort((a,b)=>a-b);
    const mid=Math.floor(count/2);
    const min=numbers[0],max=numbers[count-1];
    const scale=Math.max(Math.abs(min),Math.abs(max))||1;
    const total=numbers.reduce((sum,x)=>sum+x,0);
    const mean=Number.isFinite(total)?total/count:numbers.reduce((sum,x)=>sum+x/scale,0)/count*scale;
    const median=count%2?numbers[mid]:numbers[mid-1]/2+numbers[mid]/2;
    return {...summary,type:'숫자',min,max,mean,median};
  });
}

function csvFormat(n){
  if(n==null)return '—';
  return n.toLocaleString('ko-KR',{maximumSignificantDigits:7});
}

function csvResults(d){
  const stats=d.stats,nums=stats.filter(s=>s.type==='숫자');
  const missing=stats.reduce((sum,s)=>sum+s.missing,0);
  const overview=[['전체 행',d.rows.length],['전체 열',stats.length],['숫자 열',nums.length],['빈칸',missing]];
  const body=stats.map(s=>'<tr><th scope="row">'+esc(s.label)+'</th><td>'+s.type+'</td>'+
    [s.count,s.missing,s.mean,s.median,s.min,s.max].map(v=>'<td>'+csvFormat(v)+'</td>').join('')+'</tr>').join('');
  const options=nums.map(s=>'<option value="'+s.i+'">'+(s.i+1)+'. '+esc(s.label)+'</option>');
  return '<div class="guided-page">'+stepLine('stats')+header('기초 통계 · 브라우저 실제 계산',esc(d.file)+' · 확인된 표 데이터 기준',button('데이터 변경','reset-data','secondary'))+
    '<section class="panel csv-report"><div class="profile-grid">'+overview.map(([k,v])=>'<div class="profile-stat"><p>'+k+'</p><strong>'+csvFormat(v)+'</strong></div>').join('')+'</div>'+
    '<div class="table-wrap"><table><thead><tr>'+['열 이름','유형','값 있음','빈칸','평균','중앙값','최솟값','최댓값'].map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table></div></section>'+
    '<p class="plain-note">빈칸은 통계에서 제외합니다. 문자와 숫자가 섞인 열은 혼합으로 표시합니다.</p>'+
    (nums.length>=2?'<section class="panel purpose-panel"><h2>두 숫자 열의 관계</h2><p>두 값이 함께 커지거나 작아지는 경향을 피어슨 상관계수로 확인합니다.</p>'+
      '<div class="purpose-options"><label>첫 번째 열 <select id="csv-x">'+options.join('')+'</select></label><label>두 번째 열 <select id="csv-y">'+options.slice(1).concat(options[0]).join('')+'</select></label>'+button('관계 분석','csv-pair','secondary')+'</div><div id="pair-result" role="status"></div></section>':'')+
    '<div class="section">'+button('데이터로 돌아가기','go-data','secondary')+'</div></div>';
}

function csvPair(d,i,j){
  if(i===j)return '서로 다른 열을 선택하세요.';
  let n=0,mx=0,my=0,xx=0,yy=0,xy=0;
  for(const row of d.rows){
    const x=csvNumber(row[i]),y=csvNumber(row[j]);
    if(x===null||y===null)continue;
    n++;
    const dx=x-mx,dy=y-my;
    mx+=dx/n;my+=dy/n;
    xx+=dx*(x-mx);yy+=dy*(y-my);xy+=dx*(y-my);
  }
  if(n<2)return '두 열에 모두 숫자가 있는 행이 2개 이상 필요합니다.';
  if(!xx||!yy)return '한 열의 값이 모두 같아 상관계수를 계산할 수 없습니다.';
  const r=xy/Math.sqrt(xx)/Math.sqrt(yy);
  if(!Number.isFinite(r+xx+yy))return '숫자 범위가 너무 큽니다. 단위를 조정해 주세요.';
  return '피어슨 상관계수 '+Math.max(-1,Math.min(1,r)).toFixed(4)+' · 두 값이 모두 있는 '+n.toLocaleString()+'행 기준';
}

function isTabularCalculable(d){
  return Boolean(d&&!d.sample&&d.cols?.length&&d.rows?.length);
}

async function readTextSlice(f,maxBytes=2*1024*1024){
  const blob=f.size>maxBytes&&typeof f.slice==='function'?f.slice(0,maxBytes):f;
  const truncated=f.size>maxBytes;
  if(typeof blob.arrayBuffer!=='function')return {text:await blob.text(),truncated};
  const bytes=await blob.arrayBuffer();
  try{return {text:new TextDecoder('utf-8',{fatal:true}).decode(bytes),truncated};}
  catch{return {text:new TextDecoder('euc-kr').decode(bytes),truncated};}
}

function extractHtmlTable(htmlText){
  try{
    const doc=new DOMParser().parseFromString(htmlText,'text/html');
    const tables=[...doc.querySelectorAll('table')];
    for(const t of tables){
      const trs=[...t.querySelectorAll('tr')].map(tr=>[...tr.querySelectorAll('th,td')].map(cell=>cell.textContent.replace(/\s+/g,' ').trim())).filter(r=>r.some(Boolean));
      if(trs.length>=2){
        const maxCols=Math.max(...trs.map(r=>r.length));
        const headerRow=trs[0].map((c,i)=>c||'열 '+(i+1));
        while(headerRow.length<maxCols)headerRow.push('열 '+(headerRow.length+1));
        const bodyRows=trs.slice(1).map(r=>{
          const copy=r.slice(0,maxCols);
          while(copy.length<maxCols)copy.push('');
          return copy;
        });
        return {cols:headerRow,rows:bodyRows};
      }
    }
    return {text:(doc.body?.textContent||'').replace(/\s+\n/g,'\n').trim()};
  }catch{
    return {text:htmlText};
  }
}

let readSequence=0;
async function acceptFile(f){
  const seq=++readSequence;
  if(!f)return;
  const ext=(f.name.includes('.')?f.name.split('.').pop():'').toLowerCase();
  if(!supportedExts.includes(ext)){
    toast('지원하지 않는 확장자입니다. CSV, HWPX, DOCX, PPTX, JSON, MD, HTML 등을 선택해 주세요.');
    return;
  }
  const d={file:f.name,name:f.name,ext,sample:false,size:formatBytes(f.size),cols:[],rows:[],tasks:[],truncated:false,textPreview:'',textLength:0,htmlTableExtracted:false};

  if(ext==='csv'){
    let res;
    try{res=await readTextSlice(f,2*1024*1024);}
    catch{if(seq===readSequence)toast('CSV를 읽을 수 없습니다. UTF-8 CSV로 저장해 주세요.');return;}
    if(seq!==readSequence)return;
    let raw=res.text.replace(/^\uFEFF/,'');
    if(res.truncated){
      const lastNl=raw.lastIndexOf('\n');
      if(lastNl>0)raw=raw.slice(0,lastNl);
      d.truncated=true;
    }
    try{
      const rows=parseCsv(raw);
      d.cols=rows.shift().map((name,i)=>name||'열 '+(i+1));
      d.rows=rows;
    }catch(e){toast(e.message);return;}
  }else if(ext==='json'||ext==='jsonl'){
    try{
      const res=await readTextSlice(f,2*1024*1024);
      if(seq!==readSequence)return;
      d.truncated=res.truncated;
      d.textLength=res.text.length;
      d.textPreview=res.text.slice(0,2400);
      let parsed=null;
      if(ext==='jsonl'){
        const lines=res.text.split(/\r?\n/).map(l=>l.trim()).filter(Boolean).slice(0,200);
        parsed=lines.map(l=>JSON.parse(l));
      }else if(!res.truncated){
        parsed=JSON.parse(res.text);
      }
      if(Array.isArray(parsed)&&parsed.length&&parsed[0]&&typeof parsed[0]==='object'&&!Array.isArray(parsed[0])){
        const keys=[...new Set(parsed.slice(0,50).flatMap(o=>Object.keys(o||{})))].slice(0,50);
        d.cols=keys;
        d.rows=parsed.slice(0,5000).map(o=>keys.map(k=>{
          const v=o?.[k];
          return v==null?'':typeof v==='object'?JSON.stringify(v):String(v);
        }));
      }
      d.tasks=d.cols.length?['predict','anomaly','cluster','text']:['text'];
    }catch{
      d.tasks=['text'];
    }
  }else if(ext==='html'||ext==='htm'){
    try{
      const res=await readTextSlice(f,2*1024*1024);
      if(seq!==readSequence)return;
      d.truncated=res.truncated;
      const extracted=extractHtmlTable(res.text);
      if(extracted.cols?.length){
        d.cols=extracted.cols;
        d.rows=extracted.rows;
        d.htmlTableExtracted=true;
        d.tasks=['predict','anomaly','cluster','classify','text'];
      }else{
        d.textLength=(extracted.text||'').length;
        d.textPreview=(extracted.text||'').slice(0,2400);
        d.tasks=['text'];
      }
    }catch{
      d.tasks=['text'];
    }
  }else if(['md','markdown','txt','xml'].includes(ext)){
    try{
      const res=await readTextSlice(f,512*1024);
      if(seq!==readSequence)return;
      d.truncated=res.truncated;
      d.textLength=res.text.length;
      d.textPreview=res.text.slice(0,2400);
    }catch{}
    d.tasks=['text'];
  }else if(['xlsx','xls'].includes(ext)){
    d.tasks=['predict','anomaly','cluster','forecast','classify'];
  }else if(['hwpx','hwp','docx','doc','pptx','ppt','pdf'].includes(ext)){
    d.tasks=['text'];
  }else if(['png','jpg','jpeg','webp'].includes(ext)){
    d.tasks=['image'];
  }else{
    d.tasks=['audio'];
  }

  setDataset(d);
  toast(d.htmlTableExtracted?'HTML 문서에서 표를 자동 추출했습니다. CSV로 다운로드할 수 있습니다.':'파일을 브라우저에서 선택했습니다. ('+d.size+')');
}

function attachFile(){
  const zone=document.querySelector('#dropzone');
  const input=document.querySelector('#local-file');
  if(!zone||!input)return;
  input.addEventListener('change',()=>acceptFile(input.files[0]));
  zone.addEventListener('dragover',e=>{e.preventDefault();zone.classList.add('dragover');});
  zone.addEventListener('dragleave',()=>zone.classList.remove('dragover'));
  zone.addEventListener('drop',e=>{e.preventDefault();zone.classList.remove('dragover');acceptFile(e.dataTransfer.files[0]);});
}

function exportCurrentReport(format){
  const d=state.dataset;
  if(!d)return;
  const rep=buildReportData(d);
  const total=rep.values.reduce((a,b)=>a+b,0)||1;
  const base=(d.name||d.file||'analysis_report').replace(/\.[^.]+$/,'').replace(/[^\w가-힣-]+/g,'_');

  if(format==='md'){
    const md=[
      '# '+rep.title,
      '',
      '- **대상 데이터**: '+(d.name||d.file),
      '- **분석 목적 / 모델**: '+rep.taskName+' / '+rep.m.name+' ('+rep.m.mode+')',
      '- **경량 버전 기준**: '+rep.m.versionNote,
      '',
      '## 1. 요약 표',
      '| 구분 | 분석 수치 | 구성비(%) | 핵심 코멘트 |',
      '| --- | ---: | ---: | --- |',
      ...rep.labels.map((l,i)=>'| '+l+' | '+rep.values[i].toLocaleString()+rep.unit+' | '+((rep.values[i]/total)*100).toFixed(1)+'% | '+rep.comments[i]+' |'),
      '',
      '## 2. 결과 해석',
      rep.interp,
      '',
      '## 3. 업무 활용 제안',
      rep.use
    ].join('\n');
    copyText(md,'보고서용 Markdown 요약을 클립보드에 복사했습니다.');
    return;
  }
  if(format==='csv'){
    const cols=['구분','분석 수치','단위','구성비(%)','보고서 코멘트'];
    const rows=rep.labels.map((l,i)=>[l,rep.values[i],rep.unit,((rep.values[i]/total)*100).toFixed(1),rep.comments[i]]);
    downloadFile(base+'_summary.csv',toCsvString(cols,rows),'text/csv;charset=utf-8');
    toast('보고서 요약표 CSV를 다운로드했습니다.');
    return;
  }
  if(format==='json'){
    const payload={
      schema_version:'easy-data-lake-extract-v1.1',
      generated_at:new Date().toISOString(),
      dataset:{name:d.name||d.file,file:d.file,ext:d.ext,rows:d.rows?.length||null,cols:d.cols||[]},
      case_reference:state.caseRef?{id:state.caseRef.id,org:state.caseRef.org,title:state.caseRef.title}:null,
      model:{id:rep.m.id,name:rep.m.name,type:rep.m.type,mode:rep.m.mode,version_note:rep.m.versionNote,learning:rep.m.learning},
      dashboard:{
        title:rep.title,
        task:rep.taskName,
        unit:rep.unit,
        items:rep.labels.map((l,i)=>({label:l,value:rep.values[i],share_pct:Number(((rep.values[i]/total)*100).toFixed(1)),comment:rep.comments[i]})),
        interpretation:rep.interp,
        action_guide:rep.use
      }
    };
    downloadFile(base+'_datalake.json',JSON.stringify(payload,null,2),'application/json;charset=utf-8');
    toast('데이터 레이크 적재용 표준 JSON을 다운로드했습니다.');
  }
}

document.addEventListener('click',e=>{
  const b=e.target.closest('[data-action]');if(!b||b.disabled)return;const a=b.dataset.action,id=b.dataset.id;
  switch(a){
    case 'choose-file':document.querySelector('#local-file')?.click();break;
    case 'sample':loadSample(id);break;
    case 'choose-purpose':
      if(!availableTasks(state.dataset).includes(id))break;
      state.task=id;
      state.model=taskDefs[id].models[0];
      state.result=false;
      render();
      focusOption('choose-purpose',id);
      break;
    case 'pick-model':
      if(!taskDefs[state.task]?.models.includes(id))break;
      state.model=id;
      state.result=false;
      render();
      focusOption('pick-model',id);
      break;
    case 'reset-data':readSequence++;go('home');break;
    case 'clear-data':
    case 'start-data':
      readSequence++;
      Object.assign(state,{dataset:null,caseRef:null,node:0,showSteps:false,task:null,model:null,preferredTask:null,result:false,suggestedOnly:false});
      go('home');
      break;
    case 'go-models':state.filter=state.model?(model(state.model).task.split('·')[0]):'예측';if(!categories.includes(state.filter))state.filter='전체';state.query='';state.suggestedOnly=false;go('models');break;
    case 'suggest-models':state.filter='전체';state.query='';state.suggestedOnly=Boolean(state.dataset);go('models');break;
    case 'toggle-suggestions':state.suggestedOnly=!state.suggestedOnly;state.filter='전체';state.query='';render();break;
    case 'set-category':state.filter=id;state.query='';document.querySelector('#model-search').value='';refreshModels();document.querySelector('[data-action="set-category"][data-id="'+id+'"]')?.focus({preventScroll:true});break;
    case 'select-model':selectModel(id);break;
    case 'resume':if(['data','results','stats'].includes(id))go(id);break;
    case 'go-data':go('data');break;
    case 'go-home':go('home');break;
    case 'go-workflow':go('workflow');break;
    case 'go-results':go('results');break;
    case 'go-cases':go('cases');break;
    case 'go-guide':go('guide');break;
    case 'set-case-filter':state.caseFilter=id;render();focusOption('set-case-filter',id);break;
    case 'run-case':openCase(id,true);break;
    case 'load-case-data':openCase(id,false);break;
    case 'set-guide-tab':state.guideTab=id;render();focusOption('set-guide-tab',id);break;
    case 'copy-guide-template':copyText(standardTemplates[state.guideTab]||standardTemplates.md,'표준 템플릿을 클립보드에 복사했습니다.');break;
    case 'download-guide-template':{
      const map={md:['team_standard_template.md','text/markdown;charset=utf-8'],json:['team_standard_template.json','application/json;charset=utf-8'],checklist:['ai_parsing_checklist_v1.1.txt','text/plain;charset=utf-8']};
      const [fname,mime]=map[state.guideTab]||map.md;
      downloadFile(fname,standardTemplates[state.guideTab]||standardTemplates.md,mime);
      toast(fname+' 파일을 다운로드했습니다.');
      break;
    }
    case 'export-html-csv':
      if(state.dataset?.htmlTableExtracted&&state.dataset.cols?.length){
        const base=(state.dataset.file||'html_table').replace(/\.[^.]+$/,'');
        downloadFile(base+'_extracted.csv',toCsvString(state.dataset.cols,state.dataset.rows),'text/csv;charset=utf-8');
        toast('HTML 표를 CSV로 추출해 다운로드했습니다.');
      }
      break;
    case 'export-report-md':exportCurrentReport('md');break;
    case 'export-report-csv':exportCurrentReport('csv');break;
    case 'export-report-json':exportCurrentReport('json');break;
    case 'clear-filter':state.filter='전체';state.query='';state.suggestedOnly=false;render();break;
    case 'pick-node':state.showSteps=true;state.node=Number(id);render();document.querySelector('[data-action="pick-node"][data-id="'+id+'"]')?.focus({preventScroll:true});break;
    case 'run-csv':
      if(isTabularCalculable(state.dataset)){
        state.dataset.stats=csvStats(state.dataset);
        go('stats');
      }
      break;
    case 'csv-pair':
      document.querySelector('#pair-result').textContent=csvPair(state.dataset,Number(document.querySelector('#csv-x').value),Number(document.querySelector('#csv-y').value));
      break;
    case 'demo-run':startPreview();break;
    case 'cancel-preview':render(true);break;
  }
});

document.addEventListener('input',e=>{if(e.target.id==='model-search'){state.query=e.target.value;state.filter='전체';refreshModels();}});
document.addEventListener('change',e=>{if(e.target.id==='analysis-task'){state.task=e.target.value;state.result=false;}if(e.target.dataset.setting){state.settings[e.target.dataset.setting]=e.target.value;render();}});

const dialog=document.querySelector('#help-dialog');
['side-help','top-help'].forEach(id=>document.getElementById(id).addEventListener('click',()=>dialog.showModal()));
['help-close','help-done'].forEach(id=>document.getElementById(id).addEventListener('click',()=>dialog.close()));

document.querySelector('#mobile-menu').addEventListener('click',()=>{
  const open=document.querySelector('#sidebar').classList.toggle('open');
  document.querySelector('#mobile-menu').setAttribute('aria-expanded',String(open));
  document.querySelector('#mobile-menu').setAttribute('aria-label',open?'메뉴 닫기':'메뉴 열기');
  if(open)document.querySelector('.brand').focus();
});

document.querySelectorAll('.nav-link,.brand').forEach(a=>a.addEventListener('click',e=>{
  if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  e.preventDefault();
  const dest=a.getAttribute('href').slice(1);
  if(!state.dataset&&['workflow','results'].includes(dest)){
    go('home');
    toast('파일 또는 사례집 데이터를 먼저 선택해 주세요.');
    return;
  }
  if(dest==='home')readSequence++;
  go(dest);
}));

document.addEventListener('click',e=>{
  if(!e.target.closest('#sidebar')&&!e.target.closest('#mobile-menu')&&document.querySelector('#sidebar').classList.contains('open'))closeNav();
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&document.querySelector('#sidebar').classList.contains('open')){
    closeNav();
    document.querySelector('#mobile-menu').focus();
  }
});

render();
