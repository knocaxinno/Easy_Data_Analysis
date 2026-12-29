'use strict';
const content = document.querySelector('#content');
const pages = {
  home:'파일로 해보기',
  setup:'질문 고르기',
  results:'분석 결과',
  stats:'기초 통계',
  cases:'범정부 사례',
  guide:'파일 준비 팁',
  models:'AI 모델 보기'
};

const modelList = [
  {
    id:'xgb',name:'XGBoost',group:'예측·분류',type:'예측·분류',
    easy:'조건이 여러 개 얽힌 표 데이터에서 예측·분류를 가장 잘해요.',
    learning:'오차를 줄여가며 여러 결정트리를 차례로 합치는 지도학습',
    version:'경량 최적화(hist 트리) 기준 · 현업 검증 버전 반영 예정'
  },
  {
    id:'rf',name:'Random Forest',group:'예측·분류',type:'예측·분류',
    easy:'여러 기준을 골고루 반영해 안정적인 결과를 내줘요.',
    learning:'여러 결정트리를 동시에 학습해 다수결·평균으로 판단',
    version:'병렬 경량 구성 · 시각화 연계 안정성 우수'
  },
  {
    id:'linear',name:'Linear Regression',group:'예측·분류',type:'수치 예측',
    easy:'어떤 값이 결과에 얼마나 영향을 주는지 쉽게 설명해 줘요.',
    learning:'입력 값과 결과 값의 비례 관계를 직선 식으로 추정',
    version:'초경량 통계 기준 · 보고서 설명력 최우선'
  },
  {
    id:'isolation',name:'Isolation Forest',group:'이상·그룹',type:'이상 찾기',
    easy:'정답 표시가 없어도 평소와 다른 특이 기록을 찾아내요.',
    learning:'정상 데이터와 동떨어진 기록을 빠르게 골라내는 비지도학습',
    version:'라벨 없는 센서·운전 CSV에 바로 적용 가능'
  },
  {
    id:'kmeans',name:'K-Means',group:'이상·그룹',type:'그룹 나누기',
    easy:'성격이 비슷한 설비나 항목끼리 자동으로 묶어줘요.',
    learning:'수치 거리가 가까운 데이터끼리 K개 그룹으로 묶는 비지도학습',
    version:'경량 표준 스케일링 기준'
  },
  {
    id:'chronos',name:'Chronos',group:'추세',type:'추세 예측',
    easy:'이미 학습된 AI가 과거 흐름을 보고 다음 값을 빠르게 예측해요.',
    learning:'대규모 시계열을 미리 학습한 사전학습 모델 추론',
    version:'Chronos-Tiny/Mini 경량 추론 후보'
  },
  {
    id:'arima',name:'ARIMA',group:'추세',type:'추세 예측',
    easy:'월별·일별 숫자의 과거 추세를 바탕으로 다음 달을 예측해요.',
    learning:'과거 값의 반복 패턴과 증감 추세를 계산하는 통계 모델',
    version:'단일 지표 초경량 기준 (24~60개월 이력 적합)'
  },
  {
    id:'bert',name:'문서 분류 AI (BERT)',group:'문서',type:'문서 분류',
    easy:'민원·보고서를 주제별로 자동 분류하고 검색할 수 있게 정리해요.',
    learning:'문장의 문맥을 이해하는 사전학습 언어모델 (Mini-RAG 활용)',
    version:'한국어 경량 모델 기준 · 표준 MD/JSON 입력 권장'
  },
  {
    id:'bart',name:'문서 요약 AI (BART)',group:'문서',type:'문서 요약',
    easy:'긴 보고서나 회의록에서 핵심 결정과 일정만 짧게 뽑아줘요.',
    learning:'긴 글을 압축해 핵심 문장을 만드는 사전학습 요약 모델',
    version:'한국어 요약 모델 · NotebookLM/Mini-RAG 연계'
  },
  {
    id:'yolo',name:'객체 탐지 AI (YOLO)',group:'사진·음성',type:'사진 분석',
    easy:'현장 사진에서 결함이나 안전장비 위치와 개수를 찾아줘요.',
    learning:'사진 속 물체의 위치와 종류를 한 번에 찾는 비전 AI',
    version:'경량 나노(Nano) 모델 기준'
  },
  {
    id:'vit',name:'사진 분류 AI (ViT)',group:'사진·음성',type:'사진 분석',
    easy:'현장 사진이 정상인지 확인이 필요한지 한눈에 구분해요.',
    learning:'사진 전체의 특징을 비교해 상태를 분류하는 비전 AI',
    version:'경량 사전학습 모델 기준'
  },
  {
    id:'whisper',name:'음성 받아쓰기 AI (Whisper)',group:'사진·음성',type:'음성 변환',
    easy:'회의나 인터뷰 녹음 파일을 시간대별 회의록 글로 바꿔줘요.',
    learning:'음성을 텍스트로 변환하는 사전학습 음성인식 모델',
    version:'경량 기준 · 변환 후 표준 MD로 저장해 요약 연계'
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

/* 범정부·공공 사례 — "이런 데이터를 넣어서 → 이런 결과를 얻었다" 초간단 인사이트 전용 */
const publicCases = [
  {
    id:'gov-civil',
    category:'범정부',badge:'gov',aiLabel:'문서 요약·분류 AI',
    title:'민원·업무 문서 자동 분류와 3줄 요약',
    inputText:'한글(HWPX)·PDF 민원 보고서 33건',
    outputText:'운영 15 · 정비 11 · 안전 7건 자동 분류 + 핵심 요약',
    task:'text',modelId:'bert',
    customDataset:{
      id:'gov-civil-data',name:'범정부 민원·보고서 예시',file:'gov_civil_docs.json',ext:'json',sample:true,
      cols:['문서ID','분야','원본형식','핵심내용'],
      rows:[
        ['DOC-01','운영','HWPX','정기점검 일정 및 보고 기한 안내'],
        ['DOC-02','안전','PDF','현장 안전수칙 및 위험요인 점검'],
        ['DOC-03','정비','DOCX','펌프 교체 및 예비 부품 재고 확인'],
        ['DOC-04','운영','HWPX','월간 실적 집계 및 협업 부서 공유'],
        ['DOC-05','정비','PPTX','고장 이력 정리 및 예방정비 계획']
      ],
      tasks:['text']
    }
  },
  {
    id:'gov-safety',
    category:'범정부',badge:'gov',aiLabel:'이상 찾기 AI',
    title:'시설 센서 기록에서 이상 시간대 자동 포착',
    inputText:'시간별 온도·압력·전력 계측표 (CSV)',
    outputText:'이상 13건 중 12시 집중(8건) 포착 → 우선 점검 시간 확정',
    task:'anomaly',modelId:'isolation',sampleId:'operation'
  },
  {
    id:'pub-energy',
    category:'공공기관',badge:'public',aiLabel:'XGBoost',
    title:'설비별 다음 전력 사용량 예측과 피크 비교',
    inputText:'설비 가동시간·유량·전력 이력 (CSV)',
    outputText:'1호기 82kWh 피크 예측 → 2호기 대비 28% 차이 확인',
    task:'predict',modelId:'xgb',sampleId:'operation'
  },
  {
    id:'pub-vision',
    category:'공공기관',badge:'public',aiLabel:'사진 분석 AI',
    title:'현장 점검 사진 중 확인 필요한 사진만 골라내기',
    inputText:'현장 설비 외관 점검 사진 25장',
    outputText:'정상 18장 제외 → 확인 필요 7장만 추려 검토 시간 72% 절감',
    task:'image',modelId:'yolo',
    customDataset:{
      id:'pub-vision-data',name:'현장 점검 사진 예시',file:'inspection_photos.json',ext:'png',sample:true,
      cols:['사진ID','설비','위치','판별 결과'],
      rows:[
        ['IMG-01','펌프','1구역','정상'],
        ['IMG-02','배관','1구역','확인 필요'],
        ['IMG-03','밸브','2구역','정상'],
        ['IMG-04','모터','2구역','판단 보류'],
        ['IMG-05','배관','3구역','확인 필요']
      ],
      tasks:['image']
    }
  },
  {
    id:'team-maint',
    category:'우리 팀',badge:'team',aiLabel:'XGBoost',
    title:'정비 이력으로 먼저 점검할 설비 뽑기',
    inputText:'설비 가동시간·정비횟수·고장 이력 40건',
    outputText:'우선 점검 11건 자동 선별 + 보고서용 요약표 생성',
    task:'classify',modelId:'xgb',sampleId:'maintenance'
  },
  {
    id:'team-forecast',
    category:'우리 팀',badge:'team',aiLabel:'추세 예측 AI',
    title:'월별 입출하 이력으로 다음 3개월 물량 예측',
    inputText:'36개월 입고·출고·재고 이력 (CSV)',
    outputText:'2개월 후 11,400배럴 피크 예측 → 재고·입고 일정 선제 검토',
    task:'forecast',modelId:'chronos',sampleId:'volume'
  }
];

const taskDefs = {
  classify:{label:'먼저 점검할 대상 찾기',sub:'정상·고장·우선순위 나누기',models:['xgb','rf']},
  forecast:{label:'앞으로의 추세 예측하기',sub:'다음 달·향후 수치 전망',models:['chronos','arima']},
  anomaly:{label:'평소와 다른 이상 찾기',sub:'특이 시간대·비정상 기록 포착',models:['isolation','kmeans']},
  predict:{label:'목표 수치 예측하기',sub:'조건에 따른 사용량·수치 계산',models:['xgb','rf','linear']},
  cluster:{label:'비슷한 항목끼리 묶기',sub:'특성이 비슷한 그룹으로 분류',models:['kmeans']},
  text:{label:'문서 분류 · 핵심 요약하기',sub:'보고서·민원 정리 (Mini-RAG)',models:['bert','bart']},
  image:{label:'사진 상태 구분하기',sub:'정상·확인 필요 사진 자동 분류',models:['yolo','vit']},
  audio:{label:'녹음을 글로 옮기기',sub:'회의·인터뷰 녹취 정리',models:['whisper']}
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

# 2. 바로 할 일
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

let state = {
  dataset:null,
  caseRef:null,
  task:null,
  model:null,
  result:false,
  caseFilter:'전체',
  guideTab:'md',
  modelFilter:'전체',
  query:''
};

const esc = x => String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const getModel = id => modelList.find(m=>m.id===id) || modelList[0];
const palette = ['#087e78','#2a648b','#4ca69a','#d49228','#6c8390'];

function formatBytes(bytes){
  if(!Number.isFinite(bytes)||bytes<0)return '';
  if(bytes<1024)return bytes+' B';
  if(bytes<1024*1024)return (bytes/1024).toFixed(1)+' KB';
  return (bytes/(1024*1024)).toFixed(1)+' MB';
}

function availableTasks(d){
  if(!d)return [];
  if(d.sample)return d.tasks;
  if(['csv','xlsx','xls'].includes(d.ext)||(d.cols?.length&&['json','jsonl','html','htm'].includes(d.ext))){
    if(d.rows?.length&&!d.rows.some(r=>r.some(v=>csvNumber(v)!==null)))return ['text'];
    if(d.cols?.some(c=>/날짜|월|일자|date|time/i.test(c)))return ['forecast','anomaly','predict','classify'];
    return ['classify','predict','anomaly','cluster'];
  }
  return d.tasks?.length?d.tasks:['text'];
}

function stepsBar(step){
  const list=[['home','1','파일 선택'],['setup','2','질문 고르기'],['results','3','결과 보기']];
  const idx={home:0,setup:1,results:2,stats:2}[step]??0;
  return '<div class="steps" aria-label="진행 단계">'+list.map(([id,n,label],i)=>{
    const cls=i===idx?'active':i<idx?'done':'';
    const clickable=(id==='home')||(id==='setup'&&state.dataset)||(id==='results'&&state.result);
    const inner='<i>'+n+'</i>'+label;
    return (clickable&&i!==idx?'<a class="step-pill '+cls+'" href="#'+id+'">'+inner+'</a>':'<span class="step-pill '+cls+'">'+inner+'</span>')+(i<2?'<span class="step-sep">›</span>':'');
  }).join('')+'</div>';
}

/* 1. 첫 화면 — 초간단 파일 업로드 + 예시 3개 */
function homeView(){
  const resume=state.dataset
    ? '<div class="resume-strip"><strong>열어둔 파일: '+esc(state.dataset.name||state.dataset.file)+'</strong><div class="actions"><button type="button" class="secondary-button" data-action="go" data-id="'+(state.result?'results':'setup')+'">이어서 보기</button><button type="button" class="text-button" data-action="clear-data">지우기</button></div></div>'
    : '';
  return '<div class="hero-home">'+
    '<div class="page-head"><div><h1>파일을 올리면 AI가 결과를 보여드려요</h1><p>파일을 끌어다 놓거나, 아래 예시 버튼 하나만 눌러 보세요.</p></div></div>'+
    resume+
    '<div id="dropzone" class="dropzone">'+
      '<div class="drop-icon" aria-hidden="true">↑</div>'+
      '<strong>여기에 파일을 놓으세요</strong>'+
      '<p class="sub">CSV · 엑셀 · 한글(HWPX) · 워드 · PPT · PDF · JSON · MD · HTML · 사진 · 음성 (용량 제한 없음)</p>'+
      '<button type="button" class="primary-button big" data-action="choose-file">파일 선택하기</button>'+
      '<input type="file" id="local-file" class="file-input" accept="'+supportedExts.map(e=>'.'+e).join(',')+'" aria-label="파일 선택" tabindex="-1">'+
    '</div>'+
    '<div class="quick-samples"><p>파일이 없으신가요? 예시로 바로 체험해 보세요</p><div class="sample-chips">'+
      sampleDefs.map(s=>'<button type="button" class="sample-chip" data-action="sample" data-id="'+s.id+'">'+esc(s.chip)+' →</button>').join('')+
    '</div></div>'+
    '<p class="quiet-note">공개 시연 화면입니다 · 실제 사내 기밀 자료나 개인정보는 올리지 마세요</p>'+
  '</div>';
}

/* 2. 질문 고르기 화면 — 파일 확인 + 질문 선택 + 모델 선택을 한 화면에! */
function setupView(){
  const d=state.dataset;
  if(!d)return homeView();
  const tasks=availableTasks(d);
  const models=taskDefs[state.task]?.models||['xgb'];
  const meta=[d.size,d.cols?.length?d.rows.length.toLocaleString()+'행 · '+d.cols.length+'열':d.textLength?'약 '+d.textLength.toLocaleString()+'자':''].filter(Boolean).join(' · ');

  let tip='';
  if(d.htmlTableExtracted){
    tip='<div class="tip-bar ok"><span>HTML 문서에서 표를 자동으로 꺼냈어요. 바로 CSV로 저장할 수 있어요.</span><button type="button" class="secondary-button" data-action="export-html-csv" style="min-height:34px;padding:6px 12px;font-size:13px">CSV로 저장</button></div>';
  }else if(['hwpx','hwp','docx','doc','pptx','ppt','pdf'].includes(d.ext)){
    tip='<div class="tip-bar warn"><span>'+d.ext.toUpperCase()+' 문서는 MD나 JSON으로 바꿔 올리면 AI가 훨씬 정확하게 읽어요.</span><button type="button" class="text-button" data-action="go" data-id="guide">변환 팁 보기 →</button></div>';
  }

  let previewBody='';
  if(d.cols?.length){
    previewBody='<div class="table-wrap"><table><thead><tr>'+d.cols.map(c=>'<th>'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+
      d.rows.slice(0,5).map(r=>'<tr>'+d.cols.map((_,i)=>'<td>'+esc(r[i]??'')+'</td>').join('')+'</tr>').join('')+
    '</tbody></table></div>'+(isTabularCalculable(d)?'<div style="margin-top:12px"><button type="button" class="secondary-button" data-action="run-csv" style="min-height:36px;font-size:13px">평균·빈칸 기초 통계 계산하기</button></div>':'');
  }else if(d.textPreview){
    previewBody='<pre class="text-preview">'+esc(d.textPreview)+'</pre>';
  }

  return stepsBar('setup')+
    '<section class="card file-bar"><div class="file-info"><span class="ext-badge">'+esc(d.ext.toUpperCase())+'</span><div><strong>'+esc(d.name||d.file)+'</strong><small>'+esc(meta||'파일 준비 완료')+'</small></div></div>'+
    '<div class="file-actions"><button type="button" class="secondary-button" data-action="go" data-id="home">파일 바꾸기</button></div></section>'+
    tip+
    '<section class="card question-section"><h2>무엇을 알고 싶으세요?</h2>'+
      '<div class="question-grid">'+tasks.map(t=>'<button type="button" class="q-card" data-action="pick-task" data-id="'+t+'" aria-pressed="'+(t===state.task)+'"><strong>'+esc(taskDefs[t].label)+'</strong><small>'+esc(taskDefs[t].sub)+'</small></button>').join('')+'</div>'+
      '<div class="model-strip"><span class="label">사용할 AI</span>'+
        models.map((id,i)=>'<button type="button" class="model-pill" data-action="pick-model" data-id="'+id+'" aria-pressed="'+(id===state.model)+'">'+esc(getModel(id).name)+(i===0?' (추천)':'')+'</button>').join('')+
      '</div>'+
      '<div class="run-bar"><span class="hint">기본 추천 AI가 이미 골라져 있어요. 바로 누르시면 됩니다.</span><button type="button" class="primary-button big" data-action="run-demo">결과 보기 →</button></div>'+
    '</section>'+
    (previewBody?'<details class="fold-box"><summary><span>올린 데이터 미리보기</span></summary><div class="fold-body">'+previewBody+'</div></details>':'');
}

/* 경량 순수 SVG 차트 */
function svgBarChart(labels,values,unit){
  const max=Math.max(...values,1);
  const W=460,H=220,pL=46,pR=16,pT=26,pB=34;
  const cw=W-pL-pR,ch=H-pT-pB,step=cw/labels.length,bw=Math.min(52,Math.max(24,step*0.48));
  const grid=[0,0.5,1].map(r=>{
    const y=(pT+ch*(1-r)).toFixed(1);
    return '<line x1="'+pL+'" y1="'+y+'" x2="'+(W-pR)+'" y2="'+y+'" stroke="'+(r===0?'#a5b6be':'#eaf0f2')+'" stroke-width="1"/>'+
      '<text x="'+(pL-8)+'" y="'+(Number(y)+4)+'" text-anchor="end" font-size="11" fill="#6b7b86">'+Math.round(max*r).toLocaleString()+'</text>';
  }).join('');
  const bars=labels.map((l,i)=>{
    const v=values[i]||0,h=Math.max(3,ch*(v/max)),x=pL+step*i+(step-bw)/2,y=pT+ch-h;
    return '<rect x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+h.toFixed(1)+'" rx="4" fill="'+palette[i%palette.length]+'"/>'+
      '<text x="'+(x+bw/2).toFixed(1)+'" y="'+(y-8).toFixed(1)+'" text-anchor="middle" font-size="12" font-weight="700" fill="#172733">'+v.toLocaleString()+esc(unit)+'</text>'+
      '<text x="'+(x+bw/2).toFixed(1)+'" y="'+(H-12)+'" text-anchor="middle" font-size="12" fill="#495c68">'+esc(l)+'</text>';
  }).join('');
  return '<svg class="svg-chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="분석 결과 막대 차트">'+grid+bars+'</svg>';
}

function svgLineChart(labels,values,unit){
  const max=Math.max(...values,1)*1.08,min=Math.max(0,Math.min(...values)*0.86),span=Math.max(1,max-min);
  const W=460,H=220,pL=54,pR=24,pT=26,pB=34,cw=W-pL-pR,ch=H-pT-pB;
  const pts=values.map((v,i)=>[labels.length===1?pL+cw/2:pL+(cw*i)/(labels.length-1),pT+ch*(1-(v-min)/span),v]);
  const grid=[0,0.5,1].map(r=>{
    const y=(pT+ch*(1-r)).toFixed(1);
    return '<line x1="'+pL+'" y1="'+y+'" x2="'+(W-pR)+'" y2="'+y+'" stroke="'+(r===0?'#a5b6be':'#eaf0f2')+'" stroke-width="1"/>'+
      '<text x="'+(pL-8)+'" y="'+(Number(y)+4)+'" text-anchor="end" font-size="11" fill="#6b7b86">'+Math.round(min+span*r).toLocaleString()+'</text>';
  }).join('');
  const poly=pts.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ');
  const area='M '+pts[0][0].toFixed(1)+' '+(pT+ch)+' L '+pts.map(p=>p[0].toFixed(1)+' '+p[1].toFixed(1)).join(' L ')+' L '+pts[pts.length-1][0].toFixed(1)+' '+(pT+ch)+' Z';
  const dots=pts.map((p,i)=>
    '<circle cx="'+p[0].toFixed(1)+'" cy="'+p[1].toFixed(1)+'" r="5" fill="#fff" stroke="#087e78" stroke-width="3"/>'+
    '<text x="'+p[0].toFixed(1)+'" y="'+(p[1]-11).toFixed(1)+'" text-anchor="middle" font-size="12" font-weight="700" fill="#172733">'+p[2].toLocaleString()+esc(unit)+'</text>'+
    '<text x="'+p[0].toFixed(1)+'" y="'+(H-12)+'" text-anchor="middle" font-size="12" fill="#495c68">'+esc(labels[i])+'</text>'
  ).join('');
  return '<svg class="svg-chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="추세 예측 차트">'+grid+'<path d="'+area+'" fill="#087e781a"/><polyline fill="none" stroke="#087e78" stroke-width="3" points="'+poly+'"/>'+dots+'</svg>';
}

function buildResultData(d){
  const m=getModel(state.model);
  if(state.task==='classify'){
    const fields=['가동시간(h)','정비횟수','고장 여부'];
    const useSel=fields.every(c=>d.cols?.includes(c))&&d.rows?.length>0;
    const src=useSel?d:sampleDefs[0];
    const [hi,si,sti]=fields.map(c=>src.cols.indexOf(c));
    let fail=0,comb=0,watch=0,norm=0;
    for(const r of src.rows){
      if(r[sti]==='고장'){fail++;continue;}
      const h=csvNumber(r[hi]),n=csvNumber(r[si]);
      if(h===null||n===null)continue;
      if(h>=2000&&n<=2)comb++;
      else if(h>=2000||n<=2)watch++;
      else norm++;
    }
    const urgent=fail+comb,total=urgent+watch+norm;
    return {
      title:'점검 우선순위 결과',
      labels:['우선 점검','관찰 필요','정기 점검'],values:[urgent,watch,norm],unit:'건',
      kpi1:['전체 분석',total+'건',d.name||d.file],
      kpi2:['먼저 확인할 대상',urgent+'건','전체의 '+(total?(urgent/total*100).toFixed(1):'0')+'%'],
      oneLine:'고장 이력('+fail+'건)과 장시간 가동·저정비('+comb+'건)를 합친 '+urgent+'건을 먼저 점검하면 됩니다.',
      m
    };
  }
  const map={
    forecast:{
      title:'향후 3개월 예상 출하량',
      labels:['현재','다음 달','2개월 후','3개월 후'],values:[10200,10800,11400,9800],unit:'배럴',
      kpi1:['분석 이력',(d.rows?.length||36)+'개월',d.name||d.file],
      kpi2:['가장 높은 달','11,400배럴','2개월 후 정점 예상'],
      oneLine:'2개월 후 출하량이 11,400배럴로 가장 높고 그다음 달 1,600배럴 줄어들 전망입니다. 재고 여유를 미리 확인하세요.'
    },
    anomaly:{
      title:'시간대별 이상 감지 건수',
      labels:['09시','12시','15시'],values:[2,8,3],unit:'건',
      kpi1:['이상 감지','총 13건',d.name||d.file],
      kpi2:['가장 많이 몰린 시간','12시 · 8건','전체의 61.5% 집중'],
      oneLine:'이상이 12시 구간에 집중(8건)되어 있습니다. 해당 시간의 운전 일지와 부하 변동을 먼저 확인해 보세요.'
    },
    predict:{
      title:'설비별 예상 전력 사용량',
      labels:['1호기','2호기','3호기'],values:[82,64,73],unit:'kWh',
      kpi1:['예측 대상','3개 호기',d.name||d.file],
      kpi2:['최고 예상치','1호기 · 82kWh','2호기보다 18kWh 높음'],
      oneLine:'1호기 예상 사용량(82kWh)이 2호기보다 28% 높습니다. 가동시간과 부하 편차를 함께 점검하면 좋습니다.'
    },
    cluster:{
      title:'비슷한 특성 그룹 분포',
      labels:['유형 A','유형 B','유형 C'],values:[18,12,9],unit:'건',
      kpi1:['전체 항목','39건',d.name||d.file],
      kpi2:['가장 큰 그룹','유형 A · 18건','전체의 46.2%'],
      oneLine:'비슷한 조건의 항목 39건을 3개 그룹으로 묶었습니다. 유형 A부터 공통 점검 기준을 세우면 효율적입니다.'
    },
    text:{
      title:'문서 주제별 자동 분류',
      labels:['운영','정비','안전'],values:[15,11,7],unit:'건',
      kpi1:['분류 문서','총 33건',d.name||d.file],
      kpi2:['가장 많은 주제','운영 · 15건','전체의 45.5%'],
      oneLine:m.id==='bart'?'핵심 요약: “다음 주 월요일 2호기 정기 점검 진행, 설비팀은 금요일까지 점검표 공유”':'운영 문서가 15건으로 가장 많습니다. 주제별로 담당 부서에 바로 배분할 수 있어요.'
    },
    image:{
      title:'현장 사진 자동 판별',
      labels:['정상','확인 필요','판단 보류'],values:[18,5,2],unit:'장',
      kpi1:['전체 사진','25장',d.name||d.file],
      kpi2:['직접 볼 사진','7장만 확인','검토량 72% 절감'],
      oneLine:'정상 18장을 빼고 확인 필요 5장·보류 2장만 먼저 보시면 검토 시간을 크게 줄일 수 있습니다.'
    },
    audio:{
      title:'회의 녹취 핵심 구간',
      labels:['일정·점검','담당 배정','참고 논의'],values:[4,3,5],unit:'구간',
      kpi1:['정리 구간','12구간',d.name||d.file],
      kpi2:['핵심 발화','09:10 점검 일정','담당·일정 자동 추출'],
      oneLine:'“09:10 — 다음 주 월요일 2호기 정기 점검 진행” 등 주요 결정 구간을 회의록으로 정리했습니다.'
    }
  }[state.task];
  return {...map,m};
}

/* 3. 결과 화면 — 큰 숫자 3개 + 1줄 결론 + 차트 & 요약표 + 접힌 상세 */
function resultsView(){
  const d=state.dataset;
  if(!d||!state.result)return homeView();
  const rep=buildResultData(d);
  const total=rep.values.reduce((a,b)=>a+b,0)||1;
  const chart=state.task==='forecast'?svgLineChart(rep.labels,rep.values,rep.unit):svgBarChart(rep.labels,rep.values,rep.unit);
  const rows=rep.labels.map((l,i)=>{
    const v=rep.values[i],pct=(v/total*100).toFixed(1);
    return '<tr><td><strong>'+esc(l)+'</strong></td><td class="num">'+v.toLocaleString()+esc(rep.unit)+'</td><td><div class="share-bar"><div class="share-track"><i style="width:'+pct+'%;background:'+palette[i%palette.length]+'"></i></div><span class="num" style="min-width:40px">'+pct+'%</span></div></td></tr>';
  }).join('');

  const topAction=state.caseRef
    ? '<button type="button" class="secondary-button" data-action="go" data-id="cases">← 범정부 사례로</button>'
    : '<button type="button" class="secondary-button" data-action="go" data-id="setup">질문 바꾸기</button>';

  return stepsBar('results')+
    '<div class="page-head"><div><h1>'+esc(rep.title)+'</h1><p>'+esc(state.caseRef?'['+state.caseRef.category+' 사례] '+state.caseRef.title:d.name||d.file)+' · 시연 결과</p></div>'+topAction+'</div>'+
    '<div class="summary-hero">'+
      '<div class="stat-card"><small>'+esc(rep.kpi1[0])+'</small><strong>'+esc(rep.kpi1[1])+'</strong><span>'+esc(rep.kpi1[2])+'</span></div>'+
      '<div class="stat-card accent"><small>'+esc(rep.kpi2[0])+'</small><strong>'+esc(rep.kpi2[1])+'</strong><span>'+esc(rep.kpi2[2])+'</span></div>'+
      '<div class="stat-card"><small>사용한 AI</small><strong>'+esc(rep.m.name)+'</strong><span>'+esc(rep.m.type)+'</span></div>'+
    '</div>'+
    '<div class="one-line-insight"><strong>한눈 결론:</strong> '+esc(rep.oneLine)+'</div>'+
    '<div class="result-main">'+
      '<section class="card chart-box"><h2>시각화 차트</h2>'+chart+'</section>'+
      '<section class="card table-box"><div class="table-box-head"><h2>보고서 요약표</h2></div>'+
        '<div class="table-wrap"><table><thead><tr><th>구분</th><th class="num">수치</th><th>비중</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
        '<div class="export-row">'+
          '<button type="button" class="secondary-button" data-action="export-md">보고서 글 복사</button>'+
          '<button type="button" class="secondary-button" data-action="export-csv">CSV 저장</button>'+
          '<button type="button" class="secondary-button" data-action="export-json">JSON 저장</button>'+
        '</div></section>'+
    '</div>'+
    '<details class="fold-box"><summary><span>이 AI 모델은 왜 추천됐나요? (학습 방식 · 근거 보기)</span></summary><div class="fold-body"><div class="detail-grid">'+
      '<div class="detail-item"><small>데이터와의 궁합 (참고 94%)</small><p>'+esc(rep.m.easy)+'</p></div>'+
      '<div class="detail-item"><small>어떻게 학습했나요?</small><p>'+esc(rep.m.learning)+'</p></div>'+
      '<div class="detail-item"><small>경량·버전 기준</small><p>'+esc(rep.m.version)+'</p></div>'+
    '</div></div></details>'+
    '<div class="bottom-actions">'+
      '<button type="button" class="primary-button" data-action="go" data-id="home">다른 파일 해보기</button>'+
      '<button type="button" class="secondary-button" data-action="go" data-id="cases">범정부 사례 더 보기</button>'+
    '</div>';
}

/* 4. 범정부 사례 — "이런 데이터 → 이런 결과" 초간단 인사이트 전용 */
function casesView(){
  const filters=['전체','범정부','공공기관','우리 팀'];
  const list=publicCases.filter(c=>state.caseFilter==='전체'||c.category===state.caseFilter);
  return '<div class="page-head"><div><h1>범정부·공공기관은 이렇게 썼어요</h1><p>어떤 데이터를 넣어서 어떤 결과를 얻었는지 한눈에 보세요.</p></div></div>'+
    '<section class="card trend-bar-card">'+
      '<div class="trend-head"><strong>공공기관이 많이 쓴 AI 분야</strong><span>참고 추이 요약</span></div>'+
      '<div class="stacked-bar" aria-hidden="true"><i style="width:45%;background:#087e78"></i><i style="width:26%;background:#2a648b"></i><i style="width:16%;background:#4ca69a"></i><i style="width:13%;background:#d49228"></i></div>'+
      '<div class="trend-legend"><span><i style="background:#087e78"></i>예측·분류 (XGBoost 등) 45%</span><span><i style="background:#2a648b"></i>문서 요약·검색(RAG) 26%</span><span><i style="background:#4ca69a"></i>추세 예측 16%</span><span><i style="background:#d49228"></i>이상·사진 13%</span></div>'+
    '</section>'+
    '<div class="filter-row">'+filters.map(f=>'<button type="button" class="filter-pill '+(state.caseFilter===f?'active':'')+'" data-action="case-filter" data-id="'+f+'">'+f+'</button>').join('')+'</div>'+
    '<div class="insight-grid">'+list.map(c=>
      '<article class="card insight-card">'+
        '<div class="card-tags"><span class="tag '+c.badge+'">'+esc(c.category)+'</span><span class="tag ai">'+esc(c.aiLabel)+'</span></div>'+
        '<h3>'+esc(c.title)+'</h3>'+
        '<div class="io-flow">'+
          '<div class="io-box in"><small>넣은 데이터</small>'+esc(c.inputText)+'</div>'+
          '<div class="io-arrow" aria-hidden="true">→</div>'+
          '<div class="io-box out"><small>얻은 결과</small>'+esc(c.outputText)+'</div>'+
        '</div>'+
        '<div class="card-btn"><button type="button" class="secondary-button" data-action="open-case" data-id="'+c.id+'">결과 화면 보기 →</button></div>'+
      '</article>'
    ).join('')+'</div>';
}

/* 5. 파일 준비 팁 — 초간단 3색 신호등 + 접힌 템플릿 */
function guideView(){
  const code=templates[state.guideTab]||templates.md;
  return '<div class="page-head"><div><h1>AI가 잘 읽는 파일 준비 팁</h1><p>복잡한 문서도 아래 3가지만 기억하면 훨씬 정확해져요.</p></div></div>'+
    '<div class="traffic-grid">'+
      '<section class="card traffic-card good"><span class="traffic-dot"><i></i>바로 올려도 좋아요</span><strong>CSV · JSON · MD · TXT</strong><p>구조가 깔끔해서 AI와 Mini-RAG가 오차 없이 바로 읽어요.</p></section>'+
      '<section class="card traffic-card mid"><span class="traffic-dot"><i></i>표만 꺼내면 좋아요</span><strong>Excel · HTML</strong><p>HTML 파일을 여기 올리면 안에 있는 표를 CSV로 자동 추출해 드려요.</p></section>'+
      '<section class="card traffic-card conv"><span class="traffic-dot"><i></i>바꿔 올리면 좋아요</span><strong>한글(HWPX) · 워드 · PPT · PDF</strong><p>병합 표·그림이 많아 MD나 JSON으로 정리해 넣으면 훨씬 정확해요.</p></section>'+
    '</div>'+
    '<section class="card simple-rules"><h2>한글·워드 문서를 바꿀 때 3가지만 지켜주세요</h2><ol class="rule-list">'+
      '<li><strong>병합된 표 칸은 풀기</strong> — 칸이 합쳐져 있으면 AI가 줄을 헷갈려요.</li>'+
      '<li><strong>쪽번호·머리글 빼기</strong> — 반복되는 장식 글은 지우고 본문만 남겨요.</li>'+
      '<li><strong>맨 위에 제목·부서·날짜 적기</strong> — 나중에 AI가 출처를 바로 찾을 수 있어요.</li>'+
    '</ol></section>'+
    '<details class="fold-box"><summary><span>우리 팀 표준 양식 보기 (MD · JSON 복사 및 다운로드)</span></summary><div class="fold-body">'+
      '<div class="code-head"><div class="code-tabs">'+
        '<button type="button" class="filter-pill '+(state.guideTab==='md'?'active':'')+'" data-action="guide-tab" data-id="md">Markdown (.md)</button>'+
        '<button type="button" class="filter-pill '+(state.guideTab==='json'?'active':'')+'" data-action="guide-tab" data-id="json">JSON (.json)</button>'+
      '</div><div style="display:flex;gap:8px">'+
        '<button type="button" class="secondary-button" data-action="copy-tpl" style="min-height:36px;font-size:13px">복사하기</button>'+
        '<button type="button" class="primary-button" data-action="down-tpl" style="min-height:36px;font-size:13px">샘플 다운로드</button>'+
      '</div></div>'+
      '<pre class="code-block">'+esc(code)+'</pre>'+
    '</div></details>'+
    '<div class="bottom-actions"><button type="button" class="primary-button" data-action="go" data-id="home">내 파일 올려보기 →</button></div>';
}

/* 6. AI 모델 보기 — 쉬운 1줄 설명 카드 */
const modelGroups=['전체','예측·분류','추세','이상·그룹','문서','사진·음성'];
function modelFiltersHtml(){
  return modelGroups.map(g=>'<button type="button" class="filter-pill '+(state.modelFilter===g?'active':'')+'" data-action="model-filter" data-id="'+g+'">'+g+'</button>').join('');
}
function modelGridHtml(){
  const q=state.query.trim().toLowerCase();
  const list=modelList.filter(m=>(state.modelFilter==='전체'||m.group===state.modelFilter)&&[m.name,m.type,m.easy,m.learning].join(' ').toLowerCase().includes(q));
  return list.length?list.map(m=>
    '<article class="card model-card"><div class="model-card-top"><h3>'+esc(m.name)+'</h3><span class="tag ai">'+esc(m.type)+'</span></div>'+
    '<p>'+esc(m.easy)+'</p>'+
    '<details><summary>자세히 보기</summary><p><strong>학습 방식:</strong> '+esc(m.learning)+'<br><strong>버전 기준:</strong> '+esc(m.version)+'</p></details></article>'
  ).join(''):'<p class="quiet-note" style="grid-column:1/-1;margin:20px 0">조건에 맞는 AI가 없어요.</p>';
}
function modelsView(){
  return '<div class="page-head"><div><h1>AI 모델 쉽게 보기</h1><p>이름은 어려워 보여도, 언제 쓰는지 한 줄만 알면 됩니다.</p></div></div>'+
    '<div class="search-row"><input id="model-search" class="search-input" type="search" placeholder="궁금한 AI나 업무 검색 (예: 요약, 예측, 사진)" value="'+esc(state.query)+'"></div>'+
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
  if(i===j)return '서로 다른 열을 선택해 주세요.';
  let n=0,mx=0,my=0,xx=0,yy=0,xy=0;
  for(const r of d.rows){
    const x=csvNumber(r[i]),y=csvNumber(r[j]);
    if(x===null||y===null)continue;
    n++;const dx=x-mx,dy=y-my;mx+=dx/n;my+=dy/n;xx+=dx*(x-mx);yy+=dy*(y-my);xy+=dx*(y-my);
  }
  if(n<2||!xx||!yy)return '관계를 계산할 숫자 데이터가 부족해요.';
  const r=Math.max(-1,Math.min(1,xy/Math.sqrt(xx*yy)));
  return '상관계수 '+r.toFixed(3)+' ('+(Math.abs(r)>=0.7?'뚜렷한 관계':Math.abs(r)>=0.3?'보통 관계':'약한 관계')+' · '+n+'행 기준)';
}

/* 파일 파싱 & 다운로드 유틸 */
function parseCsv(text){
  const rows=[];let row=[],cell='',quoted=false,closed=false;
  const pushCell=()=>{if(row.length>=100)throw Error('최대 100열까지 미리보기할 수 있어요.');row.push(cell.trim());cell='';closed=false;};
  const pushRow=()=>{pushCell();if(row.some(Boolean)){if(rows.length&&row.length!==rows[0].length)throw Error('열 개수가 맞지 않는 줄이 있어요.');if(rows.length>50000)throw Error('최대 5만 행까지 미리보기할 수 있어요.');rows.push(row);}row=[];};
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(quoted){if(c!=='"')cell+=c;else if(text[i+1]==='"'){cell+='"';i++;}else{quoted=false;closed=true;}}
    else if(c===',')pushCell();
    else if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;pushRow();}
    else if(c==='"'&&!cell&&!closed)quoted=true;
    else cell+=c;
  }
  if(row.length||cell||closed)pushRow();
  if(rows.length<2)throw Error('첫 줄에 열 이름이 있는 CSV 파일인지 확인해 주세요.');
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
  }catch{toast('복사에 실패했어요. 저장 버튼을 이용해 주세요.');}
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
    for(const t of doc.querySelectorAll('table')){
      const trs=[...t.querySelectorAll('tr')].map(tr=>[...tr.querySelectorAll('th,td')].map(c=>c.textContent.replace(/\s+/g,' ').trim())).filter(r=>r.some(Boolean));
      if(trs.length>=2){
        const n=Math.max(...trs.map(r=>r.length));
        const cols=trs[0].map((c,i)=>c||'열 '+(i+1));while(cols.length<n)cols.push('열 '+(cols.length+1));
        const rows=trs.slice(1).map(r=>{const c=r.slice(0,n);while(c.length<n)c.push('');return c;});
        return {cols,rows};
      }
    }
    return {text:(doc.body?.textContent||'').trim()};
  }catch{return {text:html};}
}

let readSeq=0;
async function acceptFile(f){
  const seq=++readSeq;
  if(!f)return;
  const ext=(f.name.includes('.')?f.name.split('.').pop():'').toLowerCase();
  if(!supportedExts.includes(ext)){toast('지원하는 파일 형식을 선택해 주세요.');return;}
  const d={file:f.name,name:f.name,ext,sample:false,size:formatBytes(f.size),cols:[],rows:[],tasks:[],textPreview:'',textLength:0,htmlTableExtracted:false};
  if(ext==='csv'){
    try{
      const res=await readSlice(f);if(seq!==readSeq)return;
      let raw=res.text.replace(/^\uFEFF/,'');
      if(res.truncated){const i=raw.lastIndexOf('\n');if(i>0)raw=raw.slice(0,i);}
      const rows=parseCsv(raw);
      d.cols=rows.shift().map((c,i)=>c||'열 '+(i+1));d.rows=rows;
    }catch(e){toast(e.message||'CSV를 읽지 못했어요.');return;}
  }else if(ext==='json'||ext==='jsonl'){
    try{
      const res=await readSlice(f);if(seq!==readSeq)return;
      d.textLength=res.text.length;d.textPreview=res.text.slice(0,2000);
      const parsed=ext==='jsonl'?res.text.split(/\r?\n/).filter(Boolean).slice(0,100).map(l=>JSON.parse(l)):(!res.truncated?JSON.parse(res.text):null);
      if(Array.isArray(parsed)&&parsed[0]&&typeof parsed[0]==='object'){
        d.cols=[...new Set(parsed.slice(0,30).flatMap(o=>Object.keys(o||{})))].slice(0,40);
        d.rows=parsed.slice(0,2000).map(o=>d.cols.map(k=>o?.[k]==null?'':typeof o[k]==='object'?JSON.stringify(o[k]):String(o[k])));
      }
      d.tasks=d.cols.length?['classify','predict','anomaly','text']:['text'];
    }catch{d.tasks=['text'];}
  }else if(ext==='html'||ext==='htm'){
    try{
      const res=await readSlice(f);if(seq!==readSeq)return;
      const ex=extractHtmlTable(res.text);
      if(ex.cols?.length){d.cols=ex.cols;d.rows=ex.rows;d.htmlTableExtracted=true;d.tasks=['classify','predict','anomaly','text'];}
      else{d.textLength=(ex.text||'').length;d.textPreview=(ex.text||'').slice(0,2000);d.tasks=['text'];}
    }catch{d.tasks=['text'];}
  }else if(['md','markdown','txt','xml'].includes(ext)){
    try{const res=await readSlice(f,512*1024);if(seq!==readSeq)return;d.textLength=res.text.length;d.textPreview=res.text.slice(0,2000);}catch{}
    d.tasks=['text'];
  }else if(['xlsx','xls'].includes(ext))d.tasks=['classify','predict','forecast','anomaly'];
  else if(['png','jpg','jpeg','webp'].includes(ext))d.tasks=['image'];
  else if(['wav','mp3','m4a'].includes(ext))d.tasks=['audio'];
  else d.tasks=['text'];
  openDataset(d);
  toast(d.htmlTableExtracted?'HTML 표를 자동으로 꺼냈어요!':'파일을 불러왔어요.');
}

function openDataset(d,opts={}){
  state.dataset=d;
  state.caseRef=opts.caseRef||null;
  const tasks=availableTasks(d);
  state.task=opts.task||d.defaultTask||tasks[0]||'text';
  state.model=opts.model||taskDefs[state.task].models[0];
  state.result=Boolean(opts.openResults);
  go(opts.openResults?'results':'setup');
}

let timer=null;
function runDemo(){
  if(timer)return;
  content.innerHTML=stepsBar('setup')+'<section class="card loading-box"><h2>결과를 정리하고 있어요</h2><div class="loading-track"><i></i></div><button type="button" class="secondary-button" data-action="cancel-demo">취소</button></section>';
  timer=setTimeout(()=>{timer=null;state.result=true;go('results');},650);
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
  const p=getPage();
  document.title=pages[p]+' | Easy Data Analysis';
  document.querySelector('#current-page').textContent=pages[p];
  document.querySelectorAll('.nav-link').forEach(a=>{
    const active=a.dataset.page===({setup:'home',results:'home',stats:'home'}[p]||p);
    a.classList.toggle('active',active);
    if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  });
  content.innerHTML=({home:homeView,setup:setupView,results:resultsView,stats:statsView,cases:casesView,guide:guideView,models:modelsView})[p]();
  const z=document.querySelector('#dropzone'),inp=document.querySelector('#local-file');
  if(z&&inp){
    inp.addEventListener('change',()=>acceptFile(inp.files[0]));
    z.addEventListener('dragover',e=>{e.preventDefault();z.classList.add('dragover');});
    z.addEventListener('dragleave',()=>z.classList.remove('dragover'));
    z.addEventListener('drop',e=>{e.preventDefault();z.classList.remove('dragover');acceptFile(e.dataTransfer.files[0]);});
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

function exportReport(type){
  const d=state.dataset;if(!d)return;
  const rep=buildResultData(d),total=rep.values.reduce((a,b)=>a+b,0)||1;
  const base=(d.name||d.file||'result').replace(/\.[^.]+$/,'').replace(/[^\w가-힣-]+/g,'_');
  if(type==='md'){
    const text=['# '+rep.title,'','- 결론: '+rep.oneLine,'- 사용 AI: '+rep.m.name,'','| 구분 | 수치 | 비중 |','| --- | ---: | ---: |',...rep.labels.map((l,i)=>'| '+l+' | '+rep.values[i].toLocaleString()+rep.unit+' | '+(rep.values[i]/total*100).toFixed(1)+'% |')].join('\n');
    copyText(text,'보고서용 요약 글을 복사했어요.');
  }else if(type==='csv'){
    downloadFile(base+'_요약.csv',toCsv(['구분','수치','단위','비중(%)'],rep.labels.map((l,i)=>[l,rep.values[i],rep.unit,(rep.values[i]/total*100).toFixed(1)])),'text/csv;charset=utf-8');
    toast('요약표 CSV를 저장했어요.');
  }else{
    downloadFile(base+'_결과.json',JSON.stringify({title:rep.title,file:d.file,model:rep.m.name,conclusion:rep.oneLine,items:rep.labels.map((l,i)=>({label:l,value:rep.values[i],unit:rep.unit,share_pct:Number((rep.values[i]/total*100).toFixed(1))}))},null,2),'application/json;charset=utf-8');
    toast('JSON 파일을 저장했어요.');
  }
}

document.addEventListener('click',e=>{
  const b=e.target.closest('[data-action]');if(!b||b.disabled)return;
  const a=b.dataset.action,id=b.dataset.id;
  switch(a){
    case 'choose-file':document.querySelector('#local-file')?.click();break;
    case 'sample':{const s=sampleDefs.find(x=>x.id===id);if(s)openDataset({...s});break;}
    case 'clear-data':state.dataset=null;state.caseRef=null;state.result=false;go('home');break;
    case 'go':go(id);break;
    case 'pick-task':state.task=id;state.model=taskDefs[id].models[0];state.result=false;render();break;
    case 'pick-model':state.model=id;state.result=false;render();break;
    case 'run-demo':runDemo();break;
    case 'cancel-demo':render(true);break;
    case 'case-filter':state.caseFilter=id;render();break;
    case 'open-case':{
      const c=publicCases.find(x=>x.id===id);if(!c)break;
      const d=c.customDataset?{...c.customDataset}:{...(sampleDefs.find(s=>s.id===c.sampleId)||sampleDefs[0]),name:c.title};
      openDataset(d,{caseRef:c,task:c.task,model:c.modelId,openResults:true});
      break;
    }
    case 'guide-tab':state.guideTab=id;render();document.querySelector('.fold-box')?.setAttribute('open','');break;
    case 'copy-tpl':copyText(templates[state.guideTab]||templates.md,'표준 양식을 복사했어요.');break;
    case 'down-tpl':downloadFile(state.guideTab==='json'?'표준양식.json':'표준양식.md',templates[state.guideTab]||templates.md,'text/plain;charset=utf-8');toast('샘플 파일을 저장했어요.');break;
    case 'model-filter':state.modelFilter=id;refreshModels();break;
    case 'export-html-csv':if(state.dataset?.htmlTableExtracted){downloadFile((state.dataset.file||'table').replace(/\.[^.]+$/,'')+'.csv',toCsv(state.dataset.cols,state.dataset.rows),'text/csv;charset=utf-8');toast('CSV로 저장했어요.');}break;
    case 'export-md':exportReport('md');break;
    case 'export-csv':exportReport('csv');break;
    case 'export-json':exportReport('json');break;
    case 'run-csv':if(isTabularCalculable(state.dataset)){state.dataset.stats=csvStats(state.dataset);go('stats');}break;
    case 'csv-pair':document.querySelector('#pair-result').textContent=csvPair(state.dataset,Number(document.querySelector('#csv-x').value),Number(document.querySelector('#csv-y').value));break;
  }
});

document.addEventListener('input',e=>{
  if(e.target.id==='model-search'){state.query=e.target.value;state.modelFilter='전체';refreshModels();}
});
window.addEventListener('hashchange',()=>{closeNav();render(true);});
const dlg=document.querySelector('#help-dialog');
['side-help','top-help'].forEach(id=>document.getElementById(id).addEventListener('click',()=>dlg.showModal()));
['help-close','help-done'].forEach(id=>document.getElementById(id).addEventListener('click',()=>dlg.close()));
document.querySelector('#mobile-menu').addEventListener('click',()=>{
  const open=document.querySelector('#sidebar').classList.toggle('open');
  document.querySelector('#mobile-menu').setAttribute('aria-expanded',String(open));
});
document.querySelectorAll('.nav-link,.brand').forEach(a=>a.addEventListener('click',e=>{
  if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  e.preventDefault();go(a.getAttribute('href').slice(1));
}));
document.addEventListener('click',e=>{if(!e.target.closest('#sidebar')&&!e.target.closest('#mobile-menu')&&document.querySelector('#sidebar').classList.contains('open'))closeNav();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.querySelector('#sidebar').classList.contains('open'))closeNav();});

render();
