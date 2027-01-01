'use strict';
const content = document.querySelector('#content');
const pages = {
  home:'파일 분석',
  setup:'분석 설정',
  results:'분석 결과',
  stats:'기초 통계',
  cases:'범정부 사례',
  guide:'시연 한계 · 전처리 가이드',
  models:'AI 모델 목록'
};

const modelList = [
  {
    id:'auto',name:'자동 선정 (Auto)',group:'예측·분류',type:'자동 비교',
    easy:'파일 전체 열을 투입해 경량 모델(LightGBM·XGBoost·Random Forest·Ridge 등)을 자동 비교하고 최고 성능 모델을 채택합니다.',
    learning:'교차검증 기반 다중 경량 모델 자동 토너먼트',
    versions:['자동 최적 (경량 모델 비교 · 추천)']
  },
  {
    id:'lightgbm',name:'LightGBM',group:'예측·분류',type:'예측·분류',
    easy:'대용량·다열 표 데이터에서 빠르고 정확하게 예측·분류와 변수 중요도를 산출합니다.',
    learning:'리프 중심 트리 분할(Leaf-wise) 기반 경량 그레이디언트 부스팅',
    versions:['v4.5 (경량 · 추천)','v4.3 (안정)']
  },
  {
    id:'xgb',name:'XGBoost',group:'예측·분류',type:'예측·분류',
    easy:'복합 조건이 있는 표 데이터의 예측·분류에 적합합니다.',
    learning:'오차를 줄여가며 여러 결정트리를 순차 결합하는 지도학습',
    versions:['v2.1 (경량 hist · 추천)','v2.0 (안정)','v1.7 (레거시 호환)','v3.0 (최신)']
  },
  {
    id:'rf',name:'Random Forest',group:'예측·분류',type:'예측·분류',
    easy:'여러 변수를 고르게 반영해 안정적인 분류·예측 결과를 산출합니다.',
    learning:'다수의 결정트리를 병렬 학습해 다수결·평균으로 판단',
    versions:['scikit-learn 1.5 (추천)','scikit-learn 1.4 (안정)','scikit-learn 1.3 (호환)']
  },
  {
    id:'linear',name:'Linear Regression',group:'예측·분류',type:'수치 예측',
    easy:'입력 변수가 결과 수치에 미치는 영향도를 직관적으로 설명합니다.',
    learning:'입력 값과 결과 값의 선형 관계를 수식으로 추정',
    versions:['scikit-learn 1.5 (추천)','statsmodels 0.14 (통계 보고용)']
  },
  {
    id:'isolation',name:'Isolation Forest',group:'이상·그룹',type:'이상 탐지',
    easy:'정답 라벨 없이 평소와 다른 특이 기록을 분리해 검출합니다.',
    learning:'정상 분포에서 벗어난 관측치를 빠르게 격리하는 비지도학습',
    versions:['scikit-learn 1.5 (추천)','scikit-learn 1.4 (안정)']
  },
  {
    id:'kmeans',name:'K-Means',group:'이상·그룹',type:'그룹 분류',
    easy:'유사한 특성을 가진 설비나 항목을 지정된 수의 그룹으로 묶습니다.',
    learning:'수치 거리가 가까운 데이터끼리 K개 군집으로 분할하는 비지도학습',
    versions:['scikit-learn 1.5 · k-means++ (추천)','MiniBatch K-Means (대용량 경량)']
  },
  {
    id:'chronos',name:'Chronos',group:'추세',type:'추세 예측',
    easy:'사전학습된 시계열 모델로 과거 흐름 기반 향후 수치를 예측합니다.',
    learning:'대규모 시계열 데이터로 사전학습된 파운데이션 모델 추론',
    versions:['Chronos-Bolt Tiny (경량 · 추천)','Chronos-Bolt Mini','Chronos-T5 Small']
  },
  {
    id:'arima',name:'ARIMA',group:'추세',type:'추세 예측',
    easy:'월별·일별 과거 추세와 계절성을 바탕으로 다음 구간을 예측합니다.',
    learning:'과거 시계열의 자기상관과 차분 추세를 계산하는 통계 모델',
    versions:['statsmodels 0.14 (추천)','pmdarima Auto-ARIMA']
  },
  {
    id:'bert',name:'문서 분류 AI (BERT)',group:'문서',type:'문서 분류',
    easy:'민원·보고서를 주제별로 자동 분류하고 검색용으로 구조화합니다.',
    learning:'문장 문맥을 양방향으로 이해하는 사전학습 언어모델',
    versions:['KoELECTRA-Small v3 (경량 · 추천)','KLUE-BERT Base','KLUE-RoBERTa Base']
  },
  {
    id:'bart',name:'문서 요약 AI (BART)',group:'문서',type:'문서 요약',
    easy:'긴 보고서와 회의록에서 핵심 결정 사항과 일정을 요약합니다.',
    learning:'원문을 인코딩해 핵심 문장을 생성하는 사전학습 요약 모델',
    versions:['KoBART v2 (경량 · 추천)','KoBART-Summary v1']
  },
  {
    id:'yolo',name:'객체 탐지 AI (YOLO)',group:'사진·음성',type:'사진 분석',
    easy:'현장 사진에서 결함이나 안전장비의 위치와 수량을 검출합니다.',
    learning:'이미지 내 객체의 위치와 클래스를 단일 단계로 탐지하는 비전 모델',
    versions:['YOLO11n (경량 · 추천)','YOLOv8n (안정)','YOLOv8s (고정밀)']
  },
  {
    id:'vit',name:'사진 분류 AI (ViT)',group:'사진·음성',type:'사진 분석',
    easy:'현장 사진의 정상·점검 필요 상태를 이미지 단위로 분류합니다.',
    learning:'이미지 패치 전체의 특징을 비교해 상태를 분류하는 비전 트랜스포머',
    versions:['ViT-Tiny (경량 · 추천)','ViT-Base Patch16','ConvNeXt-Tiny']
  },
  {
    id:'whisper',name:'음성 변환 AI (Whisper)',group:'사진·음성',type:'음성 변환',
    easy:'회의 및 인터뷰 녹음 파일을 시간대별 텍스트 회의록으로 변환합니다.',
    learning:'음성 신호를 다국어 텍스트로 전사하는 사전학습 음성인식 모델',
    versions:['Whisper-Small (경량 · 추천)','Whisper-Medium','Whisper-Large-v3-Turbo']
  }
];

const sampleDefs = [
  {
    id:'maintenance',name:'설비 정비 이력',chip:'설비 점검 우선순위',file:'sample_maintenance.csv',ext:'csv',sample:true,
    cols:['설비 구분','가동시간(h)','정비횟수','고장 여부'],
    rows:Array.from({length:40},(_,i)=>[['펌프','모터','밸브'][i%3],String(1200+i*37),String(i*3%7),i%7===0?'고장':'정상']),
    tasks:['classify','cluster','anomaly'],defaultTask:'classify'
  },
  {
    id:'volume',name:'월별 입출하 이력',chip:'월별 출하량 예측',file:'sample_monthly_volume.csv',ext:'csv',sample:true,
    cols:['월','입고량','출고량','기말재고량'],
    rows:Array.from({length:36},(_,i)=>[String(2023+Math.floor(i/12))+'-'+String(i%12+1).padStart(2,'0'),String(9500+i*78+(i*97%1500)),String(9000+i*62+(i*67%1100)),String(38000+i*180+(i*91%750))]),
    tasks:['forecast','predict','anomaly'],defaultTask:'forecast'
  },
  {
    id:'operation',name:'설비 운전 데이터',chip:'운전 이상 찾기',file:'sample_operation.csv',ext:'csv',sample:true,
    cols:['일자','온도(°C)','압력(bar)','유량(m³/h)','전력(kWh)'],
    rows:Array.from({length:48},(_,i)=>['2026-01-'+String(i%28+1).padStart(2,'0')+' '+String(Math.floor(i/28)*12).padStart(2,'0')+':00',(54+(i*7%19)*.6).toFixed(1),(3.2+(i*5%13)*.11).toFixed(2),(110+(i*11%31)).toFixed(1),(75+(i*13%37)*.4).toFixed(1)]),
    tasks:['anomaly','predict','cluster'],defaultTask:'anomaly'
  }
];

/* 공공기관 실제 사례 8건 + 우리 팀 2건 — "넣은 데이터(파일·원본) → 중간 처리 → 얻은 결과" */
const publicCases = [
  {
    id:'kogas-demand',
    category:'에너지·설비',badge:'public',org:'한국가스공사',aiLabel:'추세 예측 AI',
    sourceUrl:'https://www.techmarket.kr/ai/aiBestList.do',sourceLabel:'기술마켓 우수사례',
    title:'천연가스 배관망 수요·송출량 예측',
    inputText:'배관망 일별 기온·송출량·압력 이력',
    outputText:'피크 송출 구간 사전 예측 → 배관망 운영 최적화',
    task:'forecast',modelId:'chronos',
    customDataset:{
      id:'kogas-data',name:'천연가스 배관망 운영 이력 (시연 샘플)',file:'kogas_pipeline_demand.csv',ext:'csv',sample:true,
      cols:['기준월','평균기온(°C)','배관압력(MPa)','송출량(만톤)'],
      rows:[
        ['2025-11','9.4','6.2','312'],
        ['2025-12','1.8','6.5','428'],
        ['2026-01','-2.1','6.8','465'],
        ['2026-02','0.5','6.6','430']
      ],
      tasks:['forecast','predict']
    },
    processSteps:[
      ['시계열 정렬·변수 추출','기준월, 평균기온, 배관압력, 송출량 4개 열을 시간순으로 정리'],
      ['계절·기온 패턴 학습','동절기 기온 하락과 송출량 급증 패턴을 시계열 모델로 예측'],
      ['피크 구간 도출','향후 3개월 예상 송출량과 피크 시점을 보고서 차트로 출력']
    ],
    resultOverride:{
      title:'배관망 예상 송출량 추이 (시연 예시)',
      labels:['현재','1개월 후','2개월 후','3개월 후'],values:[410,455,480,390],unit:'만톤',
      kpi1:['참고 기관','한국가스공사','시연용 가상 수치'],
      kpi2:['예상 피크','2개월 후 · 480만톤','현재 대비 +17.1%'],
      oneLine:'2개월 후 송출량이 480만톤으로 정점을 기록할 전망입니다. 기온 급강하 구간에 맞춰 배관 압력과 예비 물량을 선제 조정할 수 있습니다.'
    }
  },
  {
    id:'kepco-equip',
    category:'에너지·설비',badge:'public',org:'한국전력공사',aiLabel:'XGBoost · 열화상 AI',
    sourceUrl:'https://www.electimes.com/news/articleView.html?idxno=372167',sourceLabel:'도입 보도 원문',
    title:'노후 배전설비 고장 예측 및 교체 우선순위',
    inputText:'설비 사용연수·정비이력 표 + 열화상 판독값',
    outputText:'교체 시점·투자 우선순위 도출, 진단 효율 향상',
    task:'classify',modelId:'xgb',
    customDataset:{
      id:'kepco-equip-data',name:'배전설비 진단 이력 (시연 샘플)',file:'kepco_distribution_diag.csv',ext:'csv',sample:true,
      cols:['설비ID','사용연수','열화상최고(°C)','판정등급'],
      rows:[
        ['TR-104','19년','84.2','주의'],
        ['TR-211','24년','96.5','긴급'],
        ['TR-308','8년','51.0','정상'],
        ['TR-415','22년','91.8','긴급']
      ],
      tasks:['classify','predict']
    },
    processSteps:[
      ['이력·열화상 결합','설비 사용연수·정비이력 표와 열화상 최고온도 수치를 통합'],
      ['고장 위험도 분류','XGBoost로 노후도·과열 조합의 고장 가능성을 점수화'],
      ['교체 우선순위화','긴급 교체·추적 관찰·정상 3단계로 나누어 투자 순위 산출']
    ],
    resultOverride:{
      title:'노후 설비 교체 우선순위 (시연 예시)',
      labels:['긴급 교체','추적 관찰','정상 유지'],values:[9,18,53],unit:'대',
      kpi1:['참고 기관','한국전력공사','전체 80대 시연 기준'],
      kpi2:['긴급 교체 대상','9대 (11.3%)','고온·장기노후 중첩 설비'],
      oneLine:'80대 중 20년 이상 노후와 열화상 과열이 겹친 9대를 우선 교체 대상으로 선별했습니다.'
    }
  },
  {
    id:'kwater-rag',
    category:'문서·행정',badge:'gov',org:'한국수자원공사',aiLabel:'사내망 RAG · AI-OCR',
    sourceUrl:'https://www.electimes.com/news/articleView.html?idxno=350747',sourceLabel:'구축 사례 원문',
    title:'사규·업무기준 HWP/PDF 출처 기반 검색',
    inputText:'사규집·업무기준·게시판 (HWP, PDF)',
    outputText:'원문 출처 링크 포함 업무 검색 (2개월 3.6만 건 활용)',
    task:'text',modelId:'bert',
    customDataset:{
      id:'kwater-rag-data',name:'사규·업무기준 문서 (시연 샘플)',file:'kwater_rules_2026.hwpx',ext:'hwpx',sample:true,
      textPreview:'[문서명] 시설물 안전점검 업무기준 (2026년 현행)\n[제12조 정기점검 주기] 1종 시설물은 반기 1회 이상 정밀점검을 실시한다.\n[제14조 결과보고] 점검 완료 후 15일 이내 안전관리부서에 제출한다.',
      textLength:14200,
      cols:[],rows:[],
      tasks:['text']
    },
    processSteps:[
      ['AI-OCR·구조화 파싱','HWP·PDF 사규에서 조항 제목과 표를 깨짐 없이 텍스트로 추출'],
      ['현행 기준 인덱싱','조항별 문단과 원문 링크·시행일 메타데이터를 RAG DB에 적재'],
      ['출처 기반 응답','직원 질문에 맞는 조항만 검색해 원문 링크와 함께 답변 생성']
    ],
    resultOverride:{
      title:'사내 문서 유형별 검색 활용 비중 (시연 예시)',
      labels:['사규·규정','업무기준','설비매뉴얼'],values:[48,32,20],unit:'%',
      kpi1:['참고 기관','한국수자원공사','사내망 RAG 도입 사례'],
      kpi2:['최다 검색 문서','사규·규정 (48%)','원문 출처 링크 함께 제시'],
      oneLine:'현행 사규와 업무기준을 조항 단위로 구조화해 직원 질의 시 근거 조항과 원문 링크를 바로 제시합니다.'
    }
  },
  {
    id:'khnp-eng',
    category:'문서·행정',badge:'gov',org:'한국수력원자력',aiLabel:'생성형 AI',
    sourceUrl:'https://www.techmarket.kr/ai/aiBestList.do',sourceLabel:'기술마켓 우수사례',
    title:'엔지니어링 기술문서 통합 검토 지원',
    inputText:'원전 설비 설계·점검 기술문서 (PDF, DOCX)',
    outputText:'기술 기준 대조·요약 자동화로 안전성 검토 지원',
    task:'text',modelId:'bart',
    customDataset:{
      id:'khnp-data',name:'엔지니어링 기술검토 문서 (시연 샘플)',file:'khnp_engineering_spec.pdf',ext:'pdf',sample:true,
      textPreview:'[기술검토서] 계통 밸브 교체 사양 검토\n- 적용 기준: 압력등급 Class 600 이상, 내진등급 1등급\n- 과거 이력: 2024년 동일 모델 패킹 마모 사례 2건 확인\n- 검토 의견: 교체 전 시트 누설 시험 항목 필수 포함',
      textLength:28500,
      cols:[],rows:[],
      tasks:['text']
    },
    processSteps:[
      ['기술문서 정제','방대한 설계·정비 이력 문서에서 설비 사양과 과거 결함 항목 분리'],
      ['유사 사례 대조','생성형 AI가 신규 검토서와 과거 유사 기술문서를 자동 비교'],
      ['검토 요약 생성','누락된 시험 기준과 과거 결함 이력을 체크리스트로 요약 출력']
    ],
    resultOverride:{
      title:'기술문서 AI 지원 업무 비중 (시연 예시)',
      labels:['과거이력 조회','사양 기준 대조','검토서 초안요약'],values:[44,35,21],unit:'%',
      kpi1:['참고 기관','한국수력원자력','엔지니어링 통합지원 사례'],
      kpi2:['핵심 활용','과거이력 조회 (44%)','기술 기준 누락 사전 방지'],
      oneLine:'과거 설비 이력과 설계 사양을 자동 대조해 엔지니어의 검토 누락을 줄이고 문서 작성 시간을 단축합니다.'
    }
  },
  {
    id:'keco-doc',
    category:'문서·행정',badge:'gov',org:'한국환경공단',aiLabel:'서류 판독 AI',
    sourceUrl:'https://www.techmarket.kr/ai/aiBestList.do',sourceLabel:'기술마켓 우수사례',
    title:'폐기물 인·허가 서류 자동 판독 및 입력',
    inputText:'비정형 인·허가 신청서·증빙 서류 (PDF, 스캔)',
    outputText:'핵심 항목 자동 추출 및 업무 시스템 입력 자동화',
    task:'text',modelId:'bert',
    customDataset:{
      id:'keco-data',name:'인·허가 신청 서류 (시연 샘플)',file:'keco_permit_scan.pdf',ext:'pdf',sample:true,
      cols:['서류번호','업체명','폐기물코드','허가용량(톤)','판독상태'],
      rows:[
        ['P-2026-01','(주)그린환경','51-03-01','120','자동입력 완료'],
        ['P-2026-02','한빛자원','51-04-02','85','자동입력 완료'],
        ['P-2026-03','서해처리','51-03-01','210','담당자 확인']
      ],
      tasks:['text']
    },
    processSteps:[
      ['문서 레이아웃 인식','스캔된 인·허가 서류에서 업체명·코드·용량 위치 자동 탐지'],
      ['항목 추출·검증','추출한 숫자와 코드 형식을 기준 테이블과 자동 대조'],
      ['시스템 자동 입력','정상 건은 바로 등록하고 불확실한 건만 담당자 확인으로 분리']
    ],
    resultOverride:{
      title:'인·허가 서류 자동 처리 현황 (시연 예시)',
      labels:['자동입력 완료','담당자 재확인','서류 보완요청'],values:[78,15,7],unit:'%',
      kpi1:['참고 기관','한국환경공단','서류 판독·자동 입력 사례'],
      kpi2:['자동 처리율','78%','반복 수기 입력 대폭 감소'],
      oneLine:'전체 서류의 78%를 자동 판독해 시스템에 입력하고, 필기·스캔이 흐린 15%만 담당자가 검토합니다.'
    }
  },
  {
    id:'kepco-care',
    category:'안전·영상',badge:'public',org:'한국전력공사',aiLabel:'이상 탐지 AI',
    sourceUrl:'https://krila.re.kr/report/best_form.php?idx=5649&',sourceLabel:'정책우수사례 원문',
    title:'전력·통신·수도 패턴 기반 1인가구 이상 감지',
    inputText:'시간대별 전력·통신·수도 사용 계측표 (CSV)',
    outputText:'평소와 다른 급감 패턴 감지 → 안부 확인 알림',
    task:'anomaly',modelId:'isolation',
    customDataset:{
      id:'kepco-care-data',name:'생활 계측 패턴 (시연 샘플)',file:'kepco_life_pattern.csv',ext:'csv',sample:true,
      cols:['가구ID','일전력(kWh)','통신활동','수도사용(L)','패턴상태'],
      rows:[
        ['H-1021','4.2','정상','145','정상'],
        ['H-1048','0.3','48시간 없음','0','이상 감지'],
        ['H-1093','3.8','정상','120','정상']
      ],
      tasks:['anomaly']
    },
    processSteps:[
      ['다종 계측 결합','전력·통신·수도 3종 사용량을 가구별 시간 단위로 결합'],
      ['평소 패턴 대비 분석','비지도 이상탐지 모델로 평소 대비 급감·무활동 구간 포착'],
      ['우선 확인 알림','위험 신호 가구만 복지 담당자에게 자동 알림 발송']
    ],
    resultOverride:{
      title:'계측 패턴 상태 분류 결과 (시연 예시)',
      labels:['정상 활동','관심 관찰','이상 알림'],values:[86,10,4],unit:'%',
      kpi1:['참고 기관','한국전력공사','1인가구 안부 확인 사례'],
      kpi2:['이상 감지','4% 집중 확인','불필요한 전수 전화 절감'],
      oneLine:'장비 설치 없이 전력·통신·수도 패턴 변화만으로 이상 징후 4%를 선별해 복지 담당자에게 알립니다.'
    }
  },
  {
    id:'ex-road',
    category:'안전·영상',badge:'public',org:'한국도로공사',aiLabel:'비전 AI · LiDAR',
    sourceUrl:'https://aihub.techmarket.kr/83459',sourceLabel:'SOC 우수사례 원문',
    title:'주행 영상·LiDAR 기반 도로 파손 사전 탐지',
    inputText:'순찰 차량 주행 영상 + LiDAR 센서 데이터',
    outputText:'도로 균열·포트홀 자동 검출 및 보수 우선순위 도출',
    task:'image',modelId:'yolo',
    customDataset:{
      id:'ex-road-data',name:'도로 점검 영상 목록 (시연 샘플)',file:'ex_highway_frames.png',ext:'png',sample:true,
      cols:['구간','촬영시각','검출유형','위험등급'],
      rows:[
        ['경부선 142km','09:12','포트홀','즉시 보수'],
        ['경부선 148km','09:18','표면 균열','관찰'],
        ['경부선 153km','09:24','정상 노면','정상']
      ],
      tasks:['image']
    },
    processSteps:[
      ['영상 프레임 추출','순찰 차량 주행 영상과 LiDAR 깊이 정보를 위치좌표와 매칭'],
      ['결함 객체 탐지','YOLO 비전 모델로 포트홀·균열 위치와 크기를 자동 판독'],
      ['보수 우선순위화','즉시 보수·관찰·정상으로 분류해 현장 보수팀에 전달']
    ],
    resultOverride:{
      title:'구간별 도로 상태 자동 판독 (시연 예시)',
      labels:['정상 구간','관찰 필요','즉시 보수'],values:[79,15,6],unit:'%',
      kpi1:['참고 기관','한국도로공사','영상·LiDAR 사전 탐지 사례'],
      kpi2:['즉시 보수','6% 자동 검출','육안 점검 누락 최소화'],
      oneLine:'주행 영상에서 즉시 보수가 필요한 포트홀 6% 구간을 자동 검출해 보수 우선순위를 제공합니다.'
    }
  },
  {
    id:'iiac-ops',
    category:'안전·영상',badge:'public',org:'인천국제공항공사',aiLabel:'머신러닝 · 관제 AI',
    sourceUrl:'https://aihub.techmarket.kr/83459',sourceLabel:'SOC 우수사례 원문',
    title:'공항 혼잡도 실시간 예측 및 셔틀 통합안전관제',
    inputText:'구역별 센서 계측 · 셔틀트레인 운행 관제 데이터',
    outputText:'시간대별 혼잡도 사전 예측 및 운행 이상 조기 경보',
    task:'predict',modelId:'xgb',
    customDataset:{
      id:'iiac-data',name:'터미널 혼잡·관제 이력 (시연 샘플)',file:'iiac_terminal_sensor.csv',ext:'csv',sample:true,
      cols:['시간대','출국장구역','대기인원(명)','예상대기(분)'],
      rows:[
        ['07:00','제1터미널 3번','410','18분'],
        ['08:00','제1터미널 3번','680','31분'],
        ['09:00','제1터미널 3번','520','22분']
      ],
      tasks:['predict','anomaly']
    },
    processSteps:[
      ['센서·운항 연계','출국장 인원 센서와 항공편 출발 스케줄을 시간대별로 결합'],
      ['혼잡도 예측','머신러닝 모델로 1~3시간 뒤 구역별 대기 인원과 시간 예측'],
      ['인력·안전 배치','혼잡 집중 시간대에 보안검색 인력을 선제 배치']
    ],
    resultOverride:{
      title:'시간대별 예상 대기 시간 (시연 예시)',
      labels:['07시','08시(피크)','09시','10시'],values:[18,31,22,14],unit:'분',
      kpi1:['참고 기관','인천국제공항공사','혼잡도 예측·관제 사례'],
      kpi2:['혼잡 피크','08시 · 31분','인력 선제 배치 기준'],
      oneLine:'08시 출국장 대기 시간이 31분으로 정점에 달할 것으로 예측되어 07시 30분부터 인력 분산이 가능합니다.'
    }
  },
  {
    id:'team-maint',
    category:'우리 팀',badge:'team',org:'우리 팀 샘플',aiLabel:'XGBoost',
    title:'정비 이력으로 먼저 점검할 설비 뽑기',
    inputText:'설비 가동시간·정비횟수·고장 이력 40건',
    outputText:'우선 점검 11건 자동 선별 + 보고서용 요약표 생성',
    task:'classify',modelId:'xgb',sampleId:'maintenance'
  },
  {
    id:'team-forecast',
    category:'우리 팀',badge:'team',org:'우리 팀 샘플',aiLabel:'추세 예측 AI',
    title:'월별 입출하 이력으로 다음 3개월 물량 예측',
    inputText:'36개월 입고·출고·재고 이력 (CSV)',
    outputText:'2개월 후 11,400배럴 피크 예측 → 재고·입고 일정 선제 검토',
    task:'forecast',modelId:'chronos',sampleId:'volume'
  }
];

const taskDefs = {
  comprehensive:{label:'전체 한눈에 보기',sub:'핵심 패턴·특이점·요약을 한 번에 정리',models:['auto','lightgbm','xgb','rf']},
  classify:{label:'등급 · 유형 나누기',sub:'데이터를 기준별 그룹이나 등급으로 분류',models:['auto','lightgbm','xgb','rf']},
  forecast:{label:'앞으로의 흐름 예측',sub:'과거 추세를 바탕으로 다음 기간 전망',models:['auto','arima','chronos']},
  anomaly:{label:'이상한 값 찾기',sub:'평소와 크게 다른 특이 항목 골라내기',models:['auto','isolation','kmeans']},
  predict:{label:'값 예측 · 원인 찾기',sub:'원하는 수치 예측과 핵심 영향 요인 분석',models:['auto','lightgbm','xgb','rf','linear']},
  cluster:{label:'비슷한 것끼리 묶기',sub:'성격이 비슷한 항목을 자동으로 그룹화',models:['auto','kmeans']},
  text:{label:'문서 정리 · 요약',sub:'문서 핵심 요약과 표·Q&A 자동 정리',models:['bert','bart']},
  image:{label:'사진 확인 · 분류',sub:'정상·확인 필요 사진 자동 구분',models:['yolo','vit']},
  audio:{label:'음성 회의록 정리',sub:'녹음 파일의 대화 내용 텍스트 정리',models:['whisper']}
};

const templates = {
  md:`---
제목: 2026년 1분기 설비 점검 요약 보고
부서: 혁신처 데이터팀
작성일: 2026-03-15
---

# 1. 핵심 결과
| 구분 | 건수 | 비중 |
| --- | ---: | ---: |
| 우선 점검 | 11건 | 27.5% |
| 관찰 필요 | 16건 | 40.0% |
| 정기 점검 | 13건 | 32.5% |

# 2. 후속 조치
- 가동시간 2,000시간 이상·정비 2회 이하 설비 11건 우선 확인`,
  json:`{
  "title": "2026년 1분기 설비 점검 요약 보고",
  "department": "혁신처 데이터팀",
  "date": "2026-03-15",
  "summary": "전체 40건 중 우선 점검 11건(27.5%)을 먼저 확인합니다.",
  "items": [
    { "label": "우선 점검", "count": 11, "share_pct": 27.5 },
    { "label": "관찰 필요", "count": 16, "share_pct": 40.0 },
    { "label": "정기 점검", "count": 13, "share_pct": 32.5 }
  ]
}`
};

const supportedExts = [
  'csv','xlsx','xls','json','jsonl',
  'md','markdown','txt','html','htm','xml',
  'hwpx','hwp','docx','doc','pptx','ppt','pdf',
  'png','jpg','jpeg','webp','wav','mp3','m4a'
];

const apiBase = (() => {
  try {
    const p = new URLSearchParams(location.search).get('api');
    return p ? p.replace(/\/+$/, '') : '';
  } catch { return ''; }
})();

const backendStatus = {
  checked:false,
  online:false,
  llmEnabled:false,
  accessCodeRequired:false,
  libraries:{}
};

let savedAccessCode = '';
try { savedAccessCode = sessionStorage.getItem('eda_team_code') || ''; } catch {}

let state = {
  dataset:null,
  caseRef:null,
  task:null,
  model:null,
  targetCol:null,
  prompt:'',
  refinedPrompt:'',
  refinedTechSpec:'',
  refinedMode:'',
  refinedReplacements:[],
  promptChat:[],
  refiningPrompt:false,
  followupInput:'',
  followupRefined:'',
  followupTechSpec:'',
  followupReplacements:[],
  followupReply:'',
  refiningFollowup:false,
  queryHistory:[],
  accessCode:savedAccessCode,
  apiResult:null,
  apiDoc:null,
  stdTab:'md',
  result:false,
  showAllModels:false,
  caseFilter:'전체',
  guideTab:'md',
  modelFilter:'전체',
  modelVersions:{},
  query:''
};

function updateEnvBadge(){
  const el=document.querySelector('#env-badge');
  if(!el)return;
  if(backendStatus.online){
    el.classList.add('cloud');
    el.innerHTML='<span class="status-dot"></span> '+(backendStatus.llmEnabled?'Cloud Run Python ML · Gemini':'Cloud Run Python ML');
  }else{
    el.classList.remove('cloud');
    el.innerHTML='<span class="status-dot"></span> 로컬 브라우저 연산';
  }
}

async function checkBackend(){
  if(location.protocol==='file:'){backendStatus.checked=true;updateEnvBadge();return;}
  try{
    const ctrl=new AbortController();
    const tid=setTimeout(()=>ctrl.abort(),12000);
    const res=await fetch(apiBase+'/api/health',{signal:ctrl.signal});
    clearTimeout(tid);
    if(res.ok){
      const data=await res.json();
      if(data&&data.status==='ok'){
        backendStatus.online=true;
        backendStatus.llmEnabled=Boolean(data.llm_enabled);
        backendStatus.accessCodeRequired=Boolean(data.access_code_required);
        backendStatus.libraries=data.libraries||{};
      }
    }
  }catch{}
  backendStatus.checked=true;
  updateEnvBadge();
  if(getPage()==='setup')render();
}

const esc = x => String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const getModel = id => modelList.find(m=>m.id===id) || modelList[0];
const getModelVersion = id => {
  const m = getModel(id);
  const saved = state.modelVersions?.[m.id];
  return saved && m.versions.includes(saved) ? saved : m.versions[0];
};
const palette = ['#2580f7','#1b3c7c','#5ba4ff','#0ea5e9','#64748b'];

const taskIcons = {
  comprehensive:'<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="6" height="6" rx="1.5"/><rect x="11" y="3" width="6" height="6" rx="1.5"/><rect x="3" y="11" width="6" height="6" rx="1.5"/><path d="M11 14h6"/><path d="M14 11v6"/></svg>',
  classify:'<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h12"/><path d="M4 10h9"/><path d="M4 15h6"/><path d="m14 13 2 2 3-3"/></svg>',
  forecast:'<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 15h14"/><path d="m4 12 4-4 3 3 5-6"/><path d="M13 5h3v3"/></svg>',
  anomaly:'<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3 2.5 16h15L10 3z"/><path d="M10 8v3.5"/><circle cx="10" cy="14" r=".7" fill="currentColor" stroke="none"/></svg>',
  predict:'<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="10" width="3.2" height="6" rx="1"/><rect x="8.4" y="6" width="3.2" height="10" rx="1"/><rect x="13.8" y="3.5" width="3.2" height="12.5" rx="1"/></svg>',
  cluster:'<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="6" cy="7" r="2.5"/><circle cx="14" cy="6" r="2"/><circle cx="12.5" cy="14" r="3"/></svg>',
  text:'<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="12" height="14" rx="2"/><path d="M7 7h6"/><path d="M7 10.5h6"/><path d="M7 14h4"/></svg>',
  image:'<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="14" height="12" rx="2"/><circle cx="7.5" cy="8.5" r="1.2"/><path d="m17 13-3.5-3.5L7 16"/></svg>',
  audio:'<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 9v2"/><path d="M7 6v8"/><path d="M10 4v12"/><path d="M13 6v8"/><path d="M16 9v2"/></svg>'
};

function formatBytes(bytes){
  if(!Number.isFinite(bytes)||bytes<0)return '';
  if(bytes<1024)return bytes+' B';
  if(bytes<1024*1024)return (bytes/1024).toFixed(1)+' KB';
  return (bytes/(1024*1024)).toFixed(1)+' MB';
}

function availableTasks(d){
  if(!d)return [];
  if(d.separateTables)return ['comprehensive'];
  if(d.sample){
    if(d.cols?.length&&!d.tasks.includes('comprehensive'))return ['comprehensive',...d.tasks];
    return d.tasks;
  }
  if(['csv','xlsx','xls'].includes(d.ext)||(d.cols?.length&&['json','jsonl','html','htm'].includes(d.ext))){
    if(d.rows?.length&&!d.rows.some(r=>r.some(v=>csvNumber(v)!==null)))return ['text'];
    if(d.cols?.some(c=>/날짜|월|일자|date|time/i.test(c)))return ['comprehensive','forecast','predict','anomaly','classify','cluster'];
    return ['comprehensive','classify','predict','anomaly','cluster'];
  }
  return d.tasks?.length?d.tasks:['text'];
}

function stepsBar(step){
  const list=[['home','1','파일 선택'],['setup','2','분석 설정'],['results','3','결과 확인']];
  const idx={home:0,setup:1,results:2,stats:2}[step]??0;
  return '<div class="steps" aria-label="진행 단계">'+list.map(([id,n,label],i)=>{
    const cls=i===idx?'active':i<idx?'done':'';
    const clickable=(id==='home')||(id==='setup'&&state.dataset)||(id==='results'&&state.result);
    const mark=i<idx?'✓':n;
    const inner='<i>'+mark+'</i>'+label+(i===idx?'<span class="req-star">*</span>':'');
    return (clickable&&i!==idx?'<a class="step-pill '+cls+'" href="#'+id+'">'+inner+'</a>':'<span class="step-pill '+cls+'">'+inner+'</span>')+(i<2?'<span class="step-sep">›</span>':'');
  }).join('')+'</div>';
}

/* 1. 첫 화면 — FabriX 스타일 파일 업로드 */
function homeView(){
  const resume=state.dataset
    ? '<div class="resume-strip"><strong>선택된 파일: '+esc(state.dataset.name||state.dataset.file)+'</strong><div class="actions"><button type="button" class="primary-button" style="min-height:34px;padding:6px 14px;font-size:13px" data-action="go" data-id="'+(state.result?'results':'setup')+'">이어서 보기</button><button type="button" class="text-button" data-action="clear-data">초기화</button></div></div>'
    : '';
  return stepsBar('home')+
    '<div class="hero-home">'+
      '<div class="page-head"><div><h1>데이터 분석 · 문서 구조화</h1><p>분석할 파일을 업로드하십시오.</p></div></div>'+
      resume+
      '<div id="dropzone" class="dropzone">'+
        '<div class="drop-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M4 17v2a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-2"/></svg></div>'+
        '<strong>파일을 끌어다 놓으세요</strong>'+
        '<p class="sub">CSV · Excel(XLSX) · HWPX · DOCX · HTML · JSON · MD · TXT · PDF · 이미지 · 음성</p>'+
        '<button type="button" class="primary-button big" data-action="choose-file">파일 선택</button>'+
        '<input type="file" id="local-file" class="file-input" multiple accept="'+supportedExts.map(e=>'.'+e).join(',')+'" aria-label="파일 선택" tabindex="-1">'+
      '</div>'+
      '<div class="guide-link-strip">'+
        '<span>공개 데이터 전용 · 표·문서 다중 파일 업로드 지원 (최대 15MB · 표 15,000행 학습)</span>'+
        '<button type="button" class="text-button" data-action="go" data-id="guide">시연 한계 · 전처리 가이드 →</button>'+
      '</div>'+
    '</div>';
}

function fileKind(d){
  if(['png','jpg','jpeg','webp','wav','mp3','m4a'].includes(d.ext))return {label:'사진·음성형',cls:'doc'};
  if(d.cols?.length&&d.rows?.some(r=>r.some(v=>csvNumber(v)!==null)))return {label:'수치표형 · 예측/분류',cls:''};
  if(['csv','xlsx','xls'].includes(d.ext))return {label:'수치표형 · 예측/분류',cls:''};
  return {label:'문서형 · 검색/요약',cls:'doc'};
}

function refineHelpTipHtml(){
  return '<span class="help-tip-wrap">'+
    '<button type="button" class="help-tip-btn" data-action="toggle-help-tip" aria-label="AI 다듬기 설명 보기">?</button>'+
    '<span class="help-tip-pop" role="tooltip"><strong>AI 다듬기가 필요한 이유</strong>짧거나 모호하게 적은 요청을 파일의 실제 항목에 맞춰 AI가 알기 쉽게 정리해 줍니다. 요청이 구체적일수록 분석 정확도가 높아집니다.</span>'+
  '</span>';
}

function fileListFoldHtml(d){
  const list=d?.sourceFiles;
  if(!Array.isArray(list)||list.length<=1)return '';
  const incCount=list.filter(f=>f.included!==false).length;
  return '<details class="file-list-fold">'+
    '<summary>선택된 파일 '+list.length+'개 보기'+(incCount<list.length?' ('+incCount+'개 반영)':'')+'</summary>'+
    '<ul class="file-list-ul">'+list.map(f=>
      '<li class="file-list-item'+(f.included===false?' excluded':'')+'" title="'+esc(f.name)+(f.note?' — '+esc(f.note):'')+'">'+
        '<span class="fl-name">'+esc(f.name)+'</span>'+
        (f.size?'<span class="fl-meta">'+esc(f.size)+'</span>':'')+
        (f.included===false?'<span class="fl-tag">미반영</span>':'')+
      '</li>'
    ).join('')+'</ul>'+
  '</details>';
}

function detectCleanTabularForStarters(d){
  let cols=(d.cols||[]).map(c=>String(c||'').trim());
  let rows=d.rows||[];
  const isGeneric=c=>!c||/^열\s*\d+$|^unnamed/i.test(c);
  if(cols.length>=2&&cols.filter(isGeneric).length>=Math.ceil(cols.length*0.45)&&rows.length>=2){
    let bestIdx=-1,bestScore=0;
    for(let i=0;i<Math.min(6,rows.length-1);i++){
      const r=rows[i]||[];
      const vals=r.map(v=>String(v||'').trim()).filter(v=>v&&v.length<=30&&csvNumber(v)===null);
      if(vals.length>=Math.max(2,Math.ceil(cols.length*0.4))&&vals.length>bestScore){
        bestScore=vals.length;bestIdx=i;
      }
    }
    if(bestIdx>=0){
      cols=(rows[bestIdx]||[]).map((v,idx)=>String(v||'').trim()||cols[idx]||'항목'+(idx+1));
      rows=rows.slice(bestIdx+1);
    }
  }
  const sampleRows=rows.slice(0,40);
  const numCols=[];
  const catCols=[];
  cols.forEach((label,i)=>{
    if(isGeneric(label))return;
    const vals=sampleRows.map(r=>String(r?.[i]??'').trim()).filter(Boolean);
    if(!vals.length)return;
    const numCount=vals.filter(v=>csvNumber(v)!==null).length;
    if(numCount>=Math.max(2,Math.ceil(vals.length*0.65))){
      if(!/^(연도|년도|년|번호|순번|no|id)$/i.test(label))numCols.push({label,i});
    }else if(!/^(id|no|번호|순번|코드|비고)$/i.test(label)){
      const uniq=[...new Set(vals.filter(v=>v.length>=2&&v.length<=20))];
      catCols.push({label,i,sample:uniq[0]||'',uniqCount:uniq.length});
    }
  });
  return {cols,numCols,catCols};
}

function buildDynamicStarters(d){
  if(!d)return [];
  if(d.separateTables&&d.multiTables?.length>1){
    return [
      '업로드한 '+d.multiTables.length+'개 파일의 핵심 수치를 파일별로 비교 정리해줘',
      '각 파일에서 가장 높거나 눈에 띄는 상위 5개 항목씩 뽑아줘',
      '파일별 데이터 규모와 주요 특징을 한눈에 요약해줘'
    ];
  }
  if(!d.cols?.length||state.task==='text'){
    const multi=d.sourceFiles?.length>1;
    const h=(d.docInfo?.headings||[]).find(x=>String(x||'').trim().length>=3);
    if(multi){
      return [
        '업로드한 '+d.sourceFiles.length+'개 문서의 핵심 내용을 문서별로 비교 정리해줘',
        '문서들 사이의 공통 항목과 차이점만 추려줘',
        '전체 문서에서 주요 수치와 후속 조치 사항만 요약해줘'
      ];
    }
    return [
      h?'"'+String(h).trim().slice(0,18)+'" 중심으로 핵심 내용을 5줄로 요약해줘':'이 문서의 핵심 결론과 주요 수치를 5줄로 요약해줘',
      '문서 안의 표와 주요 항목을 한눈에 비교 정리해줘',
      '검토가 필요한 핵심 쟁점과 후속 조치만 추려줘'
    ];
  }
  const {cols,numCols,catCols}=detectCleanTabularForStarters(d);
  const first=cols.find(c=>c&&!/^열\s*\d+$|^unnamed/i.test(c))||cols[0]||'항목';
  const isWideTime=/연도|년도|년|월|일자|기간|date|year/i.test(first)&&numCols.length>=6;
  if(isWideTime){
    const pickEntity=numCols[0]?.label||'주요 항목';
    return [
      first+'별로 전체 평균보다 30% 이상 낮은 항목 찾아줘',
      '3년 단위로 묶어서 변동 폭이 가장 큰 상위 10개 항목 찾아줘',
      '최근 '+first+' 기준 '+pickEntity+' 등 상위 10개 항목 비교해줘'
    ];
  }
  const numName=numCols[numCols.length-1]?.label||'';
  const catBest=catCols.find(c=>c.uniqCount>=2&&c.uniqCount<=20)||catCols[0]||null;
  const catCol=catBest?.label||first;
  const catSample=catBest?.sample||'';
  if(numName&&catBest){
    return [
      catCol+'별 '+numName+' 비교하고 상위 5개 뽑아줘',
      catSample?(catCol+' 중 "'+catSample+'" 관련 항목만 추려서 '+numName+' 순으로 정리해줘'):(numName+' 기준 평균과 크게 차이나는 특이 항목 찾아줘'),
      numName+' 기준 가장 높거나 낮은 항목과 특징을 요약해줘'
    ];
  }
  if(catBest){
    return [
      catSample?('"'+catSample+'" 관련 항목만 추려서 정리해줘'):(catCol+'별로 항목을 나누어 정리해줘'),
      catCol+'별 건수와 비중을 비교해줘',
      '핵심 주제별로 주요 항목과 특징을 요약해줘'
    ];
  }
  if(numName){
    return [
      numName+' 기준 상위 10개와 하위 5개 항목 비교해줘',
      numName+' 기준 전체 평균 대비 크게 튀는 항목 찾아줘',
      '전체 데이터의 핵심 패턴과 요약 정리해줘'
    ];
  }
  return [
    '전체 데이터의 핵심 항목과 구성을 한눈에 요약해줘',
    '중요도나 비중이 높은 주요 항목만 추려줘',
    '특이하거나 확인이 필요한 항목을 찾아줘'
  ];
}

function highlightRefinedPrompt(text,replacements){
  const src=String(text||'');
  const reps=(replacements||[]).filter(r=>r&&r.after&&src.includes(r.after));
  if(!reps.length)return esc(src);
  const ranges=[];
  const sorted=[...reps].sort((a,b)=>b.after.length-a.after.length);
  for(const r of sorted){
    let pos=0;
    while((pos=src.indexOf(r.after,pos))!==-1){
      const end=pos+r.after.length;
      if(!ranges.some(x=>pos<x.end&&end>x.start)){
        ranges.push({start:pos,end,before:r.before||'',after:r.after});
        break;
      }
      pos=end;
    }
  }
  ranges.sort((a,b)=>a.start-b.start);
  let out='',cur=0;
  ranges.forEach((rg,idx)=>{
    if(rg.start>cur)out+=esc(src.slice(cur,rg.start));
    const tip=rg.before?'원본 표현: '+rg.before:'정제된 표현';
    out+='<mark class="refined-token" style="--i:'+idx+'" title="'+esc(tip)+'">'+esc(rg.after)+'</mark>';
    cur=rg.end;
  });
  if(cur<src.length)out+=esc(src.slice(cur));
  return out;
}

function renderPromptChatInner(){
  const chatHtml=state.promptChat.length
    ? '<div class="prompt-chat-log" id="prompt-chat-log">'+state.promptChat.map(m=>
        '<div class="chat-row '+m.role+'"><div class="chat-bubble">'+esc(m.text)+'</div></div>'
      ).join('')+'</div>'
    : '';
  let refinedHtml='';
  if(state.refiningPrompt){
    refinedHtml='<div class="refined-card"><div class="refined-head"><span class="refined-label">AI 요청 다듬는 중...</span></div><div class="refined-status">현재 파일의 내용에 맞춰 알기 쉬운 요청 문장으로 정리하고 있습니다.</div></div>';
  }else if(state.refinedPrompt){
    const diffs=(state.refinedReplacements||[]).filter(r=>r&&r.before&&r.after);
    const diffStrip=diffs.length
      ? '<div class="refined-diffs">'+diffs.map((r,i)=>
          '<span class="diff-pill" style="--i:'+i+'"><span class="diff-before">'+esc(r.before)+'</span><span class="diff-arrow" aria-hidden="true">→</span><span class="diff-after">'+esc(r.after)+'</span></span>'
        ).join('')+'</div>'
      : '';
    refinedHtml='<div class="refined-card">'+
      '<div class="refined-head">'+
        '<span class="refined-label">실제 분석에 적용될 요청 <span class="refined-mode">'+esc(state.refinedMode||'조건 조회 · 비교')+'</span></span>'+
        '<button type="button" class="text-button" data-action="clear-prompt-chat" style="font-size:12px">요청 초기화</button>'+
      '</div>'+
      '<div class="refined-text">'+highlightRefinedPrompt(state.refinedPrompt,diffs)+'</div>'+
      diffStrip+
    '</div>';
  }
  return chatHtml+refinedHtml;
}

/* 2. 분석 설정 화면 — FabriX 스타일 타일 선택 + 설정 행 */
function setupView(){
  const d=state.dataset;
  if(!d)return homeView();
  const tasks=availableTasks(d);
  const recIds=taskDefs[state.task]?.models||['auto','xgb'];
  const otherModels=modelList.filter(m=>!recIds.includes(m.id));
  const curModel=getModel(state.model);
  const curVersion=getModelVersion(curModel.id);
  const isExtraSelected=!recIds.includes(curModel.id);
  const visibleExtras=state.showAllModels?otherModels:(isExtraSelected?[curModel]:[]);
  const hiddenCount=otherModels.length-visibleExtras.length;
  const kind=fileKind(d);
  const meta=[d.size,d.separateTables?(d.multiTables?.length||d.mergedCount||2)+'개 파일 개별 분석':(d.cols?.length?d.rows.length.toLocaleString()+'행 · '+d.cols.length+'열':d.textLength?'약 '+d.textLength.toLocaleString()+'자':''),(!d.separateTables&&d.mergedCount>1)?d.mergedCount+'개 파일 자동 통합':''].filter(Boolean).join(' · ');

  let tip='';
  if(d.preprocessSummary){
    tip='<div class="tip-bar '+(d.separateTables?'warn':'ok')+'"><span>'+esc(d.preprocessSummary)+'</span></div>';
  }else if(d.htmlTableExtracted){
    tip='<div class="tip-bar ok"><span>HTML 표 추출 완료 — CSV로 바로 저장하거나 바로 분석할 수 있습니다.</span><button type="button" class="secondary-button" data-action="export-html-csv" style="min-height:32px;padding:5px 12px;font-size:12.5px">CSV 저장</button></div>';
  }else if(backendStatus.online){
    const msg=d.cols?.length
      ? 'Cloud Run 엔진 연결됨 — 직접 요청을 입력하면 조건에 맞춰 계산하고, 비워두면 선택한 분석 항목을 실행합니다.'
      : 'Cloud Run 문서 엔진 연결됨 — HWPX·DOCX·PDF·TXT를 표준 MD·JSON 구조로 변환합니다.';
    tip='<div class="tip-bar ok"><span>'+esc(msg)+'</span></div>';
  }else if(d.parsedInBrowser){
    const msg=d.cols?.length
      ? d.ext.toUpperCase()+' 시트('+d.rows.length.toLocaleString()+'행 · '+d.cols.length+'열) 추출 완료 — 브라우저에서 직접 계산합니다.'
      : d.ext.toUpperCase()+' 본문·표 추출 완료 — 결과 화면에서 표준 MD·JSON으로 변환할 수 있습니다.';
    tip='<div class="tip-bar ok"><span>'+esc(msg)+'</span></div>';
  }else if(['hwpx','hwp','docx','doc','pptx','ppt','pdf'].includes(d.ext)){
    tip='<div class="tip-bar warn"><span>'+d.ext.toUpperCase()+' 형식은 브라우저 직접 추출 미지원으로 시연 예시로 표시됩니다. (Cloud Run 또는 CSV·XLSX·HWPX·DOCX·HTML 실제 처리 지원)</span><button type="button" class="text-button" data-action="go" data-id="guide">정리 기준 →</button></div>';
  }

  const numCols=window.EDEngine?window.EDEngine.getNumericCols(d):[];
  const isTargetTask=['classify','forecast','predict'].includes(state.task);
  const targetLabelMap={classify:'분류할 기준',forecast:'추세 볼 항목',predict:'예측할 항목'};
  let targetRow='';
  if(isTargetTask&&d.cols?.length>=2){
    const selectableCols=(backendStatus.online&&state.task==='classify')
      ? d.cols.map((label,i)=>({label,i}))
      : numCols;
    if(selectableCols.length>=2){
      const activeIdx=(Number.isInteger(state.targetCol)&&selectableCols.some(c=>c.i===state.targetCol))
        ? state.targetCol
        : (numCols.length?window.EDEngine.pickDefaultTargetCol(d,numCols):selectableCols[selectableCols.length-1].i);
      const ctrl=selectableCols.length<=5
        ? selectableCols.map(c=>'<button type="button" class="version-pill" data-action="pick-target-col" data-col="'+c.i+'" aria-pressed="'+(c.i===activeIdx)+'">'+esc(c.label)+'</button>').join('')
        : '<select class="target-select" data-target-col="1" aria-label="분석 기준 열 선택">'+
            selectableCols.map(c=>'<option value="'+c.i+'"'+(c.i===activeIdx?' selected':'')+'>'+esc(c.label)+'</option>').join('')+
          '</select>';
      targetRow='<div class="setting-row"><span class="setting-label">'+(targetLabelMap[state.task]||'분석 기준 항목')+'</span><div class="setting-control">'+ctrl+'</div></div>';
    }
  }

  const recPills=recIds.map((id,i)=>
    '<button type="button" class="model-pill" data-action="pick-model" data-id="'+id+'" aria-pressed="'+(id===curModel.id)+'">'+esc(getModel(id).name)+(i===0?' (추천)':'')+'</button>'
  ).join('');
  const extraPills=visibleExtras.length
    ? '<span class="pill-sep" aria-hidden="true"></span>'+visibleExtras.map(m=>
        '<button type="button" class="model-pill extra" data-action="pick-model" data-id="'+m.id+'" aria-pressed="'+(m.id===curModel.id)+'">'+esc(m.name)+'</button>'
      ).join('')
    : '';
  const moreToggleBtn=otherModels.length
    ? '<button type="button" class="fabrix-toggle-btn" data-action="toggle-more-models" aria-expanded="'+state.showAllModels+'">'+(state.showAllModels?'접기 ▴':'+ 모델 더보기 ('+hiddenCount+')')+'</button>'
    : '';
  const versionPills=curModel.versions.map(v=>
    '<button type="button" class="version-pill" data-action="pick-version" data-ver="'+esc(v)+'" aria-pressed="'+(v===curVersion)+'">'+esc(v)+'</button>'
  ).join('');

  const codeBox=backendStatus.online&&backendStatus.accessCodeRequired
    ? '<label class="code-inline">팀 코드<input id="access-code-input" class="code-input" type="password" autocomplete="off" placeholder="프롬프트용 코드" value="'+esc(state.accessCode)+'"></label>'
    : '';
  const starters=buildDynamicStarters(d);
  const starterHtml=starters.length
    ? '<div class="prompt-chips"><span class="prompt-chip-label">예시 질문</span>'+starters.map(s=>'<button type="button" class="prompt-chip" data-action="use-prompt-chip" data-text="'+esc(s)+'">'+esc(s)+'</button>').join('')+'</div>'
    : '';
  const promptSection=backendStatus.online
    ? '<section class="fabrix-section">'+
        '<div class="fabrix-sec-head"><h2>직접 요청하기 <span style="font-weight:500;color:var(--muted);font-size:12.5px">(선택)</span></h2>'+codeBox+'</div>'+
        '<div class="prompt-box">'+
          '<div id="prompt-assistant-stage">'+renderPromptChatInner()+'</div>'+
          '<div class="prompt-input-row">'+
            '<textarea id="prompt-input" class="prompt-textarea" rows="2" placeholder="궁금한 조건이 있으면 자유롭게 입력하십시오. 비워두면 파일에서 핵심 발견을 자동으로 찾아드립니다.">'+esc(state.prompt)+'</textarea>'+
            '<div class="refine-btn-group">'+
              '<button type="button" class="secondary-button prompt-send-btn" data-action="refine-prompt">AI 다듬기</button>'+
              refineHelpTipHtml()+
            '</div>'+
          '</div>'+
          starterHtml+
        '</div>'+
      '</section>'
    : '';

  const isCustomAdvanced=(state.task&&state.task!=='comprehensive'&&state.task!=='text')||(state.model&&state.model!=='auto');
  const autoHero=d.cols?.length
    ? '<section class="auto-hero-card">'+
        '<div class="auto-hero-head"><span class="pane-badge out">기본 자동 분석</span><strong>질문을 입력하지 않아도 핵심 발견을 자동으로 찾아 정리합니다</strong></div>'+
        '<p>비율·순위 역전, 값이 급변하는 기준선, 시계열 급등락·격차, 상위 집중도, 평균 이탈 항목을 일괄 점검해 보고서용 핵심 3~5건을 선별합니다.</p>'+
      '</section>'
    : '';

  const advancedSection='<details class="fold-box advanced-fold"'+(isCustomAdvanced?' open':'')+'>'+
    '<summary><span>세부 분석 · 모델 직접 선택'+(isCustomAdvanced?' — '+esc(taskDefs[state.task]?.label||'')+' · '+esc(curModel.name):' (선택 사항)')+'</span></summary>'+
    '<div class="fold-body">'+
      '<div>'+
        '<div class="fabrix-sec-head" style="margin-bottom:10px"><h2>무엇을 분석할까요?</h2></div>'+
        '<div class="question-grid">'+tasks.map(t=>'<button type="button" class="q-card" data-action="pick-task" data-id="'+t+'" aria-pressed="'+(t===state.task)+'">'+
          '<span class="tile-icon" aria-hidden="true">'+(taskIcons[t]||taskIcons.classify)+'</span>'+
          '<strong>'+esc(taskDefs[t].label)+'</strong>'+
          '<small>'+esc(taskDefs[t].sub)+'</small>'+
        '</button>').join('')+'</div>'+
      '</div>'+
      '<div>'+
        '<div class="fabrix-sec-head" style="margin-bottom:10px"><h2>모델</h2></div>'+
        '<div class="setting-rows">'+
          '<div class="setting-row"><span class="setting-label">AI 모델</span><div class="setting-control"><span class="dark-badge">추천</span>'+recPills+extraPills+moreToggleBtn+'</div></div>'+
          '<div class="setting-row"><span class="setting-label">모델 버전</span><div class="setting-control">'+versionPills+'</div></div>'+
          targetRow+
        '</div>'+
      '</div>'+
    '</div>'+
  '</details>';

  const runSummaryText=isCustomAdvanced
    ? esc(taskDefs[state.task]?.label||'')+' · '+esc(curModel.name)+' ('+esc(curVersion)+')'
    : (d.cols?.length?'자동 핵심 분석 (요청 입력 시 조건 계산)':'문서 구조화 · 요약');

  return stepsBar('setup')+
    '<section class="card file-bar"><div class="file-info"><span class="ext-badge">'+esc(d.ext.toUpperCase())+'</span><div><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><strong>'+esc(d.name||d.file)+'</strong><span class="kind-badge '+kind.cls+'">'+esc(kind.label)+'</span></div><small>'+esc(meta||'준비 완료')+'</small></div></div>'+
    '<div class="file-actions"><button type="button" class="secondary-button" data-action="view-source">미리보기</button></div>'+fileListFoldHtml(d)+'</section>'+
    tip+
    autoHero+
    promptSection+
    advancedSection+
    '<div class="run-bar">'+
      '<span class="run-summary"><span class="dark-badge">적용</span>'+runSummaryText+'</span>'+
      '<div class="run-actions"><button type="button" class="secondary-button" data-action="go" data-id="home">이전</button><button type="button" class="primary-button big" data-action="run-demo">결과 보기</button></div>'+
    '</div>';
}

/* 경량 순수 SVG 차트 (FabriX Blue 팔레트 · 항목 많거나 라벨 길면 가로 막대 자동 전환) */
function svgBarChart(labels,values,unit){
  const nums=values.map(v=>Number(v)||0);
  const hasNeg=nums.some(v=>v<0);
  const longest=Math.max(...labels.map(l=>String(l||'').length),0);
  if(labels.length>=7||longest>=8){
    const W=480,rowH=28,pL=112,pR=72,pT=14,pB=16;
    const H=Math.max(180,pT+pB+labels.length*rowH);
    const cw=W-pL-pR;
    const maxAbs=Math.max(...nums.map(v=>Math.abs(v)),1);
    const zeroX=hasNeg?pL+cw*0.5:pL;
    const scale=hasNeg?(cw*0.48/maxAbs):(cw/maxAbs);
    const axis='<line x1="'+zeroX.toFixed(1)+'" y1="'+(pT-4)+'" x2="'+zeroX.toFixed(1)+'" y2="'+(H-pB+4)+'" stroke="#b8c2d1" stroke-width="1"/>';
    const bars=labels.map((l,i)=>{
      const v=nums[i],y=pT+i*rowH+4,bh=18;
      const w=Math.max(3,Math.abs(v)*scale);
      const x=v>=0?zeroX:zeroX-w;
      const lbl=String(l||'').length>12?String(l).slice(0,11)+'…':String(l||'');
      const valX=v>=0?(x+w+6):(x-6);
      const anchor=v>=0?'start':'end';
      const fill=hasNeg&&v<0?'#1b3c7c':palette[i%palette.length];
      return '<text x="'+(pL-8)+'" y="'+(y+13)+'" text-anchor="end" font-size="11.5" fill="#334155">'+esc(lbl)+'</text>'+
        '<rect x="'+x.toFixed(1)+'" y="'+y+'" width="'+w.toFixed(1)+'" height="'+bh+'" rx="4" fill="'+fill+'"/>'+
        '<text x="'+valX.toFixed(1)+'" y="'+(y+13)+'" text-anchor="'+anchor+'" font-size="11" font-weight="700" fill="#191f28">'+v.toLocaleString()+esc(unit)+'</text>';
    }).join('');
    return '<svg class="svg-chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="분석 결과 가로 막대 차트">'+axis+bars+'</svg>';
  }
  const W=480,H=224,pL=48,pR=16,pT=26,pB=38;
  const cw=W-pL-pR,ch=H-pT-pB,step=cw/Math.max(1,labels.length),bw=Math.min(54,Math.max(20,step*0.46));
  const fs=labels.length>=6||longest>=7?10.5:11.5;
  if(hasNeg){
    const maxV=Math.max(...nums,0),minV=Math.min(...nums,0),span=Math.max(1e-6,maxV-minV);
    const zeroY=pT+ch*(maxV/span);
    const grid=[maxV,0,minV].filter((v,i,a)=>a.indexOf(v)===i).map(gv=>{
      const y=(pT+ch*((maxV-gv)/span)).toFixed(1);
      return '<line x1="'+pL+'" y1="'+y+'" x2="'+(W-pR)+'" y2="'+y+'" stroke="'+(gv===0?'#94a3b8':'#edf1f7')+'" stroke-width="'+(gv===0?'1.3':'1')+'"/>'+
        '<text x="'+(pL-8)+'" y="'+(Number(y)+4)+'" text-anchor="end" font-size="11" fill="#788494">'+Math.round(gv).toLocaleString()+'</text>';
    }).join('');
    const bars=labels.map((l,i)=>{
      const v=nums[i],x=pL+step*i+(step-bw)/2;
      const barTop=v>=0?pT+ch*((maxV-v)/span):zeroY;
      const h=Math.max(3,Math.abs(v)/span*ch);
      const lblY=v>=0?(barTop-7):(barTop+h+13);
      const lbl=String(l||'').length>13?String(l).slice(0,12)+'…':String(l||'');
      return '<rect x="'+x.toFixed(1)+'" y="'+barTop.toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+h.toFixed(1)+'" rx="4" fill="'+(v<0?'#1b3c7c':palette[i%palette.length])+'"/>'+
        '<text x="'+(x+bw/2).toFixed(1)+'" y="'+Math.max(14,Math.min(H-24,lblY)).toFixed(1)+'" text-anchor="middle" font-size="'+fs+'" font-weight="700" fill="#191f28">'+v.toLocaleString()+esc(unit)+'</text>'+
        '<text x="'+(x+bw/2).toFixed(1)+'" y="'+(H-10)+'" text-anchor="middle" font-size="'+fs+'" fill="#4e5968">'+esc(lbl)+'</text>';
    }).join('');
    return '<svg class="svg-chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="분석 결과 막대 차트">'+grid+bars+'</svg>';
  }
  const max=Math.max(...nums,1);
  const grid=[0,0.5,1].map(r=>{
    const y=(pT+ch*(1-r)).toFixed(1);
    return '<line x1="'+pL+'" y1="'+y+'" x2="'+(W-pR)+'" y2="'+y+'" stroke="'+(r===0?'#b8c2d1':'#edf1f7')+'" stroke-width="1"/>'+
      '<text x="'+(pL-8)+'" y="'+(Number(y)+4)+'" text-anchor="end" font-size="11" fill="#788494">'+Math.round(max*r).toLocaleString()+'</text>';
  }).join('');
  const bars=labels.map((l,i)=>{
    const v=nums[i],h=Math.max(3,ch*(v/max)),x=pL+step*i+(step-bw)/2,y=pT+ch-h;
    const lbl=String(l||'').length>13?String(l).slice(0,12)+'…':String(l||'');
    return '<rect x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+h.toFixed(1)+'" rx="5" fill="'+palette[i%palette.length]+'"/>'+
      '<text x="'+(x+bw/2).toFixed(1)+'" y="'+(y-8).toFixed(1)+'" text-anchor="middle" font-size="'+fs+'" font-weight="700" fill="#191f28">'+v.toLocaleString()+esc(unit)+'</text>'+
      '<text x="'+(x+bw/2).toFixed(1)+'" y="'+(H-12)+'" text-anchor="middle" font-size="'+fs+'" fill="#4e5968">'+esc(lbl)+'</text>';
  }).join('');
  return '<svg class="svg-chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="분석 결과 막대 차트">'+grid+bars+'</svg>';
}

function svgLineChart(labels,values,unit,forecastFromIdx){
  const rawMax=Math.max(...values,1),rawMin=Math.min(...values,0);
  const max=rawMax*1.08,min=rawMin>=0?Math.max(0,Math.min(...values)*0.86):rawMin*1.12;
  const span=Math.max(1,max-min);
  const W=460,H=220,pL=54,pR=24,pT=26,pB=36,cw=W-pL-pR,ch=H-pT-pB;
  const fs=labels.length>=6?10.5:12;
  const pts=values.map((v,i)=>[labels.length===1?pL+cw/2:pL+(cw*i)/(labels.length-1),pT+ch*(1-(v-min)/span),v]);
  const grid=[0,0.5,1].map(r=>{
    const y=(pT+ch*(1-r)).toFixed(1);
    return '<line x1="'+pL+'" y1="'+y+'" x2="'+(W-pR)+'" y2="'+y+'" stroke="'+(r===0?'#b8c2d1':'#edf1f7')+'" stroke-width="1"/>'+
      '<text x="'+(pL-8)+'" y="'+(Number(y)+4)+'" text-anchor="end" font-size="11" fill="#788494">'+Math.round(min+span*r).toLocaleString()+'</text>';
  }).join('');
  const area='M '+pts[0][0].toFixed(1)+' '+(pT+ch)+' L '+pts.map(p=>p[0].toFixed(1)+' '+p[1].toFixed(1)).join(' L ')+' L '+pts[pts.length-1][0].toFixed(1)+' '+(pT+ch)+' Z';
  let lines='';
  if(Number.isInteger(forecastFromIdx)&&forecastFromIdx>0&&forecastFromIdx<pts.length){
    const actPoly=pts.slice(0,forecastFromIdx).map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ');
    const predPoly=pts.slice(forecastFromIdx-1).map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ');
    lines='<polyline fill="none" stroke="#2580f7" stroke-width="3" points="'+actPoly+'"/>'+
      '<polyline fill="none" stroke="#1b3c7c" stroke-width="3" stroke-dasharray="6 4" points="'+predPoly+'"/>';
  }else{
    const poly=pts.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ');
    lines='<polyline fill="none" stroke="#2580f7" stroke-width="3" points="'+poly+'"/>';
  }
  const dots=pts.map((p,i)=>{
    const isPred=Number.isInteger(forecastFromIdx)&&i>=forecastFromIdx;
    return '<circle cx="'+p[0].toFixed(1)+'" cy="'+p[1].toFixed(1)+'" r="4.8" fill="#fff" stroke="'+(isPred?'#1b3c7c':'#2580f7')+'" stroke-width="3"/>'+
      '<text x="'+p[0].toFixed(1)+'" y="'+(p[1]-11).toFixed(1)+'" text-anchor="middle" font-size="'+fs+'" font-weight="700" fill="'+(isPred?'#1b3c7c':'#191f28')+'">'+p[2].toLocaleString()+esc(unit)+'</text>'+
      '<text x="'+p[0].toFixed(1)+'" y="'+(H-12)+'" text-anchor="middle" font-size="'+fs+'" fill="'+(isPred?'#1b3c7c':'#4e5968')+'">'+esc(labels[i])+'</text>';
  }).join('');
  return '<svg class="svg-chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="추세 예측 차트">'+grid+'<path d="'+area+'" fill="#2580f714"/>'+lines+dots+'</svg>';
}

function buildResultData(d){
  const m=getModel(state.model);
  if(state.caseRef?.resultOverride){
    return {...state.caseRef.resultOverride,isReal:false,m};
  }
  if(state.apiResult){
    const r=state.apiResult;
    const ch=r.chart||{type:'bar',title:'분석 결과',labels:['결과'],values:[0],unit:''};
    const metricEntries=Object.entries(r.metrics||{}).filter(([k])=>k!=='notice');
    const topMetric=metricEntries.length?metricEntries.slice(0,2).map(([k,v])=>k+': '+v).join(' · '):(d.file||d.name);
    return {
      title:ch.title||'Python ML 분석 결과',
      chartType:ch.type||'bar',
      labels:ch.labels?.length?ch.labels:['결과'],
      values:ch.values?.length?ch.values:[0],
      unit:ch.unit||'',
      forecastFromIdx:ch.forecast_from_idx,
      kpi1:['학습 데이터',(r.metrics?.rows_used?r.metrics.rows_used.toLocaleString()+'행':'전체 행'),d.file||d.name],
      kpi2:['채택 모델',r.selected_model||m.name,topMetric],
      oneLine:r.report_summary||'',
      modelReason:r.selected_model_reason||'',
      notice:r.metrics?.notice||'',
      clarification:r.status==='clarify'||r.status==='unsupported'?(r.clarification||r.report_summary):'',
      extraCharts:r.extra_charts||[],
      extraTables:r.tables||[],
      insights:Array.isArray(r.insights)?r.insights:[],
      suggestedFollowups:Array.isArray(r.suggested_followups)?r.suggested_followups:[],
      colsTotal:r.metrics?.cols_total||(d.cols?.length||0),
      isReal:true,
      isCloudMl:true,
      isQuery:r.executed_plan?.analysis?.task==='query',
      usedLlm:Boolean(r.used_llm),
      selectedModelName:r.selected_model||m.name,
      m
    };
  }
  if(state.apiDoc){
    const doc=state.apiDoc;
    const g=doc.quality_gate||{};
    const secCount=doc.sections?.length||0;
    const tblCount=doc.tables?.length||0;
    const qaCount=doc.qa_pairs?.length||0;
    const extraTables=[];
    extraTables.push({
      title:'품질 게이트 · 메타데이터 점검',
      columns:['점검 항목','결과','비고'],
      rows:[
        ['문서 번호',doc.metadata?.doc_id||'-',doc.metadata?.source_file||''],
        ['현행 여부',doc.metadata?.status==='active'?'현행(적합)':doc.metadata?.status==='obsolete'?'폐지(제외 권장)':'초안',doc.metadata?.effective_date||''],
        ['개인정보 검출',g.pii_detected?'검출 ('+g.pii_count+'건)':'없음',g.pii_detected?'마스킹 후 적재 필요':'통과'],
        ['병합 셀 잔존',String(g.merged_cells_remaining||0)+'건',g.merged_cells_remaining?'해제 권장':'통과'],
        ['AI 학습 적재 판정',g.ready_for_ai?'적재 가능 (Y)':'보완 필요 (N)','보안등급: '+(doc.metadata?.security_grade||'')]
      ]
    });
    if(qaCount){
      extraTables.push({
        title:'자동 생성 업무 Q&A ('+qaCount+'건)',
        columns:['질문','답변','근거 섹션'],
        rows:doc.qa_pairs.map(q=>[q.question,q.answer,q.evidence_section_id])
      });
    }
    const cleanJson={...doc};
    delete cleanJson.standard_md;
    return {
      title:(doc.metadata?.title||d.name||'문서')+' 구조화 결과',
      chartType:'bar',
      labels:['추출 섹션','정규화 표','추출 Q&A','품질 경고'],
      values:[secCount,tblCount,qaCount,(g.pii_count||0)+(g.merged_cells_remaining||0)+(g.sensitive_keyword_hits||0)],
      unit:'건',
      kpi1:['문서 구조',secCount+'개 섹션 · 표 '+tblCount+'개',doc.metadata?.source_file||d.file],
      kpi2:['AI 적재 판정',g.ready_for_ai?'적재 가능 (Y)':'보완 필요 (N)',''],
      oneLine:'문서를 '+secCount+'개 문맥 섹션과 '+tblCount+'개 정규화 표로 구조화했습니다. '+(g.ready_for_ai?'품질 기준을 통과해 바로 RAG 적재가 가능합니다.':'개인정보·병합셀 또는 문서 상태를 먼저 보완하십시오.'),
      modelReason:'KnowledgeDoc v1.0 표준 스키마 기반 자동 정제',
      extraTables,
      standardMd:doc.standard_md||'',
      standardJson:JSON.stringify(cleanJson,null,2),
      isReal:true,
      isCloudMl:true,
      usedLlm:Boolean(doc.used_llm),
      selectedModelName:doc.used_llm?'Python 문서 엔진 · Gemini Q&A':'Python 문서 구조화 엔진',
      m
    };
  }
  if(window.EDEngine){
    if(['comprehensive','classify','forecast','anomaly','predict','cluster'].includes(state.task)&&d.cols?.length&&d.rows?.length){
      return window.EDEngine.analyzeTabular(d,state.task==='comprehensive'?'predict':state.task,m,state.targetCol);
    }
    if(state.task==='text'&&(d.rawText||d.textPreview||d.docInfo)){
      return window.EDEngine.analyzeDocument(d,m);
    }
  }
  const map={
    comprehensive:{
      title:'전체 데이터 종합 분석',
      labels:['핵심 영향 요인','그룹 편차','이상치 탐지'],values:[45,35,20],unit:'%',
      kpi1:['전체 분석',(d.rows?.length||40)+'행',d.file||d.name],
      kpi2:['종합 분석','전체 열 반영','다각도 검토 완료'],
      oneLine:'전체 열을 기준으로 핵심 요인·그룹 편차·이상치를 종합 분석했습니다.'
    },
    forecast:{
      title:'향후 3개월 예상 출하량',
      labels:['현재','다음 달','2개월 후','3개월 후'],values:[10200,10800,11400,9800],unit:'배럴',
      kpi1:['분석 이력',(d.rows?.length||36)+'개월',d.file||d.name],
      kpi2:['가장 높은 달','11,400배럴','2개월 후 정점 예상'],
      oneLine:'2개월 후 출하량이 11,400배럴로 정점에 도달한 뒤 1,600배럴 감소할 전망입니다. 재고 여유를 사전 점검하십시오.'
    },
    anomaly:{
      title:'시간대별 이상 감지 건수',
      labels:['09시','12시','15시'],values:[2,8,3],unit:'건',
      kpi1:['이상 감지','총 13건',d.file||d.name],
      kpi2:['가장 많이 몰린 시간','12시 · 8건','전체의 61.5% 집중'],
      oneLine:'이상이 12시 구간에 집중(8건)되어 있습니다. 해당 시간의 운전 일지와 부하 변동을 우선 확인하십시오.'
    },
    predict:{
      title:'설비별 예상 전력 사용량',
      labels:['1호기','2호기','3호기'],values:[82,64,73],unit:'kWh',
      kpi1:['예측 대상','3개 호기',d.file||d.name],
      kpi2:['최고 예상치','1호기 · 82kWh','2호기보다 18kWh 높음'],
      oneLine:'1호기 예상 사용량(82kWh)이 2호기보다 28% 높습니다. 가동시간과 부하 편차를 함께 점검할 필요가 있습니다.'
    },
    cluster:{
      title:'비슷한 특성 그룹 분포',
      labels:['유형 A','유형 B','유형 C'],values:[18,12,9],unit:'건',
      kpi1:['전체 항목','39건',d.file||d.name],
      kpi2:['가장 큰 그룹','유형 A · 18건','전체의 46.2%'],
      oneLine:'유사 조건의 항목 39건을 3개 그룹으로 분류했습니다. 유형 A부터 공통 점검 기준을 적용할 수 있습니다.'
    },
    classify:{
      title:'점검 우선순위 분류',
      labels:['우선 점검','관찰 필요','정기 점검'],values:[11,16,13],unit:'건',
      kpi1:['전체 분석','40건',d.file||d.name],
      kpi2:['우선 점검 대상','11건','전체의 27.5%'],
      oneLine:'전체 40건 중 우선 점검 11건을 선별했습니다.'
    },
    text:{
      title:'문서 주제별 자동 분류',
      labels:['운영','정비','안전'],values:[15,11,7],unit:'건',
      kpi1:['분류 문서','총 33건',d.file||d.name],
      kpi2:['가장 많은 주제','운영 · 15건','전체의 45.5%'],
      oneLine:m.id==='bart'?'핵심 요약: “다음 주 월요일 2호기 정기 점검 진행, 설비팀은 금요일까지 점검표 공유”':'운영 문서가 15건으로 가장 많습니다. 주제별로 담당 부서에 바로 배분할 수 있습니다.'
    },
    image:{
      title:'현장 사진 자동 판별',
      labels:['정상','확인 필요','판단 보류'],values:[18,5,2],unit:'장',
      kpi1:['전체 사진','25장',d.file||d.name],
      kpi2:['직접 볼 사진','7장만 확인','검토량 72% 절감'],
      oneLine:'정상 18장을 빼고 확인 필요 5장·보류 2장만 먼저 보시면 검토 시간을 크게 줄일 수 있습니다.'
    },
    audio:{
      title:'회의 녹취 핵심 구간',
      labels:['일정·점검','담당 배정','참고 논의'],values:[4,3,5],unit:'구간',
      kpi1:['정리 구간','12구간',d.file||d.name],
      kpi2:['핵심 발화','09:10 점검 일정','담당·일정 자동 추출'],
      oneLine:'“09:10 — 다음 주 월요일 2호기 정기 점검 진행” 등 주요 결정 구간을 회의록으로 정리했습니다.'
    }
  }[state.task];
  return {...map,isReal:false,m};
}

function resultFileBarHtml(d){
  const meta=[d.size,d.cols?.length?d.rows.length.toLocaleString()+'행 · '+d.cols.length+'열':d.textLength?'약 '+d.textLength.toLocaleString()+'자':'',d.mergedCount>1?d.mergedCount+'개 파일 포함':''].filter(Boolean).join(' · ');
  const actions=['<button type="button" class="mini-btn" data-action="view-source">원본 전체 보기</button>'];
  if(d.rawFile){
    actions.push('<button type="button" class="mini-btn" data-action="open-raw-file">원본 열기 ↗</button>');
  }
  if(state.caseRef?.sourceUrl){
    actions.push('<a class="mini-btn link" href="'+esc(state.caseRef.sourceUrl)+'" target="_blank" rel="noopener noreferrer">공식 원문 ↗</a>');
  }
  return '<section class="card result-file-bar">'+
    '<div class="result-file-left">'+
      '<span class="pane-badge">입력 파일</span>'+
      '<span class="file-chip"><span>'+esc((d.ext||'FILE').toUpperCase())+'</span>'+esc(d.file||d.name)+'</span>'+
      (meta?'<span class="snapshot-meta">'+esc(meta)+'</span>':'')+
    '</div>'+
    '<div class="result-file-actions">'+actions.join('')+'</div>'+
    fileListFoldHtml(d)+
  '</section>';
}

function renderFollowupRefineInner(){
  if(state.refiningFollowup){
    return '<div class="refined-card"><div class="refined-head"><span class="refined-label">AI 요청 다듬는 중...</span></div><div class="refined-status">현재 분석 결과에 맞춰 추가 질의를 정리하고 있습니다.</div></div>';
  }
  if(!state.followupRefined)return '';
  const diffs=(state.followupReplacements||[]).filter(r=>r&&r.before&&r.after);
  const diffStrip=diffs.length
    ? '<div class="refined-diffs">'+diffs.map((r,i)=>
        '<span class="diff-pill" style="--i:'+i+'"><span class="diff-before">'+esc(r.before)+'</span><span class="diff-arrow" aria-hidden="true">→</span><span class="diff-after">'+esc(r.after)+'</span></span>'
      ).join('')+'</div>'
    : '';
  const replyLine=state.followupReply?'<div class="followup-context">'+esc(state.followupReply)+'</div>':'';
  return '<div class="refined-card">'+
    '<div class="refined-head">'+
      '<span class="refined-label">다듬어진 추가 질의</span>'+
      '<button type="button" class="text-button" data-action="clear-followup-refine" style="font-size:12px">초기화</button>'+
    '</div>'+
    replyLine+
    '<div class="refined-text">'+highlightRefinedPrompt(state.followupRefined,diffs)+'</div>'+
    diffStrip+
  '</div>';
}

/* 3. 결과 화면 — [상단: 입력 파일 1줄 요약 바] + [전체 폭: 분석 결과(요약 · 차트 · 표)] */
function resultsView(){
  const d=state.dataset;
  if(!d||!state.result)return homeView();
  const rep=buildResultData(d);
  const selVer=getModelVersion(rep.m.id);
  const hasNegVal=rep.values.some(v=>(Number(v)||0)<0);
  const sumAbs=rep.values.reduce((a,b)=>a+Math.max(0,Number(b)||0),0)||1;
  const maxAbsVal=Math.max(...rep.values.map(v=>Math.abs(Number(v)||0)),1);
  const chart=(rep.chartType==='line'||state.task==='forecast')
    ? svgLineChart(rep.labels,rep.values,rep.unit,rep.forecastFromIdx)
    : svgBarChart(rep.labels,rep.values,rep.unit);
  const rows=rep.labels.map((l,i)=>{
    const v=Number(rep.values[i])||0;
    const barW=hasNegVal?Math.max(0,Math.min(100,(Math.abs(v)/maxAbsVal*100))).toFixed(1):Math.max(0,Math.min(100,(Math.max(0,v)/sumAbs*100))).toFixed(1);
    const barColor=hasNegVal&&v<0?'#1b3c7c':palette[i%palette.length];
    return '<tr><td><strong>'+esc(l)+'</strong></td><td class="num">'+v.toLocaleString()+esc(rep.unit)+'</td><td><div class="share-bar"><div class="share-track"><i style="width:'+barW+'%;background:'+barColor+'"></i></div><span class="num" style="min-width:40px">'+(hasNegVal?'':barW+'%')+'</span></div></td></tr>';
  }).join('');

  const topAction=state.caseRef
    ? '<button type="button" class="secondary-button" data-action="go" data-id="cases">← 사례 목록</button>'
    : '<button type="button" class="secondary-button" data-action="go" data-id="setup">분석 설정 변경</button>';

  const badges=(rep.isQuery?'<span class="tag real">Python 데이터 질의 연산</span>':rep.isCloudMl?'<span class="tag real">Python ML 실제 학습</span>':rep.isReal?'<span class="tag real">브라우저 실제 계산</span>':'')+
    (rep.isCloudMl&&rep.colsTotal>1?'<span class="tag public">전체 '+rep.colsTotal+'개 열 반영</span>':'')+
    (rep.usedLlm?'<span class="tag gov">Gemini 종합 요약</span>':'')+
    (state.caseRef?'<span class="tag '+state.caseRef.badge+'">'+esc(state.caseRef.org)+'</span>':'')+
    '<span class="tag ai">'+esc(rep.selectedModelName||rep.m.name)+(rep.isCloudMl?'':' · '+esc(selVer))+'</span>';

  const noticeBar=rep.notice?'<div class="tip-bar warn"><span>'+esc(rep.notice)+'</span></div>':'';
  const fileBar=resultFileBarHtml(d);

  if(rep.clarification){
    return stepsBar('results')+
      '<div class="result-head"><div class="result-head-title"><h1>추가 확인 필요</h1>'+badges+'</div>'+topAction+'</div>'+
      fileBar+
      noticeBar+
      '<section class="clarify-box"><strong>지시문 또는 데이터 조건 확인이 필요합니다</strong><p>'+esc(rep.clarification)+'</p><div><button type="button" class="primary-button" data-action="go" data-id="setup">분석 설정으로 돌아가기</button></div></section>';
  }

  const summaryBox=(rep.oneLine)
    ? '<div class="summary-callout"><strong>'+(rep.usedLlm?'보고서 핵심 요약 (Gemini 검증 기반)':'핵심 요약')+'</strong>'+esc(rep.oneLine)+(rep.modelReason?'<span class="reason-line">선정 근거: '+esc(rep.modelReason)+'</span>':'')+'</div>'
    : '';

  const mainCard='<section class="card result-main-card">'+
    '<div class="pane-label"><span class="pane-badge out">핵심 분석 결과</span><span class="snapshot-meta">'+esc(rep.kpi2[1])+'</span></div>'+
    summaryBox+
    '<div class="result-visual-split">'+
      '<div class="output-visual" id="result-chart-wrap">'+chart+'</div>'+
      '<div class="result-side-col">'+
        '<div class="output-table-wrap"><table><thead><tr><th>구분</th><th class="num">수치</th><th>비중</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
        '<div class="export-row">'+
          '<button type="button" class="primary-button" data-action="open-report">보고서 만들기</button>'+
          '<button type="button" class="secondary-button" data-action="export-png">차트 이미지(PNG)</button>'+
          '<button type="button" class="secondary-button" data-action="export-md">표 복사</button>'+
          '<span class="export-sep" aria-hidden="true"></span>'+
          '<button type="button" class="secondary-button" data-action="export-csv" title="데이터 레이크·엑셀용 CSV 추출">CSV</button>'+
          '<button type="button" class="secondary-button" data-action="export-json" title="데이터 레이크 적재용 JSON 추출">JSON</button>'+
        '</div>'+
      '</div>'+
    '</div>'+
  '</section>';

  const extraChartsHtml=(rep.extraCharts?.length)
    ? '<div class="multi-chart-grid">'+rep.extraCharts.map(ch=>{
        const subSvg=ch.type==='line'
          ? svgLineChart(ch.labels||[],ch.values||[],ch.unit||'',ch.forecast_from_idx)
          : svgBarChart(ch.labels||[],ch.values||[],ch.unit||'');
        return '<section class="card sub-chart-card"><h3>'+esc(ch.title||'보조 분석 차트')+'</h3><div class="output-visual">'+subSvg+'</div></section>';
      }).join('')+'</div>'
    : '';

  const extraTablesHtml=(rep.extraTables?.length)
    ? rep.extraTables.map(t=>
        '<section class="card extra-card"><div class="extra-card-head"><h2>'+esc(t.title)+'</h2><span class="snapshot-meta">'+esc(rep.kpi1[1])+'</span></div>'+
        '<div class="table-wrap"><table><thead><tr>'+t.columns.map(c=>'<th>'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+
          t.rows.map(r=>'<tr>'+r.map((cell,i)=>'<td>'+(i===0?'<strong>'+esc(cell)+'</strong>':esc(cell))+'</td>').join('')+'</tr>').join('')+
        '</tbody></table></div></section>'
      ).join('')
    : (rep.extraRows?.length&&rep.extraCols?.length)
      ? '<section class="card extra-card"><div class="extra-card-head"><h2>'+esc(rep.extraTitle||'상세 계산 내역')+'</h2><span class="snapshot-meta">'+esc(rep.kpi1[1])+'</span></div>'+
        '<div class="table-wrap"><table><thead><tr>'+rep.extraCols.map(c=>'<th>'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+
          rep.extraRows.map(r=>'<tr>'+r.map((cell,i)=>'<td>'+(i===0?'<strong>'+esc(cell)+'</strong>':esc(cell))+'</td>').join('')+'</tr>').join('')+
        '</tbody></table></div></section>'
      : '';

  const stdCode=state.stdTab==='json'?rep.standardJson:rep.standardMd;
  const stdSection=(rep.standardMd&&rep.standardJson)
    ? '<section class="card extra-card"><div class="extra-card-head"><h2>AI 학습용 표준 변환 결과</h2><div class="code-tabs">'+
        '<button type="button" class="filter-pill '+(state.stdTab==='md'?'active':'')+'" data-action="std-tab" data-id="md">Markdown (.md)</button>'+
        '<button type="button" class="filter-pill '+(state.stdTab==='json'?'active':'')+'" data-action="std-tab" data-id="json">JSON (.json)</button>'+
      '</div></div>'+
      '<pre class="code-block">'+esc(stdCode)+'</pre>'+
      '<div class="export-row" style="margin-top:12px">'+
        '<button type="button" class="secondary-button" data-action="copy-std-doc">변환 결과 복사</button>'+
        '<button type="button" class="primary-button" data-action="down-std-md">MD 저장</button>'+
        '<button type="button" class="secondary-button" data-action="down-std-json">JSON 저장</button>'+
      '</div></section>'
    : '';

  const footNote=rep.isCloudMl
    ? 'Cloud Run Python ML 백엔드에서 파일 전체 열을 학습·검증한 결과입니다.'
    : rep.isReal
      ? '브라우저 내부에서 직접 계산·변환한 결과입니다. (외부 서버 전송 없음)'
      : state.caseRef
        ? '공개 기관 사례 기반 시연 수치입니다.'
        : '시연용 예시 결과입니다.';

  const insightsHtml=(rep.insights?.length)
    ? '<section class="card insights-box">'+
        '<div class="insights-head"><h2>핵심 발견 사항 ('+rep.insights.length+'건)</h2><span class="snapshot-meta">데이터 자동 점검 결과</span></div>'+
        '<div class="insights-list">'+rep.insights.map((it,idx)=>
          '<div class="insight-row">'+
            '<span class="insight-num">'+(idx+1)+'</span>'+
            '<div class="insight-body">'+
              '<div class="insight-title-line"><span class="tag gov">'+esc(it.badge||'핵심 발견')+'</span><strong>'+esc(it.headline||'')+'</strong></div>'+
              (it.detail?'<p>'+esc(it.detail)+'</p>':'')+
            '</div>'+
          '</div>'
        ).join('')+'</div>'+
      '</section>'
    : '';

  const canFollowup=backendStatus.online&&!state.caseRef&&Boolean(d.cols?.length);
  const historyPills=state.queryHistory.length
    ? '<div class="followup-history"><span class="prompt-chip-label">질의 이력</span>'+state.queryHistory.slice(-4).map((q,i)=>'<span class="followup-pill" title="'+esc(q)+'">'+(i+1)+'. '+esc(q)+'</span>').join('')+'</div>'
    : '';
  const suggestChips=(rep.suggestedFollowups?.length)
    ? '<div class="followup-suggest"><span class="prompt-chip-label">이어서 확인해 볼 질문</span>'+rep.suggestedFollowups.slice(0,3).map(q=>'<button type="button" class="prompt-chip" data-action="use-followup-chip" data-text="'+esc(q)+'">'+esc(q)+'</button>').join('')+'</div>'
    : '';
  const followupCard=canFollowup
    ? '<section class="card followup-card">'+
        '<div class="followup-head"><h2>추가 질의 <span style="font-weight:500;color:var(--muted);font-size:12.5px">(현재 결과에서 이어서 묻기)</span></h2></div>'+
        historyPills+
        suggestChips+
        '<div id="followup-refine-stage">'+renderFollowupRefineInner()+'</div>'+
        '<div class="prompt-input-row">'+
          '<textarea id="followup-input" class="prompt-textarea" rows="1" placeholder="예: 최근 5년(2021~2025)만 다시 뽑아줘 / 상위 5개 항목만 비교해줘">'+esc(state.followupInput)+'</textarea>'+
          '<div class="refine-btn-group">'+
            '<button type="button" class="secondary-button prompt-send-btn" data-action="refine-followup">AI 다듬기</button>'+
            refineHelpTipHtml()+
            '<button type="button" class="primary-button prompt-send-btn" data-action="run-followup">추가 질의</button>'+
          '</div>'+
        '</div>'+
      '</section>'
    : '';

  return stepsBar('results')+
    '<div class="result-head"><div class="result-head-title"><h1>'+esc(rep.title)+'</h1>'+badges+'</div>'+topAction+'</div>'+
    fileBar+
    noticeBar+
    insightsHtml+
    mainCard+
    followupCard+
    extraChartsHtml+
    extraTablesHtml+
    stdSection+
    '<details class="fold-box"><summary><span>모델 · 학습 정보 보기</span></summary><div class="fold-body"><div class="detail-grid">'+
      '<div class="detail-item"><small>적용 모델 · 용도</small><p><strong>'+esc(rep.selectedModelName||rep.m.name)+'</strong> — '+esc(rep.modelReason||rep.m.easy)+'</p></div>'+
      '<div class="detail-item"><small>학습 방식</small><p>'+esc(rep.m.learning)+'</p></div>'+
      '<div class="detail-item"><small>선택 설정</small><p>'+esc(selVer)+'</p></div>'+
    '</div></div></details>'+
    '<div class="result-foot-bar">'+
      '<span class="result-foot-note">'+footNote+'</span>'+
      '<div class="source-foot-actions">'+
        '<button type="button" class="primary-button" data-action="go" data-id="home">새 파일 분석</button>'+
        '<button type="button" class="secondary-button" data-action="go" data-id="cases">범정부 사례</button>'+
      '</div></div>';
}

/* 4. 범정부·공공기관 실제 사례 — "넣은 데이터(파일) → 얻은 결과" */
function casesView(){
  const filters=['전체','에너지·설비','문서·행정','안전·영상','우리 팀'];
  const list=publicCases.filter(c=>state.caseFilter==='전체'||c.category===state.caseFilter);
  return '<div class="page-head"><div><h1>범정부 · 공공기관 활용 사례</h1><p>기관별 입력 데이터와 분석 결과 요약</p></div></div>'+
    '<section class="card trend-bar-card">'+
      '<div class="trend-head"><strong>공공기관 AI 활용 추이</strong><span>예시 분포 · 베스트 50선 집계 반영 예정</span></div>'+
      '<div class="stacked-bar" aria-hidden="true"><i style="width:45%;background:#2580f7"></i><i style="width:26%;background:#1b3c7c"></i><i style="width:16%;background:#5ba4ff"></i><i style="width:13%;background:#0ea5e9"></i></div>'+
      '<div class="trend-legend"><span><i style="background:#2580f7"></i>예측·분류 45%</span><span><i style="background:#1b3c7c"></i>문서 검색·판독 26%</span><span><i style="background:#5ba4ff"></i>수요·추세 예측 16%</span><span><i style="background:#0ea5e9"></i>영상·이상탐지 13%</span></div>'+
    '</section>'+
    '<div class="filter-row">'+filters.map(f=>'<button type="button" class="filter-pill '+(state.caseFilter===f?'active':'')+'" data-action="case-filter" data-id="'+f+'">'+f+'</button>').join('')+'</div>'+
    '<div class="insight-grid">'+list.map(c=>{
      const fname=c.customDataset?.file||(sampleDefs.find(s=>s.id===c.sampleId)?.file)||'';
      return '<article class="card insight-card">'+
        '<div class="card-tags"><span class="tag '+c.badge+'">'+esc(c.org)+'</span><span class="tag ai">'+esc(c.aiLabel)+'</span></div>'+
        '<h3>'+esc(c.title)+'</h3>'+
        '<div class="io-flow">'+
          '<div class="io-box in"><small>입력 데이터</small>'+esc(c.inputText)+(fname?'<div><span class="case-file-line">'+esc(fname)+'</span></div>':'')+'</div>'+
          '<div class="io-arrow" aria-hidden="true">→</div>'+
          '<div class="io-box out"><small>분석 결과</small>'+esc(c.outputText)+'</div>'+
        '</div>'+
        '<div class="card-btn" style="display:flex;gap:8px">'+
          '<button type="button" class="secondary-button" style="flex:1" data-action="open-case" data-id="'+c.id+'">결과 보기 →</button>'+
          (c.sourceUrl?'<a class="secondary-button" href="'+esc(c.sourceUrl)+'" target="_blank" rel="noopener noreferrer" title="'+esc(c.sourceLabel||'공식 원문')+'">원문 ↗</a>':'')+
        '</div>'+
      '</article>';
    }).join('')+'</div>';
}

/* 5. 시연 한계 · 전처리 가이드 — 시연 모델 경계 + 정형/비정형 전처리 기준 + 표준 양식 */
function guideView(){
  const code=templates[state.guideTab]||templates.md;
  return '<div class="page-head"><div><h1>시연 모델 한계 · 전처리 가이드</h1><p>경량 시연 환경의 기술적 범위와 분석 정확도를 높이기 위한 사전 전처리 기준입니다.</p></div></div>'+
    '<section class="card spec-card">'+
      '<div class="spec-card-head"><h2>1. 시연 모델 사양 및 한계</h2><span>경량 프로토타입 기준 · 대용량·다중 DB 연계는 본 플랫폼 영역</span></div>'+
      '<div class="table-wrap"><table class="spec-table"><thead><tr><th>구분</th><th>현재 시연 환경 범위</th><th>한계 및 유의 사항</th></tr></thead><tbody>'+
        '<tr><td>입력 파일 수 · 용량</td><td>단일 파일 · 최대 15MB</td><td>다중 파일 자동 조인은 미지원입니다. 여러 표(연도별·이종 표)는 사전에 단일 시트로 병합해 올리십시오.</td></tr>'+
        '<tr><td>표 학습 규모</td><td>최대 15,000행 · 전체 열명(최대 400열)</td><td>15,000행 초과 파일은 최신 15,000행 기준으로 학습하며, 고유값 40개 초과 문자 열(ID 등)은 자동 제외됩니다.</td></tr>'+
        '<tr><td>경량 ML · 질의 엔진</td><td>조건 질의(읽기 전용 Pandas) + 경량 ML(LightGBM·XGBoost·RF·Ridge·ARIMA·IF·K-Means)</td><td>조건 조회·비교는 읽기 전용 Pandas로 직접 산출하고, 예측·분류·추세·군집은 기본 경량 ML로 수행합니다.</td></tr>'+
        '<tr><td>시계열 · 문서 제약</td><td>단변량 추세 예측 · 문서 앞 6개 섹션(6,000자) Q&A</td><td>외생 변수를 포함한 복합 시계열이나 100쪽 이상 장문 전체 질의응답은 지원하지 않습니다.</td></tr>'+
        '<tr><td>Gemini 2단계 보안</td><td>원본 미전송 (열 요약·샘플 3행만 전달)</td><td>조건 질의 연산은 파일·네트워크·시스템 호출이 차단된 읽기 전용 AST 샌드박스(12초 제한) 내에서만 동작합니다.</td></tr>'+
        '<tr><td>데이터 보안 범위</td><td>공개 데이터 전용 (공공데이터포털 등)</td><td>사내 기밀·대외비·개인정보·폐지 문서는 업로드하지 마십시오.</td></tr>'+
      '</tbody></table></div>'+
    '</section>'+
    '<div class="prep-grid">'+
      '<section class="card prep-card">'+
        '<h2><span class="tag gov">정형 표</span> CSV · Excel 사전 전처리 5원칙</h2>'+
        '<ul>'+
          '<li><strong>다중 파일 사전 병합</strong> — 연도·월별 동일 구조 파일은 세로로 합치고, 서로 다른 표는 공통 키·단위를 맞춘 뒤(1:N 표는 먼저 평균·합계 집계) 단일 시트 1개로 정리하십시오.</li>'+
          '<li><strong>1행 헤더 · 요약행 제거</strong> — 1행은 고유 열 이름으로 두고, 상단 제목줄·중간 소계·합계 행·병합 셀은 삭제하십시오.</li>'+
          '<li><strong>수치 열 단위 분리</strong> — 단위(원, %, °C, kWh)는 열 이름에 적고 셀에는 숫자만 남기십시오. 결측치는 <code>0</code>으로 채우지 말고 빈칸으로 두십시오.</li>'+
          '<li><strong>날짜 형식 통일</strong> — 시계열 예측 시 <code>YYYY-MM-DD</code> 또는 <code>YYYY-MM</code> 형식으로 통일하십시오. (동일 일자 중복 행은 평균으로 자동 집계)</li>'+
          '<li><strong>타깃 누수(Leakage) 열 제거</strong> — 예측 목표와 동일한 의미의 파생 열(예: 합계·사후 판정 코드)이 포함되면 설명력이 비정상적으로 높게 왜곡됩니다.</li>'+
        '</ul>'+
        '<div class="prep-example"><strong>권장 열 구성 예</strong><br><code>기준월, 지역, 유종, 평균가격(원), 판매량(L)</code> — 1행 열명 + 단위 표기 + 순수 수치</div>'+
      '</section>'+
      '<section class="card prep-card">'+
        '<h2><span class="tag public">프롬프트 · 문서</span> 지시문 및 문서 입력 요령</h2>'+
        '<ul>'+
          '<li><strong>실제 열 이름 그대로 기재</strong> — 지시문에 파일의 정확한 열 이름을 적으면 필터·집계·목표 열 인식 정확도가 크게 높아집니다.</li>'+
          '<li><strong>지원 지시 범위</strong> — 조건 필터(<code>==, !=, &gt;, &gt;=, &lt;, &lt;=, in, contains</code>), 그룹별 평균·합계·건수 집계, 예측·분류·추세·이상치·군집, 결측치 처리 방식을 조합해 지시할 수 있습니다.</li>'+
          '<li><strong>문서(HWPX·DOCX·PDF) 2차 정제</strong> — 현행본만 업로드(폐지·초안 제외), 주민번호·연락처 마스킹, 병합 셀 해제, 이미지 캡처 표의 텍스트화 후 입력하십시오.</li>'+
          '<li><strong>인코딩 확인</strong> — CSV는 UTF-8 또는 CP949(EUC-KR)를 지원하나, 특수문자 깨짐 방지를 위해 UTF-8(BOM 포함) 저장을 권장합니다.</li>'+
        '</ul>'+
        '<div class="prep-example"><strong>지시문 작성 예</strong><br><code>지역이 서울인 데이터만 필터링해 유종별 평균가격을 비교하고 핵심 요약을 작성해줘</code></div>'+
      '</section>'+
    '</div>'+
    '<div class="traffic-grid">'+
      '<section class="card traffic-card good"><span class="traffic-dot"><i></i>즉시 입력 가능</span><strong>CSV · JSON · MD · TXT</strong><p>구조가 명확해 별도 변환 없이 바로 인식됩니다.</p></section>'+
      '<section class="card traffic-card mid"><span class="traffic-dot"><i></i>표 추출 권장</span><strong>Excel · HTML</strong><p>HTML 파일 업로드 시 표를 CSV로 자동 추출합니다.</p></section>'+
      '<section class="card traffic-card conv"><span class="traffic-dot"><i></i>표준 변환 권장</span><strong>HWPX · DOCX · PPTX · PDF</strong><p>병합 셀·이미지가 많아 MD·JSON으로 정리하면 인식률이 향상됩니다.</p></section>'+
    '</div>'+
    '<div class="ba-grid">'+
      '<section class="ba-box bad"><span class="ba-head">✕ 정리 전 (인식률 저하)</span>'+
        '<pre class="ba-sample">[대외비] - 3쪽 - 2024년(구버전)\n구분 | 설비현황(병합셀) | 비고\n펌프 | 11 | 16 | (그림 캡처 표)\n※ 세부 수치 별첨 이미지 참조</pre>'+
        '<span class="ba-note">병합 셀, 이미지 내 수치, 폐지된 구버전이 혼재되어 오답 원인이 됩니다.</span></section>'+
      '<div class="ba-arrow" aria-hidden="true">→</div>'+
      '<section class="ba-box good"><span class="ba-head">✓ 정리 후 (권장 표준)</span>'+
        '<pre class="ba-sample">제목: 2026년 1분기 설비 점검 (현행)\n| 구분 | 우선점검(건) | 관찰필요(건) |\n| 펌프 | 11 | 16 |\n핵심: 가동 2,000h 이상 설비 우선 확인</pre>'+
        '<span class="ba-note">제목·기준일·현행 여부와 단일 구조 표로 정리되어 정확도가 높아집니다.</span></section>'+
    '</div>'+
    '<details class="fold-box"><summary><span>표준 양식 보기 (MD · JSON 복사 및 다운로드)</span></summary><div class="fold-body">'+
      '<div class="code-head"><div class="code-tabs">'+
        '<button type="button" class="filter-pill '+(state.guideTab==='md'?'active':'')+'" data-action="guide-tab" data-id="md">Markdown (.md)</button>'+
        '<button type="button" class="filter-pill '+(state.guideTab==='json'?'active':'')+'" data-action="guide-tab" data-id="json">JSON (.json)</button>'+
      '</div><div style="display:flex;gap:8px">'+
        '<button type="button" class="secondary-button" data-action="copy-tpl" style="min-height:36px;font-size:13px">복사</button>'+
        '<button type="button" class="primary-button" data-action="down-tpl" style="min-height:36px;font-size:13px">양식 다운로드</button>'+
      '</div></div>'+
      '<pre class="code-block">'+esc(code)+'</pre>'+
    '</div></details>'+
    '<div class="bottom-actions"><button type="button" class="primary-button" data-action="go" data-id="home">파일 분석으로 이동 →</button></div>';
}

/* 6. AI 모델 목록 — 모델별 용도·버전 선택 */
const modelGroups=['전체','예측·분류','추세','이상·그룹','문서','사진·음성'];
function modelFiltersHtml(){
  return modelGroups.map(g=>'<button type="button" class="filter-pill '+(state.modelFilter===g?'active':'')+'" data-action="model-filter" data-id="'+g+'">'+g+'</button>').join('');
}
function modelGridHtml(){
  const q=state.query.trim().toLowerCase();
  const list=modelList.filter(m=>(state.modelFilter==='전체'||m.group===state.modelFilter)&&[m.name,m.type,m.easy,m.learning,...m.versions].join(' ').toLowerCase().includes(q));
  return list.length?list.map(m=>{
    const cur=getModelVersion(m.id);
    return '<article class="card model-card"><div class="model-card-top"><h3>'+esc(m.name)+'</h3><span class="tag ai">'+esc(m.type)+'</span></div>'+
      '<p>'+esc(m.easy)+'</p>'+
      '<div class="ver-row"><span>버전 선택</span><div class="ver-pills" role="group" aria-label="'+esc(m.name)+' 버전 선택">'+
        m.versions.map(v=>'<button type="button" class="ver-pill-btn" data-action="pick-catalog-ver" data-model-id="'+m.id+'" data-ver="'+esc(v)+'" aria-pressed="'+(v===cur)+'">'+esc(v)+'</button>').join('')+
      '</div></div>'+
      '<details><summary>학습 방식</summary><p>'+esc(m.learning)+'</p></details></article>';
  }).join(''):'<p class="quiet-note" style="grid-column:1/-1;margin:20px 0">일치하는 모델이 없습니다.</p>';
}
function modelsView(){
  return '<div class="page-head"><div><h1>AI 모델 · 버전 목록</h1><p>업무 유형별 적용 모델과 버전을 확인하고 선택할 수 있습니다.</p></div></div>'+
    '<div class="search-row"><input id="model-search" class="search-input" type="search" placeholder="모델명, 버전, 업무 검색 (예: XGBoost, v2.1, 요약)" value="'+esc(state.query)+'"></div>'+
    '<div id="model-filters" class="filter-row">'+modelFiltersHtml()+'</div>'+
    '<div id="model-grid" class="model-grid">'+modelGridHtml()+'</div>';
}
function refreshModels(){
  const f=document.querySelector('#model-filters'),g=document.querySelector('#model-grid');
  if(f)f.innerHTML=modelFiltersHtml();
  if(g)g.innerHTML=modelGridHtml();
}

/* CSV 기초 통계 (실제 브라우저 계산) */
function csvNumber(v){
  if(!v)return null;
  const c=/^[+-]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(v)?v.replaceAll(',',''):v;
  if(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(c))return null;
  const n=Number(c);
  return Number.isFinite(n)?n:null;
}
function csvStats(d){
  return d.cols.map((label,i)=>{
    let missing=0;const nums=[];
    for(const r of d.rows){if(!r[i])missing++;else{const n=csvNumber(r[i]);if(n!==null)nums.push(n);}}
    const count=d.rows.length-missing;
    const base={label,i,missing,count,type:count?'문자':'빈 열'};
    if(!nums.length)return base;
    if(nums.length!==count)return {...base,type:'혼합'};
    nums.sort((a,b)=>a-b);
    const mid=Math.floor(count/2);
    return {...base,type:'숫자',min:nums[0],max:nums[count-1],mean:nums.reduce((a,b)=>a+b,0)/count,median:count%2?nums[mid]:(nums[mid-1]+nums[mid])/2};
  });
}
function fmtNum(n){return n==null?'—':n.toLocaleString('ko-KR',{maximumSignificantDigits:6});}
function isTabularCalculable(d){return Boolean(d&&!d.sample&&d.cols?.length&&d.rows?.length);}

function statsView(){
  const d=state.dataset;
  if(!d?.stats)return setupView();
  const nums=d.stats.filter(s=>s.type==='숫자');
  const opts=nums.map(s=>'<option value="'+s.i+'">'+esc(s.label)+'</option>').join('');
  return stepsBar('stats')+
    '<div class="page-head"><div><h1>기초 통계 결과</h1><p>'+esc(d.file)+' · 브라우저에서 직접 계산한 값입니다.</p></div><button type="button" class="secondary-button" data-action="go" data-id="setup">돌아가기</button></div>'+
    '<section class="card" style="overflow:hidden;margin-bottom:16px"><div class="table-wrap"><table><thead><tr><th>열 이름</th><th>유형</th><th class="num">값 있음</th><th class="num">빈칸</th><th class="num">평균</th><th class="num">중앙값</th><th class="num">최솟값</th><th class="num">최댓값</th></tr></thead><tbody>'+
      d.stats.map(s=>'<tr><td><strong>'+esc(s.label)+'</strong></td><td>'+s.type+'</td><td class="num">'+fmtNum(s.count)+'</td><td class="num">'+fmtNum(s.missing)+'</td><td class="num">'+fmtNum(s.mean)+'</td><td class="num">'+fmtNum(s.median)+'</td><td class="num">'+fmtNum(s.min)+'</td><td class="num">'+fmtNum(s.max)+'</td></tr>').join('')+
    '</tbody></table></div></section>'+
    (nums.length>=2?'<section class="card" style="padding:20px"><h2>두 숫자 열 관계 보기</h2><div class="pair-row"><label>첫 번째 열<select id="csv-x">'+opts+'</select></label><label>두 번째 열<select id="csv-y">'+opts+'</select></label><button type="button" class="secondary-button" data-action="csv-pair">관계 계산</button></div><div id="pair-result" role="status"></div></section>':'');
}

function csvPair(d,i,j){
  if(i===j)return '서로 다른 열을 선택하십시오.';
  let n=0,mx=0,my=0,xx=0,yy=0,xy=0;
  for(const r of d.rows){
    const x=csvNumber(r[i]),y=csvNumber(r[j]);
    if(x===null||y===null)continue;
    n++;const dx=x-mx,dy=y-my;mx+=dx/n;my+=dy/n;xx+=dx*(x-mx);yy+=dy*(y-my);xy+=dx*(y-my);
  }
  if(n<2||!xx||!yy)return '관계를 계산할 숫자 데이터가 부족합니다.';
  const r=Math.max(-1,Math.min(1,xy/Math.sqrt(xx*yy)));
  return '상관계수 '+r.toFixed(3)+' ('+(Math.abs(r)>=0.7?'뚜렷한 관계':Math.abs(r)>=0.3?'보통 관계':'약한 관계')+' · '+n+'행 기준)';
}

/* 파일 파싱 & 다운로드 유틸 */
function parseCsv(text,maxRows=15001,maxCols=1000){
  const rows=[];let row=[],cell='',quoted=false,closed=false;
  const pushCell=()=>{if(row.length<maxCols)row.push(cell.trim());cell='';closed=false;};
  const pushRow=()=>{
    pushCell();
    if(row.some(Boolean)){
      if(!rows.length){
        rows.push(row);
      }else if(rows.length<maxRows){
        const w=rows[0].length;
        if(row.length<w){while(row.length<w)row.push('');}
        else if(row.length>w){row.length=w;}
        rows.push(row);
      }
    }
    row=[];
  };
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(quoted){if(c!=='"')cell+=c;else if(text[i+1]==='"'){cell+='"';i++;}else{quoted=false;closed=true;}}
    else if(c===',')pushCell();
    else if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;pushRow();if(rows.length>=maxRows)break;}
    else if(c==='"'&&!cell&&!closed)quoted=true;
    else cell+=c;
  }
  if((row.length||cell||closed)&&rows.length<maxRows)pushRow();
  if(rows.length<2)throw Error('첫 행에 열 이름이 포함된 CSV 파일인지 확인하십시오.');
  return rows;
}
function toCsv(cols,rows){return '\uFEFF'+[cols,...rows].map(r=>r.map(v=>{const s=String(v??'');return /[",\r\n]/.test(s)?'"'+s.replaceAll('"','""')+'"':s;}).join(',')).join('\r\n');}
function downloadFile(name,text,mime){
  const url=URL.createObjectURL(new Blob([text],{type:mime}));
  const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function copyText(text,msg){
  try{
    if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(text);
    else{const t=document.createElement('textarea');t.value=text;t.style.position='fixed';t.style.opacity='0';document.body.appendChild(t);t.select();document.execCommand('copy');t.remove();}
    toast(msg);
  }catch{toast('복사에 실패했습니다. 저장 버튼을 사용하십시오.');}
}

async function readSlice(f,maxBytes=2*1024*1024){
  const blob=f.size>maxBytes&&f.slice?f.slice(0,maxBytes):f;
  const bytes=await blob.arrayBuffer();
  try{return {text:new TextDecoder('utf-8',{fatal:true}).decode(bytes),truncated:f.size>maxBytes};}
  catch{return {text:new TextDecoder('euc-kr').decode(bytes),truncated:f.size>maxBytes};}
}

function extractHtmlTable(html){
  try{
    const doc=new DOMParser().parseFromString(html,'text/html');
    let mergedCells=0;
    for(const cell of doc.querySelectorAll('th,td')){
      const cs=Number(cell.getAttribute('colspan')||1),rs=Number(cell.getAttribute('rowspan')||1);
      if(cs>1||rs>1)mergedCells++;
    }
    const text=(doc.body?.textContent||'').replace(/\s+\n/g,'\n').trim();
    for(const t of doc.querySelectorAll('table')){
      const trs=[...t.querySelectorAll('tr')].map(tr=>[...tr.querySelectorAll('th,td')].map(c=>c.textContent.replace(/\s+/g,' ').trim())).filter(r=>r.some(Boolean));
      if(trs.length>=2){
        const n=Math.max(...trs.map(r=>r.length));
        const cols=trs[0].map((c,i)=>c||'열 '+(i+1));while(cols.length<n)cols.push('열 '+(cols.length+1));
        const rows=trs.slice(1).map(r=>{const c=r.slice(0,n);while(c.length<n)c.push('');return c;});
        return {cols,rows,mergedCells,text};
      }
    }
    return {text,mergedCells};
  }catch{return {text:html,mergedCells:0};}
}

let readSeq=0;
async function acceptFile(f,extraSourceFiles=null){
  const seq=++readSeq;
  if(!f)return;
  const ext=(f.name.includes('.')?f.name.split('.').pop():'').toLowerCase();
  if(!supportedExts.includes(ext)){toast('지원하지 않는 파일 형식입니다.');return;}
  let uploadBlob=null;
  if(f.size<=12*1024*1024){
    try{const ab=await f.arrayBuffer();if(seq!==readSeq)return;uploadBlob=new Blob([ab],{type:f.type||'application/octet-stream'});}catch{}
  }
  const sourceFiles=Array.isArray(extraSourceFiles)&&extraSourceFiles.length
    ? extraSourceFiles
    : [{name:f.name,size:formatBytes(f.size),ext,included:true}];
  const d={file:f.name,name:f.name,ext,sample:false,rawFile:f,rawFiles:[f],sourceFiles,uploadBlob,rawText:'',size:formatBytes(f.size),cols:[],rows:[],tasks:[],textPreview:'',textLength:0,htmlTableExtracted:false,parsedInBrowser:false,docInfo:null};
  if(ext==='csv'){
    try{
      const res=await readSlice(f,6*1024*1024);if(seq!==readSeq)return;
      let raw=res.text.replace(/^\uFEFF/,'');
      if(res.truncated){const i=raw.lastIndexOf('\n');if(i>0)raw=raw.slice(0,i);}
      d.rawText=raw.slice(0,120000);
      const rows=parseCsv(raw);
      d.cols=rows.shift().map((c,i)=>c||'열 '+(i+1));d.rows=rows;d.parsedInBrowser=true;
    }catch(e){
      if(backendStatus.online){d.tasks=['comprehensive','classify','predict','forecast','anomaly','cluster'];}
      else{toast(e.message||'CSV 파일을 읽지 못했습니다.');return;}
    }
  }else if(ext==='xlsx'&&window.EDEngine){
    try{
      const buf=uploadBlob?await uploadBlob.arrayBuffer():await f.arrayBuffer();if(seq!==readSeq)return;
      const parsed=await window.EDEngine.parseXlsx(buf);if(seq!==readSeq)return;
      d.cols=parsed.cols;d.rows=parsed.rows;d.parsedInBrowser=true;
      d.tasks=['classify','predict','forecast','anomaly','cluster'];
    }catch(e){toast(e.message||'Excel(XLSX) 추출에 실패했습니다.');d.tasks=['classify','predict','forecast','anomaly'];}
  }else if(ext==='hwpx'&&window.EDEngine){
    try{
      const buf=uploadBlob?await uploadBlob.arrayBuffer():await f.arrayBuffer();if(seq!==readSeq)return;
      const doc=await window.EDEngine.parseHwpx(buf);if(seq!==readSeq)return;
      d.rawText=doc.text.slice(0,120000);d.textLength=doc.text.length;d.textPreview=doc.text.slice(0,2000);
      d.docInfo=doc;d.parsedInBrowser=true;d.tasks=['text'];
    }catch(e){toast(e.message||'HWPX 본문 추출에 실패했습니다.');d.tasks=['text'];}
  }else if(ext==='docx'&&window.EDEngine){
    try{
      const buf=uploadBlob?await uploadBlob.arrayBuffer():await f.arrayBuffer();if(seq!==readSeq)return;
      const doc=await window.EDEngine.parseDocx(buf);if(seq!==readSeq)return;
      d.rawText=doc.text.slice(0,120000);d.textLength=doc.text.length;d.textPreview=doc.text.slice(0,2000);
      d.docInfo=doc;d.parsedInBrowser=true;d.tasks=['text'];
    }catch(e){toast(e.message||'DOCX 본문 추출에 실패했습니다.');d.tasks=['text'];}
  }else if(ext==='json'||ext==='jsonl'){
    try{
      const res=await readSlice(f);if(seq!==readSeq)return;
      d.rawText=res.text.slice(0,120000);
      d.textLength=res.text.length;d.textPreview=res.text.slice(0,2000);
      const parsed=ext==='jsonl'?res.text.split(/\r?\n/).filter(Boolean).slice(0,100).map(l=>JSON.parse(l)):(!res.truncated?JSON.parse(res.text):null);
      if(Array.isArray(parsed)&&parsed[0]&&typeof parsed[0]==='object'){
        d.cols=[...new Set(parsed.slice(0,30).flatMap(o=>Object.keys(o||{})))].slice(0,40);
        d.rows=parsed.slice(0,2000).map(o=>d.cols.map(k=>o?.[k]==null?'':typeof o[k]==='object'?JSON.stringify(o[k]):String(o[k])));
        d.parsedInBrowser=true;
      }
      d.tasks=d.cols.length?['classify','predict','anomaly','cluster','text']:['text'];
    }catch{d.tasks=['text'];}
  }else if(ext==='html'||ext==='htm'){
    try{
      const res=await readSlice(f);if(seq!==readSeq)return;
      const ex=extractHtmlTable(res.text);
      d.rawText=(ex.text||res.text).slice(0,120000);
      d.docInfo={mergedCells:ex.mergedCells||0,tables:ex.cols?.length?[[ex.cols,...ex.rows.slice(0,30)]]:[],paragraphs:(ex.text||'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean),headings:[]};
      if(ex.cols?.length){d.cols=ex.cols;d.rows=ex.rows;d.htmlTableExtracted=true;d.parsedInBrowser=true;d.tasks=['classify','predict','anomaly','cluster','text'];}
      else{d.textLength=(ex.text||'').length;d.textPreview=(ex.text||'').slice(0,2000);d.parsedInBrowser=true;d.tasks=['text'];}
    }catch{d.tasks=['text'];}
  }else if(['md','markdown','txt','xml'].includes(ext)){
    try{const res=await readSlice(f,512*1024);if(seq!==readSeq)return;d.rawText=res.text.slice(0,120000);d.textLength=res.text.length;d.textPreview=res.text.slice(0,2000);d.parsedInBrowser=true;}catch{}
    d.tasks=['text'];
  }else if(['xlsx','xls'].includes(ext))d.tasks=['classify','predict','forecast','anomaly'];
  else if(['png','jpg','jpeg','webp'].includes(ext))d.tasks=['image'];
  else if(['wav','mp3','m4a'].includes(ext))d.tasks=['audio'];
  else d.tasks=['text'];
  openDataset(d);
  if(!extraSourceFiles){
    toast(d.htmlTableExtracted?'HTML 표를 추출했습니다.':d.parsedInBrowser?ext.toUpperCase()+' 파일을 브라우저에서 추출했습니다.':'파일을 불러왔습니다.');
  }
}

async function parseTabularForMerge(f){
  const ext=(f.name.includes('.')?f.name.split('.').pop():'').toLowerCase();
  if(ext==='csv'){
    const res=await readSlice(f,6*1024*1024);
    let raw=res.text.replace(/^\uFEFF/,'');
    if(res.truncated){const i=raw.lastIndexOf('\n');if(i>0)raw=raw.slice(0,i);}
    const rows=parseCsv(raw);
    const cols=rows.shift().map((c,i)=>c||'열 '+(i+1));
    return {file:f.name,size:f.size,ext,cols,rows};
  }
  if(ext==='xlsx'&&window.EDEngine){
    const buf=await f.arrayBuffer();
    const parsed=await window.EDEngine.parseXlsx(buf);
    return {file:f.name,size:f.size,ext,cols:parsed.cols,rows:parsed.rows};
  }
  return null;
}

async function parseDocSnippetForBundle(f){
  const ext=(f.name.includes('.')?f.name.split('.').pop():'').toLowerCase();
  try{
    if(ext==='hwpx'&&window.EDEngine){
      const doc=await window.EDEngine.parseHwpx(await f.arrayBuffer());
      return {text:doc.text||'',headings:doc.headings||[],tables:doc.tables||[],mergedCells:doc.mergedCells||0};
    }
    if(ext==='docx'&&window.EDEngine){
      const doc=await window.EDEngine.parseDocx(await f.arrayBuffer());
      return {text:doc.text||'',headings:doc.headings||[],tables:doc.tables||[],mergedCells:doc.mergedCells||0};
    }
    if(['md','markdown','txt','xml','json','jsonl'].includes(ext)){
      const res=await readSlice(f,256*1024);
      return {text:res.text||'',headings:[],tables:[],mergedCells:0};
    }
    if(ext==='html'||ext==='htm'){
      const res=await readSlice(f,256*1024);
      const ex=extractHtmlTable(res.text);
      return {text:ex.text||res.text||'',headings:[],tables:ex.cols?.length?[[ex.cols,...ex.rows.slice(0,20)]]:[],mergedCells:ex.mergedCells||0};
    }
  }catch{}
  return {text:'',headings:[],tables:[],mergedCells:0};
}

function mergeTabularDatasets(parsedList){
  const first=parsedList[0];
  const baseSet=new Set(first.cols);
  const allSimilar=parsedList.slice(1).every(p=>{
    const hit=p.cols.filter(c=>baseSet.has(c)).length;
    const minNeeded=Math.max(2,Math.ceil(Math.max(first.cols.length,p.cols.length)*0.6));
    return hit>=minNeeded||(first.cols.length===1&&hit===1);
  });
  if(allSimilar){
    const mergedCols=[...first.cols];
    for(const p of parsedList.slice(1)){
      for(const c of p.cols){if(!mergedCols.includes(c))mergedCols.push(c);}
    }
    const mergedRows=[];
    for(const p of parsedList){
      const idxMap=mergedCols.map(c=>p.cols.indexOf(c));
      for(const r of p.rows){
        if(mergedRows.length>=15000)break;
        mergedRows.push(idxMap.map(idx=>idx>=0?(r[idx]??''):''));
      }
    }
    return {mode:'vertical',cols:mergedCols,rows:mergedRows};
  }
  // Try common key horizontal merge (e.g. shared '연도', '지역', '기준년월' column)
  const commonCols=first.cols.filter(c=>parsedList.slice(1).every(p=>p.cols.includes(c)));
  if(commonCols.length>=1){
    const keyCol=commonCols[0];
    const keyIdx0=first.cols.indexOf(keyCol);
    const rowMap=new Map();
    const mergedCols=[...first.cols];
    for(const r of first.rows){
      const k=String(r[keyIdx0]??'').trim();
      if(k&&!rowMap.has(k))rowMap.set(k,[...r]);
    }
    for(let fi=1;fi<parsedList.length;fi++){
      const p=parsedList[fi];
      const kIdx=p.cols.indexOf(keyCol);
      const addCols=p.cols.map((c,i)=>({c,i})).filter(x=>x.i!==kIdx);
      const colStart=mergedCols.length;
      for(const x of addCols){
        const name=mergedCols.includes(x.c)?(x.c+'_'+(fi+1)):x.c;
        mergedCols.push(name);
      }
      const pMap=new Map();
      for(const r of p.rows){
        const k=String(r[kIdx]??'').trim();
        if(k&&!pMap.has(k))pMap.set(k,r);
      }
      for(const [k,row] of rowMap.entries()){
        const pr=pMap.get(k);
        for(let j=0;j<addCols.length;j++){
          row[colStart+j]=pr?(pr[addCols[j].i]??''):'';
        }
      }
    }
    return {mode:'key',keyCol,cols:mergedCols,rows:[...rowMap.values()].slice(0,15000)};
  }
  return null;
}

async function acceptFiles(fileList){
  const files=[...(fileList||[])].filter(Boolean).slice(0,10);
  if(!files.length)return;
  if(files.length===1){await acceptFile(files[0]);return;}
  const seq=++readSeq;
  const tabExts=['csv','xlsx','xls'];
  const docExts=['hwpx','hwp','docx','doc','pdf','txt','md','markdown','html','htm','xml','json','jsonl','pptx','ppt'];
  const getExt=f=>(f.name.includes('.')?f.name.split('.').pop():'').toLowerCase();

  // 1) Zero-click server auto-preprocessing for 2+ tabular files (CSV/XLSX/XLS)
  const tabFiles=files.filter(f=>tabExts.includes(getExt(f)));
  if(tabFiles.length>=2&&backendStatus.online){
    const totalBytes=tabFiles.reduce((a,f)=>a+(f.size||0),0);
    if(totalBytes<=15*1024*1024){
      toast(tabFiles.length+'개 표 파일을 자동으로 정리하고 있습니다...');
      try{
        const fd=new FormData();
        tabFiles.forEach(f=>fd.append('files',f,f.name));
        const res=await fetch(apiBase+'/api/prepare-tables',{method:'POST',body:fd});
        if(seq!==readSeq)return;
        if(res.ok){
          const data=await res.json();
          if(seq!==readSeq)return;
          const sizeMap=new Map(files.map(f=>[f.name,formatBytes(f.size)]));
          const tabNameSet=new Set(tabFiles.map(f=>f.name));
          const serverFiles=Array.isArray(data.source_files)?data.source_files:[];
          const serverMap=new Map(serverFiles.map(s=>[s.name,s]));
          const sourceFiles=files.map(f=>{
            const sf=serverMap.get(f.name);
            if(sf)return {name:f.name,size:sizeMap.get(f.name)||'',ext:getExt(f),included:sf.included!==false,note:sf.note||''};
            return {name:f.name,size:sizeMap.get(f.name)||'',ext:getExt(f),included:tabNameSet.has(f.name),note:tabNameSet.has(f.name)?'포함됨':'표 형식 아님'};
          });
          if(data.mode==='separate'&&Array.isArray(data.tables)&&data.tables.length>=2){
            let firstCols=[],firstRows=[];
            try{
              const pr=parseCsv(String(data.tables[0].csv_text||'').replace(/^\uFEFF/,''));
              if(pr.length>=2){firstCols=pr.shift().map((c,i)=>c||'열 '+(i+1));firstRows=pr;}
            }catch{}
            const d={
              file:data.filename||(tabFiles[0].name+' 외 '+(data.tables.length-1)+'건'),
              name:data.filename||(tabFiles[0].name+' 외 '+(data.tables.length-1)+'건'),
              ext:'csv',
              sample:false,
              rawFile:null,
              rawFiles:tabFiles,
              sourceFiles,
              multiTables:data.tables,
              separateTables:true,
              preprocessSummary:data.summary_line||('공통 연결 기준이 없어 '+data.tables.length+'개 파일을 각각 나누어 분석합니다'),
              uploadBlob:null,
              rawText:'',
              size:formatBytes(totalBytes),
              cols:firstCols,
              rows:firstRows,
              mergedCount:data.tables.length,
              tasks:['comprehensive'],
              textPreview:'',
              textLength:0,
              htmlTableExtracted:false,
              parsedInBrowser:true,
              docInfo:null
            };
            openDataset(d);
            toast(d.preprocessSummary);
            return;
          }
          if(data.merged_csv){
            const pr=parseCsv(String(data.merged_csv).replace(/^\uFEFF/,''));
            const mCols=pr.length?pr.shift().map((c,i)=>c||'열 '+(i+1)):(data.columns||[]);
            const mRows=pr;
            const label=data.filename||(tabFiles[0].name.replace(/\.[^.]+$/,'')+' 외 '+(tabFiles.length-1)+'건 통합.csv');
            const d={
              file:label,
              name:label,
              ext:'csv',
              sample:false,
              rawFile:null,
              rawFiles:tabFiles,
              sourceFiles,
              multiTables:null,
              separateTables:false,
              preprocessSummary:data.summary_line||'',
              uploadBlob:new Blob([data.merged_csv],{type:'text/csv;charset=utf-8'}),
              rawText:String(data.merged_csv).slice(0,120000),
              size:formatBytes(totalBytes),
              cols:mCols,
              rows:mRows,
              mergedCount:sourceFiles.filter(s=>s.included!==false).length,
              tasks:['comprehensive','classify','predict','forecast','anomaly','cluster'],
              textPreview:'',
              textLength:0,
              htmlTableExtracted:false,
              parsedInBrowser:true,
              docInfo:null
            };
            openDataset(d);
            toast(data.summary_line||(tabFiles.length+'개 파일을 자동으로 통합했습니다.'));
            return;
          }
        }
      }catch{}
    }
  }

  // 1-b) Offline / fallback browser merge for 2+ CSV/XLSX files
  const parsed=[];
  const tabNames=new Set();
  let totalTabBytes=0;
  for(const f of files){
    try{
      const item=await parseTabularForMerge(f);
      if(seq!==readSeq)return;
      if(item){parsed.push(item);tabNames.add(f.name);totalTabBytes+=f.size||0;}
    }catch{}
  }
  if(parsed.length>=2){
    const merged=mergeTabularDatasets(parsed);
    if(!merged){
      const sf=files.map((f,idx)=>({name:f.name,size:formatBytes(f.size),ext:getExt(f),included:idx===0,note:idx===0?'적용됨':'열 구조 상이'}));
      await acceptFile(files[0],sf);
      toast('열 구조와 공통 열이 달라 자동 병합할 수 없어 첫 번째 파일만 불러왔습니다.');
      return;
    }
    const label=parsed[0].file.replace(/\.[^.]+$/,'')+' 외 '+(parsed.length-1)+'건 병합.csv';
    const csvStr=toCsv(merged.cols,merged.rows);
    const sourceFiles=files.map(f=>({
      name:f.name,
      size:formatBytes(f.size),
      ext:getExt(f),
      included:tabNames.has(f.name),
      note:tabNames.has(f.name)?'병합됨':'표 형식 아님'
    }));
    const d={
      file:label,
      name:label,
      ext:'csv',
      sample:false,
      rawFile:null,
      rawFiles:files.filter(f=>tabNames.has(f.name)),
      sourceFiles,
      uploadBlob:new Blob([csvStr],{type:'text/csv;charset=utf-8'}),
      rawText:csvStr.slice(0,120000),
      size:formatBytes(totalTabBytes),
      cols:merged.cols,
      rows:merged.rows,
      mergedCount:parsed.length,
      tasks:['comprehensive','classify','predict','forecast','anomaly','cluster'],
      textPreview:'',
      textLength:0,
      htmlTableExtracted:false,
      parsedInBrowser:true,
      docInfo:null
    };
    openDataset(d);
    toast(merged.mode==='key'
      ? parsed.length+'개 표 파일을 공통 열('+merged.keyCol+') 기준으로 병합했습니다.'
      : parsed.length+'개 표 파일을 세로 병합했습니다.');
    return;
  }

  // 2) Multi-document bundle (HWPX, DOCX, PDF, TXT, MD, HTML, JSON 등 2개 이상)
  const docFiles=files.filter(f=>docExts.includes(getExt(f)));
  if(docFiles.length>=2){
    let totalBytes=0;
    const chunks=[];
    const allHeadings=[];
    const allTables=[];
    let mergedCells=0;
    let parsedAny=false;
    for(let i=0;i<docFiles.length;i++){
      const f=docFiles[i];
      totalBytes+=f.size||0;
      const sn=await parseDocSnippetForBundle(f);
      if(seq!==readSeq)return;
      if(sn.text){
        parsedAny=true;
        chunks.push('=== [문서 '+(i+1)+'] '+f.name+' ===\n'+sn.text.slice(0,30000));
      }else{
        chunks.push('=== [문서 '+(i+1)+'] '+f.name+' ===\n(서버 분석 시 본문 자동 추출)');
      }
      allHeadings.push(...(sn.headings||[]));
      allTables.push(...(sn.tables||[]));
      mergedCells+=sn.mergedCells||0;
    }
    const combinedText=chunks.join('\n\n');
    const docNameSet=new Set(docFiles.map(f=>f.name));
    const sourceFiles=files.map(f=>({
      name:f.name,
      size:formatBytes(f.size),
      ext:getExt(f),
      included:docNameSet.has(f.name),
      note:docNameSet.has(f.name)?'통합 문서 포함':'문서 형식 아님'
    }));
    const label=docFiles[0].name.replace(/\.[^.]+$/,'')+' 외 '+(docFiles.length-1)+'건';
    const d={
      file:label,
      name:label,
      ext:'docs',
      sample:false,
      rawFile:docFiles[0],
      rawFiles:docFiles,
      sourceFiles,
      uploadBlob:new Blob([combinedText],{type:'text/plain;charset=utf-8'}),
      rawText:combinedText.slice(0,120000),
      size:formatBytes(totalBytes),
      cols:[],
      rows:[],
      mergedCount:docFiles.length,
      tasks:['text'],
      textPreview:combinedText.slice(0,2500),
      textLength:combinedText.length,
      htmlTableExtracted:false,
      parsedInBrowser:parsedAny,
      docInfo:{
        headings:allHeadings.slice(0,20),
        tables:allTables.slice(0,10),
        paragraphs:combinedText.split(/\r?\n/).map(s=>s.trim()).filter(Boolean).slice(0,200),
        mergedCells
      }
    };
    openDataset(d);
    toast(docFiles.length+'개 문서를 함께 불러왔습니다.');
    return;
  }

  // Fallback for mixed unsupported multi-selection
  const sf=files.map((f,idx)=>({name:f.name,size:formatBytes(f.size),ext:getExt(f),included:idx===0,note:idx===0?'적용됨':'형식 혼합 미반영'}));
  await acceptFile(files[0],sf);
  toast('서로 다른 형식의 파일이 섞여 첫 번째 파일만 불러왔습니다.');
}

let activeModalBlobUrl=null;
function revokeModalUrl(){
  if(activeModalBlobUrl){URL.revokeObjectURL(activeModalBlobUrl);activeModalBlobUrl=null;}
}

function openRawFile(){
  const d=state.dataset;
  if(!d?.rawFile){toast('연결된 로컬 원본 파일이 없습니다.');return;}
  const browserViewable=['pdf','png','jpg','jpeg','webp','txt','md','markdown','json','jsonl','html','htm','xml','wav','mp3','m4a'];
  const url=URL.createObjectURL(d.rawFile);
  if(browserViewable.includes(d.ext)){
    const win=window.open(url,'_blank','noopener');
    if(!win){
      const a=document.createElement('a');a.href=url;a.download=d.file;document.body.appendChild(a);a.click();a.remove();
      toast('팝업이 차단되어 파일을 내려받았습니다.');
    }
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  }else{
    const a=document.createElement('a');a.href=url;a.download=d.file;document.body.appendChild(a);a.click();a.remove();
    toast(d.ext.toUpperCase()+' 형식은 브라우저에서 직접 열 수 없어 파일로 내려받았습니다.');
    setTimeout(()=>URL.revokeObjectURL(url),10000);
  }
}

function downloadOriginalSource(){
  const d=state.dataset;
  if(!d)return;
  if(d.rawFile){
    const url=URL.createObjectURL(d.rawFile);
    const a=document.createElement('a');a.href=url;a.download=d.file;document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),10000);
    toast('원본 파일을 내려받았습니다.');
    return;
  }
  if(d.cols?.length&&d.rows?.length){
    const fname=(d.file||'sample.csv').replace(/\.[^.]+$/,'')+'.csv';
    downloadFile(fname,toCsv(d.cols,d.rows),'text/csv;charset=utf-8');
    toast('샘플 원본 데이터를 CSV로 내려받았습니다.');
    return;
  }
  if(d.textPreview){
    const fname=(d.file||'sample.txt').replace(/\.[^.]+$/,'')+'.txt';
    downloadFile(fname,d.textPreview,'text/plain;charset=utf-8');
    toast('샘플 문서를 TXT로 내려받았습니다.');
  }
}

function openSourceModal(){
  const d=state.dataset;
  if(!d)return;
  const sdlg=document.querySelector('#source-dialog');
  const titleEl=document.querySelector('#source-title');
  const metaEl=document.querySelector('#source-meta');
  const bodyEl=document.querySelector('#source-body');
  const footEl=document.querySelector('#source-foot');
  revokeModalUrl();

  titleEl.textContent=(d.sample?'샘플 원본: ':'원본 문서: ')+(d.file||d.name);
  const metaParts=[d.ext?.toUpperCase(),d.size,d.cols?.length?d.rows.length.toLocaleString()+'행 · '+d.cols.length+'열':d.textLength?'약 '+d.textLength.toLocaleString()+'자':''].filter(Boolean);
  metaEl.textContent=metaParts.join(' · ');

  if(d.rawFile&&['png','jpg','jpeg','webp'].includes(d.ext)){
    activeModalBlobUrl=URL.createObjectURL(d.rawFile);
    bodyEl.innerHTML='<img src="'+activeModalBlobUrl+'" alt="'+esc(d.file)+'">';
  }else if(d.rawFile&&['wav','mp3','m4a'].includes(d.ext)){
    activeModalBlobUrl=URL.createObjectURL(d.rawFile);
    bodyEl.innerHTML='<div class="empty-source"><p style="margin-bottom:12px">업로드한 음성 원본입니다.</p><audio controls src="'+activeModalBlobUrl+'" style="width:100%"></audio></div>';
  }else if(d.separateTables&&d.multiTables?.length>1){
    bodyEl.innerHTML=d.multiTables.map((t,idx)=>{
      let cols=t.columns||[],rows=[];
      try{const pr=parseCsv(String(t.csv_text||'').replace(/^\uFEFF/,''));if(pr.length>=2){cols=pr.shift();rows=pr;}}catch{}
      const showCols=cols.slice(0,20);
      return '<div style="padding:14px 16px;border-bottom:1px solid var(--line)"><strong style="display:block;font-size:13.5px;margin-bottom:8px;color:var(--blue)">파일 '+(idx+1)+'. '+esc(t.filename)+' ('+t.rows.toLocaleString()+'행 · '+t.cols+'열)</strong>'+
        '<div class="table-wrap"><table><thead><tr>'+showCols.map(c=>'<th>'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+
          rows.slice(0,15).map(r=>'<tr>'+showCols.map((_,i)=>'<td>'+esc(r[i]??'')+'</td>').join('')+'</tr>').join('')+
        '</tbody></table></div></div>';
    }).join('');
  }else if(d.cols?.length&&d.rows?.length){
    const limit=Math.min(d.rows.length,200);
    const showCols=d.cols.slice(0,50);
    const capNote=(d.rows.length>limit||d.cols.length>50)
      ? '<p class="empty-source" style="padding:12px 16px">전체 '+d.rows.length.toLocaleString()+'행 · '+d.cols.length+'열 중 상위 '+limit+'행 · 앞 '+showCols.length+'열만 미리보기로 표시했습니다.</p>'
      : '';
    bodyEl.innerHTML='<div class="table-wrap"><table><thead><tr>'+showCols.map(c=>'<th>'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+
      d.rows.slice(0,limit).map(r=>'<tr>'+showCols.map((_,i)=>'<td>'+esc(r[i]??'')+'</td>').join('')+'</tr>').join('')+
    '</tbody></table></div>'+capNote;
  }else if(d.rawText||d.textPreview){
    bodyEl.innerHTML='<pre>'+esc(d.rawText||d.textPreview)+'</pre>';
  }else{
    bodyEl.innerHTML='<div class="empty-source"><p><strong>'+esc(d.file)+'</strong> ('+esc((d.ext||'').toUpperCase())+') 파일은 브라우저 내 텍스트 미리보기를 지원하지 않는 형식입니다.</p><p style="margin-top:8px">아래 <strong>원본 파일 열기</strong> 버튼으로 PDF는 새 탭에서 열고, HWPX·DOCX·PPTX·Excel 파일은 내려받아 확인할 수 있습니다.</p></div>';
  }

  const leftBtns=[];
  if(d.rawFile)leftBtns.push('<button type="button" class="primary-button" data-action="open-raw-file">원본 파일 열기 ↗</button>');
  leftBtns.push('<button type="button" class="secondary-button" data-action="download-source">원본 내려받기</button>');
  if(state.caseRef?.sourceUrl){
    leftBtns.push('<a class="secondary-button" href="'+esc(state.caseRef.sourceUrl)+'" target="_blank" rel="noopener noreferrer">'+esc(state.caseRef.sourceLabel||'공식 사례 원문')+' ↗</a>');
  }
  footEl.innerHTML='<div class="source-foot-actions">'+leftBtns.join('')+'</div><button type="button" class="secondary-button" data-action="close-source">닫기</button>';
  sdlg.showModal();
}

function openDataset(d,opts={}){
  state.dataset=d;
  state.caseRef=opts.caseRef||null;
  const tasks=availableTasks(d);
  state.task=opts.task||d.defaultTask||tasks[0]||'text';
  state.model=opts.model||taskDefs[state.task].models[0];
  const numCols=window.EDEngine?window.EDEngine.getNumericCols(d):[];
  state.targetCol=numCols.length?window.EDEngine.pickDefaultTargetCol(d,numCols):null;
  state.prompt='';
  state.refinedPrompt='';
  state.refinedTechSpec='';
  state.refinedMode='';
  state.refinedReplacements=[];
  state.promptChat=[];
  state.refiningPrompt=false;
  state.followupInput='';
  state.followupRefined='';
  state.followupTechSpec='';
  state.followupReplacements=[];
  state.followupReply='';
  state.refiningFollowup=false;
  state.queryHistory=[];
  state.apiResult=null;
  state.apiDoc=null;
  state.stdTab='md';
  state.showAllModels=false;
  state.result=Boolean(opts.openResults);
  go(opts.openResults?'results':'setup');
}

let timer=null;
let activeAbort=null;
let refineSeq=0;
let followupRefineSeq=0;

function updatePromptStage(){
  const stage=document.querySelector('#prompt-assistant-stage');
  if(stage){
    stage.innerHTML=renderPromptChatInner();
    const log=document.querySelector('#prompt-chat-log');
    if(log)log.scrollTop=log.scrollHeight;
  }
  const btn=document.querySelector('[data-action="refine-prompt"]');
  if(btn){
    btn.disabled=Boolean(state.refiningPrompt);
    btn.textContent=state.refiningPrompt?'다듬는 중...':'AI 다듬기';
  }
  const ta=document.querySelector('#prompt-input');
  if(ta&&state.refinedPrompt&&!ta.value){
    ta.placeholder='조건을 더 좁히려면 추가 입력 (예: 최근 5년만 · 상위 5개만)';
  }
}

function updateFollowupRefineStage(){
  const stage=document.querySelector('#followup-refine-stage');
  if(stage)stage.innerHTML=renderFollowupRefineInner();
  const btn=document.querySelector('[data-action="refine-followup"]');
  if(btn){
    btn.disabled=Boolean(state.refiningFollowup);
    btn.textContent=state.refiningFollowup?'다듬는 중...':'AI 다듬기';
  }
}

function buildRefineSchema(d){
  if(d.separateTables&&d.multiTables?.length>1){
    const columns=d.multiTables.flatMap(t=>(t.columns||[]).slice(0,30).map(c=>'['+t.filename+'] '+c)).slice(0,250);
    const sampleRows=d.multiTables.slice(0,3).map(t=>Object.assign({'_파일명':t.filename},(t.sample_rows&&t.sample_rows[0])||{}));
    return {columns,sampleRows};
  }
  const sampleRows=(d.rows||[]).slice(0,2).map(r=>{
    const obj={};
    (d.cols||[]).slice(0,25).forEach((c,i)=>{obj[c]=r[i]??'';});
    return obj;
  });
  return {columns:(d.cols||[]).slice(0,250),sampleRows};
}

async function submitFollowupRefine(rawText){
  if(state.refiningFollowup)return;
  const text=(rawText??state.followupInput??'').trim();
  const d=state.dataset;
  if(!text||!d||!backendStatus.online){
    if(!text)toast('다듬을 추가 질의 내용을 먼저 입력해 주십시오.');
    return;
  }
  const seq=++followupRefineSeq;
  state.refiningFollowup=true;
  updateFollowupRefineStage();
  const schema=buildRefineSchema(d);
  const history=state.queryHistory.slice(-4).map(q=>({role:'user',text:q}));
  if(state.followupRefined){
    history.push({role:'refined_current',text:state.followupRefined});
  }
  try{
    const res=await fetch(apiBase+'/api/refine-prompt',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({
        filename:d.file||d.name||'data.csv',
        columns:schema.columns,
        sample_rows:schema.sampleRows,
        user_input:text,
        history
      })
    });
    if(seq!==followupRefineSeq)return;
    if(!res.ok)throw new Error('HTTP '+res.status);
    const data=await res.json();
    if(seq!==followupRefineSeq)return;
    state.followupRefined=(data.refined_prompt||text).trim();
    state.followupTechSpec=(data.technical_spec||'').trim();
    state.followupReplacements=Array.isArray(data.replacements)?data.replacements:[];
    state.followupReply=(data.assistant_reply||'').trim();
    state.followupInput='';
    const ta=document.querySelector('#followup-input');
    if(ta)ta.value='';
  }catch{
    if(seq!==followupRefineSeq)return;
    state.followupRefined=text;
    state.followupTechSpec='';
    state.followupReplacements=[];
    state.followupReply='';
  }finally{
    if(seq===followupRefineSeq){
      state.refiningFollowup=false;
      updateFollowupRefineStage();
    }
  }
}

async function submitPromptRefine(rawText,isChatTurn=true){
  if(state.refiningPrompt)return;
  const text=(rawText??state.prompt??'').trim();
  const d=state.dataset;
  if(!text||!d||!backendStatus.online){
    if(!text){state.refinedPrompt='';state.refinedTechSpec='';state.refinedMode='';state.refinedReplacements=[];state.refiningPrompt=false;updatePromptStage();}
    return;
  }
  const userTurns=state.promptChat.filter(m=>m.role==='user');
  if(userTurns.length&&userTurns[userTurns.length-1].text===text&&state.refinedPrompt){
    toast('직전과 동일한 입력입니다. 이 상태로 결과 보기를 눌러 실행하십시오.');
    return;
  }
  if(userTurns.length>=5){
    toast('요청이 충분히 구체화되었습니다. 결과 보기를 실행하거나 초기화 후 새로 입력하십시오.');
    return;
  }
  const seq=++refineSeq;
  if(isChatTurn){
    state.promptChat=[...state.promptChat,{role:'user',text}].slice(-10);
    state.prompt='';
    const ta=document.querySelector('#prompt-input');
    if(ta)ta.value='';
  }
  state.refiningPrompt=true;
  updatePromptStage();

  const schema=buildRefineSchema(d);
  const history=state.promptChat.slice(-6).map(m=>({role:m.role,text:m.text}));
  if(state.refinedPrompt){
    history.push({role:'refined_current',text:state.refinedPrompt});
  }
  try{
    const res=await fetch(apiBase+'/api/refine-prompt',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({
        filename:d.file||d.name||'data.csv',
        columns:schema.columns,
        sample_rows:schema.sampleRows,
        user_input:text,
        history
      })
    });
    if(seq!==refineSeq)return;
    if(!res.ok)throw new Error('HTTP '+res.status);
    const data=await res.json();
    if(seq!==refineSeq)return;
    state.refinedPrompt=(data.refined_prompt||text).trim();
    state.refinedTechSpec=(data.technical_spec||'').trim();
    state.refinedMode=(data.execution_mode||'조건 조회 · 비교').trim();
    state.refinedReplacements=Array.isArray(data.replacements)?data.replacements:[];
    if(isChatTurn&&data.assistant_reply){
      state.promptChat=[...state.promptChat,{role:'ai',text:data.assistant_reply}].slice(-10);
    }
  }catch{
    if(seq!==refineSeq)return;
    state.refinedPrompt=text;
    state.refinedTechSpec='';
    state.refinedMode='조건 조회 · 비교';
    state.refinedReplacements=[];
  }finally{
    if(seq===refineSeq){
      state.refiningPrompt=false;
      updatePromptStage();
    }
  }
}

function runFollowup(rawQ){
  const typed=(rawQ??state.followupInput??'').trim();
  const q=(typed||state.followupRefined||'').trim();
  if(!q){toast('추가 질의 내용을 입력해 주십시오.');return;}
  const prevBase=(state.refinedPrompt||state.prompt||'').trim();
  const prevSummary=(state.apiResult?.report_summary||'').trim().slice(0,220);
  const combined=prevBase
    ? '[이전 분석 요청] '+prevBase+'\n[추가 질의] '+q+'\n(이전 분석의 기준과 맥락을 유지하면서 추가 질의 조건을 반영해 다시 계산해 주십시오.)'
    : (prevSummary
      ? '[직전 분석 요약] '+prevSummary+'\n[추가 질의] '+q
      : q);
  state.queryHistory=[...state.queryHistory,q].slice(-6);
  state.refinedPrompt=combined;
  state.refinedTechSpec=(!typed&&state.followupTechSpec)?state.followupTechSpec:'';
  state.prompt='';
  state.followupInput='';
  state.followupRefined='';
  state.followupTechSpec='';
  state.followupReplacements=[];
  state.followupReply='';
  state.refiningFollowup=false;
  runDemo(true);
}

function buildUploadBlob(d){
  if(d.uploadBlob)return {blob:d.uploadBlob,filename:d.file||'upload.dat'};
  if(d.rawFile)return {blob:d.rawFile,filename:d.file||d.rawFile.name||'upload.dat'};
  if(d.cols?.length&&d.rows?.length){
    const fname=(d.file||'sample.csv').replace(/\.[^.]+$/,'')+'.csv';
    return {blob:new Blob([toCsv(d.cols,d.rows.slice(0,15000))],{type:'text/csv;charset=utf-8'}),filename:fname};
  }
  if(d.rawText||d.textPreview){
    const fname=(d.file||'document.txt').replace(/\.[^.]+$/,'')+'.txt';
    return {blob:new Blob([d.rawText||d.textPreview],{type:'text/plain;charset=utf-8'}),filename:fname};
  }
  return null;
}

async function fetchWithRetry(url,opts){
  try{
    return await fetch(url,opts);
  }catch(err){
    if(err?.name==='AbortError')throw err;
    await new Promise(r=>setTimeout(r,1200));
    return await fetch(url,opts);
  }
}

async function runDemo(isFollowup=false){
  if(timer||activeAbort)return;
  const d=state.dataset;
  if(!d)return;
  if(!isFollowup){
    const firstQ=(state.refinedPrompt||state.prompt||'').trim();
    state.queryHistory=firstQ?[firstQ]:[];
  }
  state.apiResult=null;
  state.apiDoc=null;

  const isTabular=['comprehensive','classify','forecast','anomaly','predict','cluster'].includes(state.task);
  const isDoc=state.task==='text';
  const canCallCloud=backendStatus.online&&!state.caseRef&&(isTabular||isDoc);

  if(!canCallCloud){
    content.innerHTML=stepsBar('setup')+'<section class="card loading-box"><h2>분석 중입니다</h2><div class="loading-track"><i></i></div><button type="button" class="secondary-button" data-action="cancel-demo">취소</button></section>';
    timer=setTimeout(()=>{timer=null;state.result=true;go('results');},350);
    return;
  }

  const effectivePrompt=(state.refinedPrompt||state.prompt||'').trim();
  const backendPrompt=(effectivePrompt&&state.refinedTechSpec)
    ? (effectivePrompt+'\n[내부 참고 정보] '+state.refinedTechSpec)
    : effectivePrompt;
  const statusText=isDoc
    ? '문서를 정리하고 있습니다'
    : (effectivePrompt
      ? '요청하신 내용을 분석하고 있습니다'
      : '데이터를 분석하고 있습니다');
  content.innerHTML=stepsBar('setup')+'<section class="card loading-box"><h2>'+esc(statusText)+'</h2><p style="font-size:13px;color:var(--muted);margin-top:8px">데이터를 확인하고 결과를 정리하고 있습니다. 잠시만 기다려 주십시오.</p><div class="loading-track"><i></i></div><button type="button" class="secondary-button" data-action="cancel-demo">취소</button></section>';

  const ctrl=new AbortController();
  activeAbort=ctrl;
  const timeoutId=setTimeout(()=>ctrl.abort(),75000);
  try{
    let res;
    if(isTabular&&d.separateTables&&d.multiTables?.length>1){
      res=await fetchWithRetry(apiBase+'/api/analyze-multi',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({
          tables:d.multiTables.map(t=>({filename:t.filename,csv_text:t.csv_text})),
          prompt:backendPrompt,
          task:state.task||'comprehensive',
          model:state.model||'auto',
          access_code:state.accessCode||''
        }),
        signal:ctrl.signal
      });
    }else if(isTabular&&d.cols?.length&&d.rows?.length){
      const targetName=(state.task!=='comprehensive'&&Number.isInteger(state.targetCol)&&d.cols?.[state.targetCol])?d.cols[state.targetCol]:'';
      const csvText=toCsv(d.cols,d.rows.slice(0,15000)).replace(/^\uFEFF/,'');
      res=await fetchWithRetry(apiBase+'/api/analyze-json',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({
          filename:(d.file||'data.csv').replace(/\.[^.]+$/,'')+'.csv',
          csv_text:csvText,
          prompt:backendPrompt,
          task:state.task||'comprehensive',
          model:state.model||'auto',
          target_col:targetName,
          access_code:state.accessCode||''
        }),
        signal:ctrl.signal
      });
    }else if(isDoc&&d.rawFiles?.length>1){
      const totalSize=d.rawFiles.reduce((a,f)=>a+(f?.size||0),0);
      if(totalSize>15*1024*1024){
        throw new Error('전체 파일 크기가 15MB를 초과합니다.');
      }
      const fd=new FormData();
      d.rawFiles.slice(0,10).forEach(f=>fd.append('files',f,f.name));
      fd.append('department','미지정');
      fd.append('prompt',backendPrompt);
      fd.append('access_code',state.accessCode||'');
      res=await fetchWithRetry(apiBase+'/api/document/refine-multi',{method:'POST',body:fd,signal:ctrl.signal});
    }else{
      const upload=buildUploadBlob(d);
      if(!upload){clearTimeout(timeoutId);activeAbort=null;state.result=true;go('results');return;}
      if(upload.blob.size>15*1024*1024){
        throw new Error('파일 크기가 15MB를 초과합니다.');
      }
      const fd=new FormData();
      fd.append('file',upload.blob,upload.filename);
      fd.append('prompt',backendPrompt);
      fd.append('access_code',state.accessCode||'');
      let endpoint='/api/analyze';
      if(isDoc){
        endpoint='/api/document/refine';
        fd.append('department','미지정');
      }else{
        fd.append('task',state.task||'comprehensive');
        fd.append('model',state.model||'auto');
        const targetName=(state.task!=='comprehensive'&&Number.isInteger(state.targetCol)&&d.cols?.[state.targetCol])?d.cols[state.targetCol]:'';
        fd.append('target_col',targetName);
      }
      res=await fetchWithRetry(apiBase+endpoint,{method:'POST',body:fd,signal:ctrl.signal});
    }
    clearTimeout(timeoutId);
    if(activeAbort!==ctrl)return;
    activeAbort=null;
    if(!res.ok){
      let detail='서버 분석 오류 ('+res.status+')';
      try{const err=await res.json();if(err?.detail)detail=err.detail;}catch{}
      throw new Error(detail);
    }
    const data=await res.json();
    if(isDoc)state.apiDoc=data;
    else state.apiResult=data;
    state.result=true;
    go('results');
  }catch(err){
    clearTimeout(timeoutId);
    const wasAborted=activeAbort===null||err?.name==='AbortError';
    activeAbort=null;
    if(wasAborted&&!ctrl.signal.aborted){return;}
    if(err?.name==='AbortError'){
      toast('분석 요청이 취소되었거나 응답 시간을 초과했습니다.');
      render(true);
      return;
    }
    toast((err?.message||'Cloud Run 호출 실패')+' — 브라우저 계산 결과로 전환합니다.');
    state.result=true;
    go('results');
  }
}

function toast(msg){
  const t=document.querySelector('#toast');t.textContent=msg;t.style.display='block';
  clearTimeout(toast.t);toast.t=setTimeout(()=>t.style.display='none',2800);
}

function getPage(){
  const p=location.hash.slice(1);
  if((p==='setup'||p==='results'||p==='stats')&&!state.dataset)return 'home';
  if(p==='results'&&!state.result)return 'setup';
  return Object.hasOwn(pages,p)?p:'home';
}

function render(focus=false){
  if(timer){clearTimeout(timer);timer=null;}
  if(activeAbort){const c=activeAbort;activeAbort=null;c.abort();}
  const p=getPage();
  document.title=pages[p]+' | Easy Data Analysis';
  const bc=document.querySelector('#breadcrumbs');
  if(bc){
    if(p==='setup'||p==='results'||p==='stats'){
      bc.innerHTML='<a class="crumb-parent" href="#home">파일 분석</a><span class="crumb-sep">›</span><strong id="current-page">'+esc(pages[p])+'</strong>';
    }else if(p==='cases'||p==='guide'||p==='models'){
      bc.innerHTML='<span style="color:var(--muted);font-weight:550">Reference</span><span class="crumb-sep">›</span><strong id="current-page">'+esc(pages[p])+'</strong>';
    }else{
      bc.innerHTML='<span style="color:var(--muted);font-weight:550">Workspace</span><span class="crumb-sep">›</span><strong id="current-page">'+esc(pages[p])+'</strong>';
    }
  }
  document.querySelectorAll('.nav-link').forEach(a=>{
    const active=a.dataset.page===({setup:'home',results:'home',stats:'home'}[p]||p);
    a.classList.toggle('active',active);
    if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  });
  content.innerHTML=({home:homeView,setup:setupView,results:resultsView,stats:statsView,cases:casesView,guide:guideView,models:modelsView})[p]();
  const z=document.querySelector('#dropzone'),inp=document.querySelector('#local-file');
  if(z&&inp){
    inp.addEventListener('change',()=>{const list=[...inp.files];inp.value='';acceptFiles(list);});
    z.addEventListener('dragover',e=>{e.preventDefault();z.classList.add('dragover');});
    z.addEventListener('dragleave',()=>z.classList.remove('dragover'));
    z.addEventListener('drop',e=>{e.preventDefault();z.classList.remove('dragover');acceptFiles(e.dataTransfer.files);});
  }
  if(focus){window.scrollTo(0,0);content.focus({preventScroll:true});}
}

function go(p){
  closeNav();
  if(location.hash==='#'+p||(!location.hash&&p==='home'))render(true);
  else location.hash=p;
}
function closeNav(){
  document.querySelector('#sidebar').classList.remove('open');
  document.querySelector('#mobile-menu').setAttribute('aria-expanded','false');
}

function exportChartPng(){
  const svg=document.querySelector('#result-chart-wrap svg');
  const d=state.dataset;
  if(!svg||!d){toast('저장할 차트를 찾지 못했습니다.');return;}
  const rep=buildResultData(d);
  const base=(d.name||d.file||'chart').replace(/\.[^.]+$/,'').replace(/[^\w가-힣-]+/g,'_');
  const clone=svg.cloneNode(true);
  clone.setAttribute('xmlns','http://www.w3.org/2000/svg');
  clone.setAttribute('width','920');
  clone.setAttribute('height','440');
  clone.style.fontFamily='"Pretendard","Noto Sans KR","Malgun Gothic",Arial,sans-serif';
  const svgData=new XMLSerializer().serializeToString(clone);
  const svgUrl=URL.createObjectURL(new Blob([svgData],{type:'image/svg+xml;charset=utf-8'}));
  const img=new Image();
  img.onload=()=>{
    try{
      const canvas=document.createElement('canvas');
      canvas.width=1000;canvas.height=540;
      const ctx=canvas.getContext('2d');
      ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.fillStyle='#172733';ctx.font='700 26px "Pretendard","Noto Sans KR","Malgun Gothic",sans-serif';
      ctx.fillText(rep.title,40,48);
      ctx.drawImage(img,40,72,920,440);
      URL.revokeObjectURL(svgUrl);
      canvas.toBlob(blob=>{
        if(!blob){toast('PNG 변환에 실패했습니다.');return;}
        const url=URL.createObjectURL(blob);
        const a=document.createElement('a');a.href=url;a.download=base+'_차트.png';document.body.appendChild(a);a.click();a.remove();
        setTimeout(()=>URL.revokeObjectURL(url),5000);
        toast('보고서용 차트 이미지(PNG)를 저장했습니다.');
      },'image/png');
    }catch{
      URL.revokeObjectURL(svgUrl);
      downloadFile(base+'_차트.svg',svgData,'image/svg+xml;charset=utf-8');
      toast('차트를 SVG 이미지로 저장했습니다.');
    }
  };
  img.onerror=()=>{
    URL.revokeObjectURL(svgUrl);
    downloadFile(base+'_차트.svg',svgData,'image/svg+xml;charset=utf-8');
    toast('차트를 SVG 이미지로 저장했습니다.');
  };
  img.src=svgUrl;
}

function exportReport(type){
  const d=state.dataset;if(!d)return;
  const rep=buildResultData(d),total=rep.values.reduce((a,b)=>a+Math.max(0,Number(b)||0),0)||1;
  const selVer=getModelVersion(rep.m.id);
  const modelLabel=rep.selectedModelName||rep.m.name;
  const base=(d.name||d.file||'result').replace(/\.[^.]+$/,'').replace(/[^\w가-힣-]+/g,'_');
  if(type==='md'){
    const text=[
      '# '+rep.title,'',
      '- 적용 모델: '+modelLabel+(rep.isCloudMl?'':' ('+selVer+')'),
      ...(rep.oneLine?['- 요약: '+rep.oneLine]:[]),
      '','| 구분 | 수치 | 비중 |','| --- | ---: | ---: |',
      ...rep.labels.map((l,i)=>'| '+l+' | '+rep.values[i].toLocaleString()+rep.unit+' | '+(Math.max(0,rep.values[i])/total*100).toFixed(1)+'% |')
    ].join('\n');
    copyText(text,'보고서용 표를 클립보드에 복사했습니다.');
  }else if(type==='csv'){
    downloadFile(base+'_요약.csv',toCsv(['구분','수치','단위','비중(%)'],rep.labels.map((l,i)=>[l,rep.values[i],rep.unit,(Math.max(0,rep.values[i])/total*100).toFixed(1)])),'text/csv;charset=utf-8');
    toast('요약표 CSV를 저장했습니다.');
  }else{
    const payload=state.apiResult
      ? state.apiResult
      : {title:rep.title,file:d.file,model:modelLabel,version:selVer,computed_in_browser:Boolean(rep.isReal),items:rep.labels.map((l,i)=>({label:l,value:rep.values[i],unit:rep.unit,share_pct:Number((Math.max(0,rep.values[i])/total*100).toFixed(1))}))};
    downloadFile(base+'_결과.json',JSON.stringify(payload,null,2),'application/json;charset=utf-8');
    toast('데이터 레이크용 JSON을 저장했습니다.');
  }
}

function buildFormalReportHtml(d,rep){
  const now=new Date();
  const pad=n=>String(n).padStart(2,'0');
  const dateStr=now.getFullYear()+'-'+pad(now.getMonth()+1)+'-'+pad(now.getDate());
  const dateTimeStr=dateStr+' '+pad(now.getHours())+':'+pad(now.getMinutes());
  const baseName=(d.name||d.file||'analysis_report').replace(/\.[^.]+$/,'').replace(/[^\w가-힣-]+/g,'_');
  const dataScale=d.cols?.length
    ? d.rows.length.toLocaleString()+'행 · '+d.cols.length+'열'+(d.size?' ('+d.size+')':'')
    : (d.textLength?'약 '+d.textLength.toLocaleString()+'자':'-');
  const modeLabel=rep.isQuery
    ? 'Python 조건 질의 연산 (읽기 전용 Pandas)'
    : rep.isCloudMl
      ? 'Python 경량 ML 실제 학습 · 검증'
      : rep.isReal
        ? '브라우저 내부 계산'
        : '공공기관 활용 사례 시연';
  const modelLabel=rep.selectedModelName||rep.m.name;
  const mainChartSvg=(rep.chartType==='line'||state.task==='forecast')
    ? svgLineChart(rep.labels,rep.values,rep.unit,rep.forecastFromIdx)
    : svgBarChart(rep.labels,rep.values,rep.unit);

  const hasNeg=rep.values.some(v=>(Number(v)||0)<0);
  const sumPos=rep.values.reduce((a,b)=>a+Math.max(0,Number(b)||0),0)||1;
  const mainRowsHtml=rep.labels.map((l,i)=>{
    const v=Number(rep.values[i])||0;
    const share=hasNeg?'-':(Math.max(0,v)/sumPos*100).toFixed(1)+'%';
    return '<tr><td class="c-idx">'+(i+1)+'</td><td><strong>'+esc(l)+'</strong></td><td class="num">'+v.toLocaleString()+esc(rep.unit)+'</td><td class="num">'+share+'</td></tr>';
  }).join('');

  const queryTrace=state.queryHistory?.length
    ? state.queryHistory
    : ((state.refinedPrompt||state.prompt||'').trim()?[state.refinedPrompt||state.prompt]:[]);
  const querySectionHtml=queryTrace.length
    ? '<div class="info-note"><strong>분석 질의 내용</strong><ol class="q-list">'+queryTrace.map(q=>'<li>'+esc(q)+'</li>').join('')+'</ol></div>'
    : '<div class="info-note"><strong>분석 기준</strong><p>별도 요청 없이 선택한 분석 항목('+esc(taskDefs[state.task]?.label||'전체 한눈에 보기')+') 기준으로 파일 전체 열을 자동 분석했습니다.</p></div>';

  const noticeHtml=rep.notice
    ? '<div class="warn-note"><strong>추론 · 전처리 참고</strong> '+esc(rep.notice)+'</div>'
    : '';

  const topVal=rep.values.length?Number(rep.values[0]||0).toLocaleString()+rep.unit:'-';
  const topLabel=rep.labels[0]||'-';
  const kpiHtml='<div class="kpi-grid">'+
    '<div class="kpi-box"><small>분석 대상 규모</small><strong>'+esc(d.cols?.length?d.rows.length.toLocaleString()+'행 · '+d.cols.length+'열':(rep.kpi1?.[1]||'-'))+'</strong></div>'+
    '<div class="kpi-box"><small>적용 엔진 · 모델</small><strong>'+esc(modelLabel)+'</strong></div>'+
    '<div class="kpi-box"><small>최상위 산출 항목</small><strong>'+esc(String(topLabel).slice(0,18))+'</strong></div>'+
    '<div class="kpi-box"><small>대표 수치</small><strong>'+esc(topVal)+'</strong></div>'+
  '</div>';

  const extraChartsBlock=(rep.extraCharts?.length)
    ? '<div class="sub-charts">'+rep.extraCharts.map((ch,idx)=>{
        const svg=ch.type==='line'
          ? svgLineChart(ch.labels||[],ch.values||[],ch.unit||'',ch.forecast_from_idx)
          : svgBarChart(ch.labels||[],ch.values||[],ch.unit||'');
        return '<figure class="chart-card"><figcaption>그림 3-'+(idx+2)+'. '+esc(ch.title||'보조 분석 차트')+'</figcaption><div class="svg-wrap">'+svg+'</div></figure>';
      }).join('')+'</div>'
    : '';

  let tblSeq=1;
  const primaryTableBlock='<div class="tbl-block"><h3>표 4-'+(tblSeq++)+'. 핵심 지표 요약 ('+esc(rep.title)+')</h3>'+
    '<table class="data-tbl"><thead><tr><th style="width:48px">순번</th><th>구분</th><th class="num" style="width:130px">수치</th><th class="num" style="width:90px">비중</th></tr></thead><tbody>'+mainRowsHtml+'</tbody></table></div>';

  const extraTablesList=rep.extraTables?.length
    ? rep.extraTables
    : (rep.extraRows?.length&&rep.extraCols?.length?[{title:rep.extraTitle||'상세 계산 내역',columns:rep.extraCols,rows:rep.extraRows}]:[]);
  const extraTablesBlock=extraTablesList.map(t=>
    '<div class="tbl-block"><h3>표 4-'+(tblSeq++)+'. '+esc(t.title)+'</h3>'+
    '<table class="data-tbl"><thead><tr>'+t.columns.map(c=>'<th>'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+
      t.rows.map(r=>'<tr>'+r.map((cell,i)=>'<td>'+(i===0?'<strong>'+esc(cell)+'</strong>':esc(cell))+'</td>').join('')+'</tr>').join('')+
    '</tbody></table></div>'
  ).join('');

  return '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<title>'+esc(rep.title)+' — 분석 결과 보고서</title>'+
    '<style>'+
      '@page{size:A4;margin:15mm 16mm 17mm 16mm}'+
      '*{box-sizing:border-box}'+
      'body{margin:0;background:#e6ecf4;color:#182230;font-family:"Pretendard","Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif;font-size:10.5pt;line-height:1.6;-webkit-print-color-adjust:exact;print-color-adjust:exact}'+
      '.toolbar{position:sticky;top:0;z-index:20;background:#162b4d;color:#fff;padding:10px 20px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;box-shadow:0 2px 10px rgba(15,23,42,.18)}'+
      '.toolbar-left{display:flex;align-items:center;gap:10px;font-size:13px;font-weight:700}'+
      '.toolbar-badge{background:#2580f7;color:#fff;font-size:11px;padding:3px 8px;border-radius:999px}'+
      '.toolbar-actions{display:flex;gap:8px;flex-wrap:wrap}'+
      '.tb-btn{border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.1);color:#fff;border-radius:8px;padding:7px 14px;font-size:12.5px;font-weight:650;cursor:pointer}'+
      '.tb-btn:hover{background:rgba(255,255,255,.2)}'+
      '.tb-btn.primary{background:#2580f7;border-color:#2580f7}'+
      '.tb-btn.primary:hover{background:#1b6fe0}'+
      '.page{width:210mm;min-height:297mm;margin:22px auto 40px;background:#fff;padding:18mm 18mm 20mm;box-shadow:0 8px 30px rgba(15,23,42,.12);border-radius:4px}'+
      '.doc-header{border-top:4px solid #1b3c7c;padding-top:14px;margin-bottom:18px;border-bottom:1.5px solid #cbd5e1;padding-bottom:14px}'+
      '.doc-top-meta{display:flex;justify-content:space-between;align-items:center;font-size:9.5pt;color:#475569;margin-bottom:6px;font-weight:600}'+
      '.doc-tag{color:#1b3c7c;letter-spacing:.02em}'+
      'h1{margin:0 0 12px;font-size:19pt;line-height:1.3;color:#0f172a;letter-spacing:-.02em;word-break:keep-all}'+
      '.meta-tbl{width:100%;border-collapse:collapse;font-size:9.2pt;margin-top:6px}'+
      '.meta-tbl th{background:#f1f5f9;color:#334155;font-weight:700;padding:6px 10px;border:1px solid #cbd5e1;text-align:left;width:16%}'+
      '.meta-tbl td{padding:6px 10px;border:1px solid #cbd5e1;color:#0f172a;width:34%;word-break:break-word}'+
      '.sec{margin-top:18px}'+
      'h2{font-size:12.5pt;color:#1b3c7c;margin:0 0 10px;padding-bottom:5px;border-bottom:1.5px solid #1b3c7c;display:flex;align-items:center;gap:6px;page-break-after:avoid;break-after:avoid}'+
      'h3{font-size:10.5pt;color:#1e293b;margin:14px 0 6px;page-break-after:avoid;break-after:avoid}'+
      '.exec-box{background:#f4f8ff;border:1px solid #c7ddfb;border-left:4px solid #2580f7;border-radius:6px;padding:12px 14px;font-size:10.5pt;line-height:1.68;color:#0f172a;word-break:keep-all}'+
      '.kpi-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:10px;break-inside:avoid}'+
      '.kpi-box{border:1px solid #dbe4f0;border-radius:6px;padding:9px 10px;background:#fafcff}'+
      '.kpi-box small{display:block;font-size:8.3pt;color:#64748b;margin-bottom:3px;font-weight:600}'+
      '.kpi-box strong{display:block;font-size:10.5pt;color:#0f172a;word-break:keep-all}'+
      '.info-note{background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:10px 14px;font-size:9.8pt}'+
      '.info-note strong{display:block;color:#1e293b;margin-bottom:4px;font-size:9.5pt}'+
      '.info-note p{margin:0;color:#334155}'+
      '.q-list{margin:4px 0 0 18px;padding:0;color:#1e293b}'+
      '.q-list li{margin:2px 0;white-space:pre-line}'+
      '.warn-note{margin-top:8px;background:#fffbeb;border:1px solid #fde68a;border-radius:6px;padding:8px 12px;font-size:9.2pt;color:#854d0e}'+
      '.chart-card{margin:0 0 12px;border:1px solid #dbe4f0;border-radius:6px;padding:12px 14px;background:#fff;break-inside:avoid;page-break-inside:avoid}'+
      '.chart-card figcaption{font-size:9.5pt;font-weight:700;color:#334155;margin-bottom:8px}'+
      '.svg-wrap svg{width:100%;height:auto;max-height:290px;display:block}'+
      '.sub-charts{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:8px}'+
      '.tbl-block{margin-bottom:14px}'+
      '.data-tbl{width:100%;border-collapse:collapse;font-size:9pt;border-top:2px solid #1b3c7c}'+
      '.data-tbl thead{display:table-header-group}'+
      '.data-tbl th{background:#f1f5f9;color:#1e293b;font-weight:700;padding:7px 9px;border-bottom:1.5px solid #cbd5e1;border-right:1px solid #e2e8f0;text-align:left}'+
      '.data-tbl th:last-child,.data-tbl td:last-child{border-right:none}'+
      '.data-tbl td{padding:6px 9px;border-bottom:1px solid #e2e8f0;border-right:1px solid #eef2f7;vertical-align:top;word-break:keep-all}'+
      '.data-tbl tbody tr:nth-child(even){background:#f8fafc}'+
      '.data-tbl tr{break-inside:avoid;page-break-inside:avoid}'+
      '.num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}'+
      '.c-idx{text-align:center;color:#64748b}'+
      '.method-list{margin:0;padding-left:18px;font-size:9.5pt;color:#334155;line-height:1.65}'+
      '.doc-footer{margin-top:24px;padding-top:10px;border-top:1px solid #cbd5e1;display:flex;justify-content:space-between;font-size:8.5pt;color:#64748b}'+
      '@media print{body{background:#fff}.toolbar{display:none!important}.page{width:auto;min-height:auto;margin:0;padding:0;box-shadow:none;border-radius:0}}'+
    '</style></head><body>'+
    '<div class="toolbar no-print">'+
      '<div class="toolbar-left"><span class="toolbar-badge">A4 보고서</span><span>'+esc(rep.title)+'</span></div>'+
      '<div class="toolbar-actions">'+
        '<button type="button" class="tb-btn primary" onclick="window.print()">PDF 저장 / 인쇄</button>'+
        '<button type="button" class="tb-btn" onclick="exportDoc()">한글·워드(.doc) 저장</button>'+
        '<button type="button" class="tb-btn" onclick="exportHtml()">HTML 저장</button>'+
        '<button type="button" class="tb-btn" onclick="window.close()">닫기</button>'+
      '</div>'+
    '</div>'+
    '<article class="page" id="report-root">'+
      '<header class="doc-header">'+
        '<div class="doc-top-meta"><span class="doc-tag">데이터 기반 분석 결과 보고서</span><span>작성일: '+esc(dateStr)+'</span></div>'+
        '<h1>'+esc(rep.title)+'</h1>'+
        '<table class="meta-tbl"><tbody>'+
          '<tr><th>분석 대상 파일</th><td>'+esc(d.file||d.name)+'</td><th>데이터 규모</th><td>'+esc(dataScale)+'</td></tr>'+
          '<tr><th>분석 방식</th><td>'+esc(modeLabel)+'</td><th>적용 모델 · 엔진</th><td>'+esc(modelLabel)+'</td></tr>'+
          '<tr><th>작성 일시</th><td>'+esc(dateTimeStr)+'</td><th>활용 구분</th><td>공개 데이터 분석 · 내부 보고용</td></tr>'+
        '</tbody></table>'+
      '</header>'+
      '<section class="sec"><h2>1. 분석 개요 및 질의 조건</h2>'+querySectionHtml+noticeHtml+'</section>'+
      '<section class="sec"><h2>2. 핵심 분석 요약 (Executive Summary)</h2><div class="exec-box">'+esc(rep.oneLine||'분석 결과 요약이 생성되었습니다.')+'</div>'+
        (rep.insights?.length?'<ul class="method-list" style="margin-top:10px">'+rep.insights.map(it=>'<li><strong>['+esc(it.badge||'발견')+'] '+esc(it.headline||'')+'</strong>'+(it.detail?' — '+esc(it.detail):'')+'</li>').join('')+'</ul>':'')+
        kpiHtml+
      '</section>'+
      '<section class="sec"><h2>3. 주요 분석 시각화</h2>'+
        '<figure class="chart-card"><figcaption>그림 3-1. '+esc(rep.title)+'</figcaption><div class="svg-wrap">'+mainChartSvg+'</div></figure>'+
        extraChartsBlock+
      '</section>'+
      '<section class="sec"><h2>4. 상세 분석 결과표</h2>'+primaryTableBlock+extraTablesBlock+'</section>'+
      '<section class="sec"><h2>5. 적용 방법론 및 유의사항</h2><ul class="method-list">'+
        '<li><strong>적용 근거</strong>: '+esc(rep.modelReason||'데이터 특성에 맞춰 자동 선정된 분석 엔진을 적용했습니다.')+'</li>'+
        '<li><strong>산출 신뢰성</strong>: 본 보고서의 모든 수치와 표는 Python 분석 엔진이 계산한 확정 결과를 기반으로 작성되었습니다.</li>'+
        '<li><strong>활용 유의사항</strong>: 시연 환경(최대 15MB · 15,000행 기준)에서 산출된 결과이므로 대외 공식 발표 시 원본 통계와 교차 확인하시기 바랍니다.</li>'+
      '</ul></section>'+
      '<footer class="doc-footer"><span>Easy Data Analysis 자동 생성 보고서</span><span>'+esc(dateTimeStr)+'</span></footer>'+
    '</article>'+
    '<script>'+
      'const REPORT_BASE='+JSON.stringify(baseName)+';'+
      'function svgToPngDataUrl(svg){return new Promise(res=>{try{const clone=svg.cloneNode(true);clone.setAttribute("xmlns","http://www.w3.org/2000/svg");const vb=(clone.getAttribute("viewBox")||"0 0 480 224").split(/\\s+/).map(Number);const w=vb[2]||480,h=vb[3]||224;clone.setAttribute("width",String(w*2));clone.setAttribute("height",String(h*2));const xml=new XMLSerializer().serializeToString(clone);const url=URL.createObjectURL(new Blob([xml],{type:"image/svg+xml;charset=utf-8"}));const img=new Image();img.onload=()=>{const c=document.createElement("canvas");c.width=w*2;c.height=h*2;const ctx=c.getContext("2d");ctx.fillStyle="#ffffff";ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);res({url:c.toDataURL("image/png"),w:Math.min(580,Math.round(w*1.15)),h:Math.round(h*Math.min(580,Math.round(w*1.15))/w)});};img.onerror=()=>{URL.revokeObjectURL(url);res(null);};img.src=url;}catch{res(null);}});}'+
      'async function exportDoc(){const root=document.getElementById("report-root").cloneNode(true);const svgs=[...document.querySelectorAll("#report-root svg")];const cloneSvgs=[...root.querySelectorAll("svg")];for(let i=0;i<svgs.length;i++){const png=await svgToPngDataUrl(svgs[i]);if(png&&cloneSvgs[i]){const img=document.createElement("img");img.src=png.url;img.width=png.w;img.height=png.h;img.style.maxWidth="100%";cloneSvgs[i].replaceWith(img);}}const style=document.querySelector("style").textContent;const docHtml="\\uFEFF<html xmlns:o=\\"urn:schemas-microsoft-com:office:office\\" xmlns:w=\\"urn:schemas-microsoft-com:office:word\\" xmlns=\\"http://www.w3.org/TR/REC-html40\\"><head><meta charset=\\"utf-8\\"><style>"+style+"body{background:#fff}.page{width:auto;margin:0;padding:0;box-shadow:none}</style></head><body>"+root.outerHTML+"</body></html>";const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([docHtml],{type:"application/msword;charset=utf-8"}));a.download=REPORT_BASE+"_보고서.doc";a.click();}'+
      'function exportHtml(){const clone=document.documentElement.cloneNode(true);clone.querySelectorAll(".toolbar,script").forEach(el=>el.remove());const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["<!doctype html>"+clone.outerHTML],{type:"text/html;charset=utf-8"}));a.download=REPORT_BASE+"_보고서.html";a.click();}'+
    '<'+'/script></body></html>';
}

function openFormalReport(){
  const d=state.dataset;
  if(!d||!state.result){toast('생성할 분석 결과가 없습니다.');return;}
  const rep=buildResultData(d);
  const html=buildFormalReportHtml(d,rep);
  const win=window.open('','_blank');
  if(win){
    win.document.open();
    win.document.write(html);
    win.document.close();
  }else{
    const base=(d.name||d.file||'analysis_report').replace(/\.[^.]+$/,'').replace(/[^\w가-힣-]+/g,'_');
    downloadFile(base+'_보고서.html',html,'text/html;charset=utf-8');
    toast('팝업이 차단되어 A4 보고서 HTML 파일로 저장했습니다.');
  }
}

document.addEventListener('click',e=>{
  const b=e.target.closest('[data-action]');if(!b||b.disabled)return;
  const a=b.dataset.action,id=b.dataset.id;
  switch(a){
    case 'choose-file':document.querySelector('#local-file')?.click();break;
    case 'sample':{const s=sampleDefs.find(x=>x.id===id);if(s)openDataset({...s});break;}
    case 'clear-data':state.dataset=null;state.caseRef=null;state.result=false;state.apiResult=null;state.apiDoc=null;state.prompt='';state.refinedPrompt='';state.refinedTechSpec='';state.refinedMode='';state.refinedReplacements=[];state.promptChat=[];state.refiningPrompt=false;state.followupInput='';state.followupRefined='';state.followupTechSpec='';state.followupReplacements=[];state.followupReply='';state.refiningFollowup=false;state.queryHistory=[];state.showAllModels=false;state.targetCol=null;go('home');break;
    case 'open-report':openFormalReport();break;
    case 'go':go(id);break;
    case 'help-go-guide':document.querySelector('#help-dialog')?.close();go('guide');break;
    case 'pick-task':state.task=id;state.model=taskDefs[id].models[0];state.showAllModels=false;state.result=false;state.apiResult=null;state.apiDoc=null;render();break;
    case 'pick-target-col':state.targetCol=Number(b.dataset.col);state.result=false;state.apiResult=null;render();break;
    case 'pick-model':state.model=id;state.result=false;state.apiResult=null;render();break;
    case 'toggle-more-models':state.showAllModels=!state.showAllModels;render();break;
    case 'pick-version':state.modelVersions[state.model]=b.dataset.ver;state.result=false;render();break;
    case 'pick-catalog-ver':state.modelVersions[b.dataset.modelId]=b.dataset.ver;refreshModels();toast('모델 버전을 변경했습니다.');break;
    case 'toggle-help-tip':{
      const wrap=b.closest('.help-tip-wrap');
      if(!wrap)break;
      const willOpen=!wrap.classList.contains('open');
      document.querySelectorAll('.help-tip-wrap.open').forEach(el=>el.classList.remove('open'));
      if(willOpen)wrap.classList.add('open');
      break;
    }
    case 'use-prompt-chip':{
      const txt=b.dataset.text||'';
      if(txt)submitPromptRefine(txt,true);
      break;
    }
    case 'use-followup-chip':{
      const txt=b.dataset.text||'';
      if(txt)runFollowup(txt);
      break;
    }
    case 'refine-prompt':submitPromptRefine(state.prompt,true);break;
    case 'refine-followup':submitFollowupRefine(state.followupInput);break;
    case 'clear-followup-refine':{
      followupRefineSeq++;
      state.followupRefined='';state.followupTechSpec='';state.followupReplacements=[];state.followupReply='';state.refiningFollowup=false;
      updateFollowupRefineStage();
      break;
    }
    case 'run-followup':runFollowup();break;
    case 'clear-prompt-chat':{
      refineSeq++;
      state.prompt='';state.refinedPrompt='';state.refinedTechSpec='';state.refinedMode='';state.refinedReplacements=[];state.promptChat=[];state.refiningPrompt=false;
      const ta=document.querySelector('#prompt-input');if(ta)ta.value='';
      updatePromptStage();
      break;
    }
    case 'run-demo':runDemo();break;
    case 'cancel-demo':if(activeAbort){const c=activeAbort;activeAbort=null;c.abort();}render(true);break;
    case 'case-filter':state.caseFilter=id;render();break;
    case 'open-case':{
      const c=publicCases.find(x=>x.id===id);if(!c)break;
      const d=c.customDataset?{...c.customDataset}:{...(sampleDefs.find(s=>s.id===c.sampleId)||sampleDefs[0]),name:c.title};
      openDataset(d,{caseRef:c,task:c.task,model:c.modelId,openResults:true});
      break;
    }
    case 'view-source':openSourceModal();break;
    case 'open-raw-file':openRawFile();break;
    case 'download-source':downloadOriginalSource();break;
    case 'close-source':document.querySelector('#source-dialog')?.close();break;
    case 'guide-tab':state.guideTab=id;render();document.querySelector('.fold-box')?.setAttribute('open','');break;
    case 'copy-tpl':copyText(templates[state.guideTab]||templates.md,'표준 양식을 복사했습니다.');break;
    case 'down-tpl':downloadFile(state.guideTab==='json'?'표준양식.json':'표준양식.md',templates[state.guideTab]||templates.md,'text/plain;charset=utf-8');toast('표준 양식 파일을 저장했습니다.');break;
    case 'std-tab':state.stdTab=id;render();break;
    case 'copy-std-doc':{
      const rep=state.dataset?buildResultData(state.dataset):null;
      const txt=state.stdTab==='json'?rep?.standardJson:rep?.standardMd;
      if(txt)copyText(txt,'표준 변환 결과를 복사했습니다.');
      break;
    }
    case 'down-std-md':{
      const rep=state.dataset?buildResultData(state.dataset):null;
      if(rep?.standardMd){
        const base=(state.dataset.file||'document').replace(/\.[^.]+$/,'').replace(/[^\w가-힣-]+/g,'_');
        downloadFile(base+'_표준.md',rep.standardMd,'text/markdown;charset=utf-8');
        toast('표준 Markdown(.md)을 저장했습니다.');
      }
      break;
    }
    case 'down-std-json':{
      const rep=state.dataset?buildResultData(state.dataset):null;
      if(rep?.standardJson){
        const base=(state.dataset.file||'document').replace(/\.[^.]+$/,'').replace(/[^\w가-힣-]+/g,'_');
        downloadFile(base+'_표준.json',rep.standardJson,'application/json;charset=utf-8');
        toast('표준 JSON(.json)을 저장했습니다.');
      }
      break;
    }
    case 'model-filter':state.modelFilter=id;refreshModels();break;
    case 'export-html-csv':if(state.dataset?.htmlTableExtracted){downloadFile((state.dataset.file||'table').replace(/\.[^.]+$/,'')+'.csv',toCsv(state.dataset.cols,state.dataset.rows),'text/csv;charset=utf-8');toast('CSV로 저장했습니다.');}break;
    case 'export-png':exportChartPng();break;
    case 'export-md':exportReport('md');break;
    case 'export-csv':exportReport('csv');break;
    case 'export-json':exportReport('json');break;
    case 'run-csv':if(isTabularCalculable(state.dataset)){state.dataset.stats=csvStats(state.dataset);go('stats');}break;
    case 'csv-pair':document.querySelector('#pair-result').textContent=csvPair(state.dataset,Number(document.querySelector('#csv-x').value),Number(document.querySelector('#csv-y').value));break;
  }
});

document.addEventListener('change',e=>{
  if(e.target.dataset.modelVer){
    state.modelVersions[e.target.dataset.modelVer]=e.target.value;
    toast('모델 버전을 변경했습니다.');
  }else if(e.target.dataset.targetCol){
    state.targetCol=Number(e.target.value);
    state.result=false;
    state.apiResult=null;
  }
});
document.addEventListener('input',e=>{
  if(e.target.id==='model-search'){state.query=e.target.value;state.modelFilter='전체';refreshModels();}
  else if(e.target.id==='prompt-input'){state.prompt=e.target.value;}
  else if(e.target.id==='followup-input'){state.followupInput=e.target.value;}
  else if(e.target.id==='access-code-input'){
    state.accessCode=e.target.value;
    try{sessionStorage.setItem('eda_team_code',state.accessCode);}catch{}
  }
});
window.addEventListener('hashchange',()=>{closeNav();render(true);});
const dlg=document.querySelector('#help-dialog');
['side-help','top-help'].forEach(id=>document.getElementById(id).addEventListener('click',()=>dlg.showModal()));
['help-close','help-done'].forEach(id=>document.getElementById(id).addEventListener('click',()=>dlg.close()));
const sdlg=document.querySelector('#source-dialog');
document.getElementById('source-close').addEventListener('click',()=>sdlg.close());
sdlg.addEventListener('close',revokeModalUrl);
document.querySelector('#mobile-menu').addEventListener('click',()=>{
  const open=document.querySelector('#sidebar').classList.toggle('open');
  document.querySelector('#mobile-menu').setAttribute('aria-expanded',String(open));
});
document.querySelectorAll('.nav-link,.brand').forEach(a=>a.addEventListener('click',e=>{
  if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  e.preventDefault();go(a.getAttribute('href').slice(1));
}));
document.addEventListener('click',e=>{
  if(!e.target.closest('#sidebar')&&!e.target.closest('#mobile-menu')&&document.querySelector('#sidebar').classList.contains('open'))closeNav();
  if(!e.target.closest('.help-tip-wrap'))document.querySelectorAll('.help-tip-wrap.open').forEach(el=>el.classList.remove('open'));
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    if(document.querySelector('#sidebar').classList.contains('open'))closeNav();
    document.querySelectorAll('.help-tip-wrap.open').forEach(el=>el.classList.remove('open'));
  }
  if(e.target&&e.target.id==='prompt-input'&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing){
    e.preventDefault();
    submitPromptRefine(e.target.value,true);
  }else if(e.target&&e.target.id==='followup-input'&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing){
    e.preventDefault();
    runFollowup(e.target.value);
  }
});

render();
checkBackend();
