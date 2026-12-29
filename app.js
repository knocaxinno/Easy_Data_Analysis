'use strict';
const content = document.querySelector('#content');
const pages = {data:'데이터 확인',stats:'CSV 기초 통계',home:'데이터 선택',models:'AI 모델 둘러보기',workflow:'모델 선택',results:'분석 결과'};
const modelList = [
  {id:'rf',name:'Random Forest',type:'머신러닝',task:'예측·분류',input:'정형데이터',desc:'여러 결정 트리를 결합하여 수치 예측 또는 분류를 수행하는 모델',why:'정형 데이터의 기본 비교 모델로 사용하기 좋습니다.',mode:'학습',support:'후속 구현 대상'},
  {id:'xgb',name:'XGBoost',type:'머신러닝',task:'예측·분류',input:'정형데이터',desc:'트리 기반 부스팅을 이용한 수치 예측 및 분류',why:'여러 변수 간 비선형 관계를 탐색하는 데 활용할 수 있습니다.',mode:'학습',support:'후속 구현 대상'},
  {id:'linear',name:'Linear Regression',type:'머신러닝',task:'예측',input:'정형데이터',desc:'입력 변수와 목표 수치 간의 선형 관계를 추정',why:'결과를 해석하기 쉬운 비교 기준 모델입니다.',mode:'학습',support:'후속 구현 대상'},
  {id:'isolation',name:'Isolation Forest',type:'머신러닝',task:'이상탐지',input:'정형·센서 데이터',desc:'일반적인 데이터 패턴과 다른 관측치를 찾는 모델',why:'고장 라벨이 없는 데이터에서도 이상치를 탐색할 수 있습니다.',mode:'학습',support:'후속 구현 대상'},
  {id:'kmeans',name:'K-Means',type:'머신러닝',task:'군집화',input:'정형데이터',desc:'유사한 특징을 가진 데이터를 그룹으로 묶는 모델',why:'정답 라벨 없이 유사한 운전 조건을 묶어볼 수 있습니다.',mode:'학습',support:'후속 구현 대상'},
  {id:'arima',name:'ARIMA',type:'통계 모델',task:'시계열',input:'시계열 데이터',desc:'과거 수치의 변화와 자기상관 관계를 기반으로 예측',why:'일정한 시간 간격의 수치 이력에 대한 기준 예측에 활용됩니다.',mode:'학습',support:'후속 구현 대상'},
  {id:'lstm',name:'LSTM',type:'딥러닝',task:'시계열',input:'시계열 데이터',desc:'긴 시퀀스 내 시간적 의존성을 학습하는 신경망',why:'시간에 따른 복잡한 패턴을 다룰 때 후보가 될 수 있습니다.',mode:'학습',support:'시연 후보'},
  {id:'chronos',name:'Chronos',type:'딥러닝',task:'시계열',input:'시계열 데이터',desc:'사전 학습된 시계열 예측 모델 계열',why:'사전 학습 모델을 활용한 시계열 예측을 검토할 수 있습니다.',mode:'추론',support:'시연 후보',hub:'time-series-forecasting'},
  {id:'vit',name:'Vision Transformer',type:'딥러닝',task:'이미지',input:'이미지',desc:'이미지 패치의 특성을 이용한 이미지 분류 모델 계열',why:'이미지 분류와 시각적 특성 추출에 활용할 수 있습니다.',mode:'추론·추가 학습',support:'시연 후보',hub:'image-classification'},
  {id:'yolo',name:'YOLO',type:'딥러닝',task:'이미지',input:'이미지',desc:'이미지 안의 객체와 위치를 검출하는 모델 계열',why:'사진에서 특정 객체를 찾는 작업에 활용할 수 있습니다.',mode:'추론·추가 학습',support:'시연 후보',hub:'object-detection'},
  {id:'bert',name:'BERT',type:'딥러닝',task:'텍스트',input:'문서·텍스트',desc:'문장의 의미를 이해하고 텍스트 분류에 활용하는 모델 계열',why:'문서 유형 및 업무 텍스트 분류에 활용할 수 있습니다.',mode:'추론·추가 학습',support:'시연 후보',hub:'text-classification'},
  {id:'bart',name:'BART',type:'딥러닝',task:'텍스트',input:'문서·텍스트',desc:'문서 요약 등 텍스트 생성 작업에 적용되는 모델 계열',why:'긴 문서에서 주요 내용을 요약하는 후보입니다. 한국어 모델 검토가 필요합니다.',mode:'추론',support:'시연 후보',hub:'summarization'},
  {id:'whisper',name:'Whisper',type:'딥러닝',task:'음성',input:'음성',desc:'음성 데이터를 텍스트로 변환하는 사전 학습 모델 계열',why:'업무 음성 기록의 텍스트화에 활용할 수 있습니다.',mode:'추론',support:'시연 후보',hub:'automatic-speech-recognition'}
];
const sampleDefs = [
  {id:'operation',name:'설비 운전 데이터',file:'sample_operation.csv',unit:'CSV',detail:'온도 · 압력 · 유량 · 전력사용량',cols:['일자','온도(°C)','압력(bar)','유량(m³/h)','전력(kWh)'],rows:Array.from({length:48},(_,i)=>['2026-01-'+String(i%28+1).padStart(2,'0')+' '+String(Math.floor(i/28)*12).padStart(2,'0')+':00',(54+(i*7%19)*.6).toFixed(1),(3.2+(i*5%13)*.11).toFixed(2),(110+(i*11%31)).toFixed(1),(75+(i*13%37)*.4).toFixed(1)]),tasks:['predict','anomaly','cluster']},
  {id:'volume',name:'월별 입출하 이력',file:'sample_monthly_volume.csv',unit:'CSV',detail:'월별 입고량 · 출고량 · 재고량',cols:['월','입고량','출고량','기말재고량'],rows:Array.from({length:36},(_,i)=>[String(2023+Math.floor(i/12))+'-'+String(i%12+1).padStart(2,'0'),String(9500+i*78+(i*97%1500)),String(9000+i*62+(i*67%1100)),String(38000+i*180+(i*91%750))]),tasks:['forecast','predict','anomaly']},
  {id:'maintenance',name:'설비 정비 이력',file:'sample_maintenance.csv',unit:'CSV',detail:'정비 유형 · 가동시간 · 고장 여부',cols:['설비 구분','가동시간(h)','정비횟수','고장 여부'],rows:Array.from({length:40},(_,i)=>[['펌프','모터','밸브'][i%3],String(1200+i*37),String(i*3%7),i%7===0?'고장':'정상']),tasks:['classify','cluster','anomaly']}
];
const taskDefs = {
  predict:{name:'수치 예측',desc:'입력 변수를 이용해 목표 수치를 예측합니다.',models:['xgb','rf','linear']},
  anomaly:{name:'이상징후 탐지',desc:'평상시 패턴과 다른 값이나 조건을 찾아봅니다.',models:['isolation','kmeans']},
  cluster:{name:'데이터 유형 분류',desc:'유사한 데이터끼리 그룹으로 묶습니다.',models:['kmeans']},
  forecast:{name:'미래 추세 예측',desc:'시간 흐름에 따른 값을 예측하는 방법입니다.',models:['arima','chronos','lstm']},
  classify:{name:'고장·상태 분류',desc:'상태 라벨이 있는 자료에서 분류 모델을 검토합니다.',models:['rf','xgb']},
  image:{name:'이미지 분석',desc:'이미지 분류 또는 객체 탐지를 검토합니다.',models:['vit','yolo']},
  text:{name:'문서 이해 및 요약',desc:'문서 분류 및 텍스트 요약 후보를 탐색합니다.',models:['bert','bart']},
  audio:{name:'음성 인식',desc:'음성 기록을 텍스트로 변환하는 후보입니다.',models:['whisper']}
};
let state = {dataset:null,task:null,model:null,modelDetail:'xgb',filter:'예측',suggestedOnly:false,preferredTask:null,query:'',node:0,result:false,settings:{missing:'결측치 확인',target:'자동 추천',validation:'학습·검증 구분'}};
const esc = x => String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const model = id => modelList.find(m=>m.id===id) || null;
const arrow = '<span class="button-arrow" aria-hidden="true">→</span>';
const button = (label,action,variant='primary',attrs='')=>'<button class="'+variant+'-button" data-action="'+action+'" '+attrs+'>'+label+'</button>';
const header=(title,desc,extra='')=>'<div class="page-heading"><div><h1>'+title+'</h1><p class="description">'+desc+'</p></div>'+extra+'</div>';
function fileInput(){return '<input type="file" id="local-file" class="file-input" accept=".csv,.xlsx,.xls,.pdf,.txt,.png,.jpg,.jpeg,.wav,.mp3" aria-label="분석할 파일 선택" tabindex="-1">';}
function uploadPanel(){return '<section class="panel upload-panel"><div class="panel-head"><div><h2>파일 업로드</h2><p>첫 행에 열 이름이 있는 CSV는 내용을 미리 볼 수 있습니다.</p></div></div><div id="dropzone" class="dropzone"><span class="file-symbol" aria-hidden="true">↑</span><strong>파일을 끌어다 놓으세요</strong><p class="format">CSV, Excel, PDF, TXT, 이미지, 음성 · 최대 20MB</p>'+button('내 PC에서 파일 선택','choose-file')+fileInput()+'</div><div class="privacy-note"><span class="shield" aria-hidden="true">✓</span><span>CSV 최대 5만 행 · 100열 · 100만 칸</span></div></section>';}
const categories=['예측','분류','이상탐지','군집화','시계열','이미지','텍스트','음성','전체'];
function matchingTasks(d,id){
  if(!d||!id)return [];
  return availableTasks(d).filter(t=>taskDefs[t]?.models.includes(id));
}
function stepLine(page){
 const steps=page==='stats'?[['home','데이터 선택'],['stats','기초 통계']]:[['home','데이터 선택'],['workflow','모델 선택'],['results','결과 확인']];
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
  header('우리 팀 데이터로 무엇을 알아볼까요?',selected?'선택한 모델에 사용할 데이터를 준비하세요.':'분석할 업무 파일을 선택하세요.')+
  (state.dataset?resumeBar():selectionBar())+uploadPanel()+samplesPanel()+
  '<p class="security-reminder">공개 시연 사이트입니다. 가상 데이터 또는 공개 사용이 승인된 파일만 선택하세요.</p></div>';
}
const sampleQuestions={
 operation:'설비 운전 중 이상이 생긴 시점은 언제일까요?',
 volume:'다음 달 출하량은 얼마나 될까요?',
 maintenance:'어떤 설비를 먼저 점검해야 할까요?'
};
function samplesPanel(){
 const options=sampleDefs.map(d=>{
  const label=sampleQuestions[d.id]||d.detail;
  return '<button class="sample-row" data-action="sample" data-id="'+d.id+'"><span class="sample-name"><span class="sample-title">'+esc(d.name)+'</span><span class="sample-meta">'+esc(label)+'</span></span><span class="sample-action" aria-hidden="true">→</span></button>';
 });
 return '<details class="sample-prompt"><summary>샘플 데이터를 사용할까요?</summary><div class="samples-list">'+options.join('')+'</div></details>';
}
function selectionBar(){
 const m=model(state.model);
 return m?'<div class="current-selection"><span><small>선택한 AI 모델</small><strong>'+esc(m.name)+'</strong></span>'+button('모델 변경','go-models','secondary')+'</div>':'';
}
function profileRows(d){const values=d.rows||[],columns=d.cols||[];const missing=values.reduce((sum,row)=>sum+columns.filter((_,i)=>String(row[i]??'').trim()==='').length,0);return [['파일 형식',d.ext.toUpperCase()],[d.truncated?'확인한 행':'데이터 행',values.length?values.length.toLocaleString():'확인 전'],['컬럼 수',columns.length?columns.length:'확인 전'],['결측값',columns.length?missing.toLocaleString():'확인 전']];}
function dataPreview(d){
 if(!d.cols?.length)return '<p class="plain-note">이 형식은 파일 선택까지만 지원합니다. 파일 내용 분석은 후속 구현 대상입니다.</p>';
 return '<details open class="preview-details panel"><summary>데이터 미리보기 <span class="small-muted">('+d.rows.length.toLocaleString()+'행 · '+d.cols.length+'열'+(d.truncated?' · 일부 확인':'')+')</span></summary><div class="profile-grid">'+profileRows(d).map(v=>'<div class="profile-stat"><p>'+v[0]+'</p><strong>'+v[1]+'</strong></div>').join('')+'</div><div class="table-wrap"><table><thead><tr>'+d.cols.map(c=>'<th scope="col">'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+d.rows.slice(0,5).map(r=>'<tr>'+d.cols.map((_,i)=>'<td>'+esc(r[i]??'')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div></details>';
}
const questions={
 predict:'목표 수치를 예측하고 싶어요',
 anomaly:'평소와 다른 기록을 찾고 싶어요',
 cluster:'비슷한 항목끼리 묶고 싶어요',
 forecast:'앞으로의 추세를 보고 싶어요',
 classify:'정상과 고장을 구분하고 싶어요',
 text:'문서를 분류하거나 요약하고 싶어요',
 image:'사진 속 대상을 구분하고 싶어요',
 audio:'녹음을 글로 옮기고 싶어요'
};
const modelUse={
 xgb:'여러 조건이 복잡하게 얽혀 있을 때',rf:'여러 조건을 종합해 판단할 때',linear:'어떤 요인이 수치에 영향을 주는지 설명할 때',
 isolation:'평소와 크게 다른 운전 기록을 찾을 때',kmeans:'비슷한 특성을 가진 항목을 묶을 때',
 arima:'일정 간격으로 기록한 한 지표의 추세를 볼 때',chronos:'새로운 시계열의 변화 방향을 살펴볼 때',lstm:'긴 기간에 걸쳐 반복되는 흐름을 살펴볼 때',
 vit:'사진 전체가 어떤 유형인지 구분할 때',yolo:'사진 속 물체의 위치와 개수를 확인할 때',
 bert:'문서의 주제나 유형을 구분할 때',bart:'긴 문서의 핵심 내용을 요약할 때',whisper:'회의나 인터뷰 녹음을 글로 옮길 때'
};
function availableTasks(d){
 if(!d)return [];
 if(d.sample)return d.tasks;
 if(['csv','xlsx','xls'].includes(d.ext)){
  const choices=['predict','anomaly','cluster','forecast','classify'];
  if(d.ext==='csv'&&d.rows.length&&!d.rows.some(row=>row.some(v=>csvNumber(v)!==null)))return ['text'];
  if(d.cols.some(c=>/날짜|월|일자|date|time/i.test(c)))return ['forecast','predict','anomaly','cluster','classify'];
  return choices;
 }
 return d.tasks;
}
function analysis(){
 const d=state.dataset;
 if(!d)return uploadView();
 const info=d.cols.length?d.rows.length.toLocaleString()+'행 · '+d.cols.length+'열':'파일 형식 확인 완료';
 return '<div class="guided-page data-ready">'+stepLine('home')+
  header('분석할 데이터',d.sample?'가상 샘플을 선택했습니다.':'파일을 확인하고 업무에 맞는 분석 방법을 선택하세요.')+
  '<section class="panel file-selected"><div class="analysis-head"><div class="file-summary"><span class="sample-icon">'+esc(d.ext.toUpperCase())+'</span><div><span class="filename">'+esc(d.name||d.file)+'</span><small>'+esc(info)+'</small></div></div>'+button('데이터 변경','reset-data','secondary')+'</div></section>'+
  '<section class="panel next-panel"><div><h2>AI 활용 시연</h2><p>분석 목적과 모델을 고르면 가상 결과를 볼 수 있습니다.</p></div>'+button('분석 모델 선택 '+arrow,'go-workflow')+'</section>'+
  (isCsv(d)?'<div class="stats-route"><span>내 CSV의 평균과 빈칸 수를 확인할 수 있습니다.</span>'+button('기초 통계 계산','run-csv','secondary')+'</div>':'')+
  (d.cols.length?dataPreview(d):'<p class="plain-note">파일 형식에 맞춰 모델을 안내합니다. 내용 미리보기와 실제 통계 계산은 CSV에서 이용하세요.</p>')+'</div>';
}
function filteredModels(){
 const q=state.query.trim().toLowerCase();
 return modelList.filter(m=>(state.filter==='전체'||m.task.includes(state.filter))&&(!state.suggestedOnly||matchingTasks(state.dataset,m.id).length)&&[m.name,m.type,m.task,m.input,m.desc].join(' ').toLowerCase().includes(q));
}
function library(){
 const m=model(state.model);
 return '<div class="guided-page">'+header('AI 모델 둘러보기','직접 사용할 모델을 선택하거나 데이터에 맞는 후보를 확인하세요.')+
  (state.dataset?'<div class="data-context"><span>선택한 데이터: <strong>'+esc(state.dataset.name||state.dataset.file)+'</strong></span><button class="text-button" data-action="go-data">데이터 확인</button></div>':'')+
  '<section class="panel picker-panel"><div class="picker-top"><h2>분석 목적</h2><label class="searchbox"><span aria-hidden="true">⌕</span><input id="model-search" type="search" placeholder="모델 검색" aria-label="모델 검색" value="'+esc(state.query)+'"></label></div><div id="model-categories" class="category-tabs" role="group" aria-label="분석 목적">'+categoryTabs()+'</div>'+
  '<div id="model-list">'+modelListView()+'</div></section>'+
  '<div class="picker-footer">'+(state.dataset?'<button class="text-button" data-action="toggle-suggestions">'+(state.suggestedOnly?'전체 모델 보기':'데이터에 맞는 후보만 보기')+' '+arrow+'</button>':'<button class="text-button" data-action="start-data">데이터 업로드 '+arrow+'</button>')+'</div>'+
  (m?'<p class="plain-note">현재 선택: '+esc(m.name)+'</p>':'')+'<p class="security-reminder">모델 목록은 시연용입니다. 실제 실행 및 라이선스는 후속 검토 대상입니다.</p></div>';
}
function categoryTabs(){
 return categories.map(t=>'<button class="category-tab '+(state.filter===t?'active':'')+'" data-action="set-category" data-id="'+t+'" aria-pressed="'+(state.filter===t)+'">'+t+'</button>').join('');
}
function modelListView(){
 const list=filteredModels();
 return '<p class="picker-count">'+(state.suggestedOnly?'데이터 특성 기반 참고 후보 · ':'')+list.length+'개 모델</p>'+
 (list.length?'<div class="model-choice-list">'+list.map(m=>'<article class="model-choice"><div class="choice-main"><div class="choice-text"><div class="choice-name"><h3>'+esc(m.name)+'</h3><span class="choice-type">'+esc(m.type)+'</span></div><p>'+esc(m.desc)+'</p></div>'+(state.dataset&&!matchingTasks(state.dataset,m.id).length?'<span class="small-muted">다른 데이터 필요</span>':button(state.model===m.id?'다시 선택':'선택 '+arrow,'select-model','primary','data-id="'+m.id+'" aria-label="'+esc(m.name)+' 모델 선택"'))+'</div><details class="model-extra"><summary>모델 정보 보기</summary><div><p>'+esc(m.why)+'</p><dl><div><dt>입력 데이터</dt><dd>'+esc(m.input)+'</dd></div><div><dt>활용 방식</dt><dd>'+esc(m.mode)+'</dd></div><div><dt>실행 상태</dt><dd>'+esc(m.support)+'</dd></div></dl>'+(m.hub?'<a href="https://huggingface.co/models?pipeline_tag='+encodeURIComponent(m.hub)+'" target="_blank" rel="noopener noreferrer">Hugging Face 관련 모델 보기 ↗</a>':'')+'</div></details></article>').join('')+'</div>':'<div class="empty-state"><p>조건에 맞는 모델이 없습니다.</p><button class="text-button" data-action="clear-filter">전체 모델 보기</button></div>');
}
function refreshModels(){document.querySelector('#model-categories').innerHTML=categoryTabs();document.querySelector('#model-list').innerHTML=modelListView();}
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
function setDataset(d){
 readSequence++;
 if(state.dataset){state.model=null;state.preferredTask=null;}
 state.dataset=d;
 const tasks=matchingTasks(d,state.model);
 const firstTask={operation:'anomaly',volume:'forecast',maintenance:'classify'}[d.id];
 state.task=tasks.includes(state.preferredTask)?state.preferredTask:tasks[0]||firstTask||availableTasks(d)[0];
 state.model=tasks.length?state.model:taskDefs[state.task].models[0];
 state.result=false;
 state.node=0;
 state.showSteps=false;
 go('data');
}
const workflowItems=()=>[
  {title:'데이터 입력',sub:state.dataset?.file||'데이터 미선택',desc:'선택한 파일을 분석 파이프라인에 연결합니다.'},
  {title:'데이터 전처리',sub:state.settings.missing,desc:'누락된 값과 데이터 유형을 확인하는 단계입니다.'},
  {title:'AI 모델 설정',sub:model(state.model)?.name||'모델 미선택',desc:'선택한 AI 모델과 분석 목적을 설정합니다.'},
  {title:'검증 및 평가',sub:state.settings.validation,desc:'학습 데이터와 검증 데이터를 구분하고 모델 성능을 확인하는 절차입니다.'},
  {title:'결과 출력',sub:'분석 결과 확인',desc:'분석 결과와 업무 활용 아이디어를 검토합니다.'}
];
function inspector(){const w=workflowItems()[state.node];const opt=(name,label,choices)=>'<label for="setting-'+name+'">'+label+'</label><select data-setting="'+name+'" id="setting-'+name+'">'+choices.map(v=>'<option '+(state.settings[name]===v?'selected':'')+'>'+v+'</option>').join('')+'</select>';return '<aside class="panel inspector"><h2>'+esc(w.title)+'</h2><p>'+esc(w.desc)+'</p>'+(state.node===0?'<div class="notice">'+esc(state.dataset?.file||'데이터를 선택하지 않았습니다.')+'</div>'+button('데이터 선택','go-home','secondary'):state.node===1?opt('missing','결측치 처리',['결측치 확인','평균값 대체 (설정 예시)','결측 행 제외 (설정 예시)']):state.node===2?'<label>선택된 모델</label><div class="notice">'+esc(model(state.model)?.name||'미선택')+'</div>'+button('모델 변경','go-models','secondary'):state.node===3?opt('validation','검증 방법',['학습·검증 구분','시계열 검증 (설정 예시)','교차검증 (설정 예시)']):'<div class="notice">결과는 시연용 예시로 제공됩니다.</div>')+'<hr style="border:0;border-top:1px solid var(--line);margin:20px 0 0"><p style="font-size:12px">실제 학습이 아닌 시연입니다.</p>'+button('데이터 분석하기 '+arrow,'demo-run')+'</aside>';}
function workflowDetails(){
 return '<div class="workflow-layout"><section class="panel"><div class="panel-head"><div><h2>분석 흐름</h2><p>노드를 선택하면 오른쪽에 설정 항목이 표시됩니다.</p></div></div><div class="canvas">'+workflowItems().map((w,i)=>'<button class="flow-node '+(state.node===i?'active':'')+'" data-action="pick-node" data-id="'+i+'" aria-pressed="'+(state.node===i)+'"><span class="node-number">'+(i+1)+'</span><span><strong>'+esc(w.title)+'</strong><small>'+esc(w.sub)+'</small></span></button>'+(i<4?'<div class="flow-connector" aria-hidden="true"></div>':'')).join('')+'</div></section><div>'+inspector()+'</div></div>';}
function workflow(){
 const d=state.dataset;
 if(!d)return '<div class="guided-page">'+stepLine('workflow')+header('분석할 데이터를 먼저 선택하세요','파일을 올리거나 샘플을 고르면 알맞은 분석 목적을 확인할 수 있습니다.')+button('데이터 선택 '+arrow,'go-home')+'</div>';
 const tasks=availableTasks(d);
 const ids=taskDefs[state.task]?.models||[];
 const choices=tasks.map(t=>'<button type="button" class="business-question" data-action="choose-purpose" data-id="'+t+'" aria-pressed="'+(t===state.task)+'"><strong>'+questions[t]+'</strong><small>'+taskDefs[t].name+'</small></button>').join('');
 const models=ids.map(id=>'<button type="button" class="model-option" data-action="pick-model" data-id="'+id+'" aria-pressed="'+(state.model===id)+'"><span class="radio-mark" aria-hidden="true"></span><span><strong>'+esc(model(id).name)+'</strong><small>'+esc(modelUse[id])+'</small></span></button>').join('');
 return '<div class="guided-page">'+stepLine('workflow')+header('어떤 업무에 활용하고 싶으세요?',esc(d.name||d.file)+' · '+(d.sample?'샘플':'파일 형식 기준'),button('데이터로 돌아가기','go-data','secondary'))+
  '<div class="choice-layout"><section class="panel"><h2>분석 목적</h2>'+choices+'</section>'+
  '<section class="panel"><h2>사용할 모델</h2>'+models+
  '<div class="demo-action"><p>모델 학습 없이 미리 만든 결과를 보여줍니다.</p>'+button('데이터 분석하기 '+arrow,'demo-run','primary',ids.includes(state.model)?'':'disabled')+'</div></section></div>'+
  '<p class="security-reminder">분석 목적을 바꾸면 첫 번째 모델이 기본으로 선택됩니다. 원하는 모델로 변경할 수 있습니다.</p>'+
  (d.sample?'<details class="flow-details" '+(state.showSteps?'open':'')+'><summary>분석 단계와 설정 예시 보기</summary>'+workflowDetails()+'</details>':'')+'</div>';
}
const examples={
 predict:['수치 예측','예상 전력 사용량','전력 사용량을 예상해 설비별 운영 계획을 세울 수 있습니다.',['1호기','2호기','3호기'],[82,64,73],'kWh'],
 anomaly:['이상징후 탐지','우선 확인할 운전 기록','평소 범위를 벗어난 시간대의 운전 일지와 점검 기록을 함께 확인합니다.',['09시','12시','15시'],[2,8,3],'건'],
 cluster:['유형별 그룹화','유사한 조건으로 묶은 그룹','같은 유형에 속한 설비를 모아 공통 점검 항목을 정할 수 있습니다.',['유형 A','유형 B','유형 C'],[18,12,9],'건'],
 forecast:['추세 예측','월별 예상 출하량','다음 달 예상 출하량을 재고와 비교해 입고 일정을 검토합니다.',['다음 달','2개월 후','3개월 후'],[10800,11400,9800],'배럴'],
 classify:['상태 분류','예상 점검 우선순위','우선 점검 대상으로 분류된 설비의 정비 이력을 검토합니다.',['우선 점검','관찰 필요','정상'],[4,11,25],'대'],
 image:['이미지 분석','사진 분류','확인이 필요한 사진부터 담당자가 살펴봅니다.',['정상','확인 필요','판단 보류'],[18,5,2],'장'],
 text:['문서 분석','문서 주제별 분류','유형별 담당자에게 검토할 문서를 배분합니다.',['운영','안전','정비'],[15,7,11],'건'],
 audio:['음성 인식','회의 녹취','회의 중 결정된 업무와 담당자를 확인합니다.']
};
function interpretation(id){
 if(id==='bart')return '요약문에는 점검 일자, 담당 부서, 자료 공유 기한이 남아 있습니다. 일정과 책임자가 함께 표현되어 후속 업무를 지정할 수 있습니다.';
 if(id==='whisper')return '09시 10분 발화에 점검 시점과 대상 설비가 함께 등장합니다. 담당자가 원음과 대조할 부분은 날짜와 설비 번호입니다.';
 return {
  predict:'1호기의 예상 사용량은 82kWh로 2호기보다 18kWh 높습니다. 가동시간과 처리량이 각각 얼마나 다른지 비교하면 사용량 차이를 설명할 단서를 찾을 수 있습니다.',
  anomaly:'세 구간에서 표시된 13건 중 8건이 12시에 모였습니다. 해당 시간의 부하 변경이나 센서 점검 여부를 운전 일지와 대조할 이유입니다.',
  cluster:'39건 중 유형 A에 18건이 모였습니다. 각 유형의 대표 기록을 꺼내 운전 조건을 비교해야 그룹별 점검 기준을 정할 수 있습니다.',
  forecast:'2개월 후 출하량이 11,400배럴로 가장 높고 그 다음 달은 9,800배럴입니다. 두 달 사이의 1,600배럴 차이를 기준으로 재고 여유와 입고 일정을 검토할 수 있습니다.',
  image:'25장 중 확인 필요 5장과 판단 보류 2장이 있습니다. 이 7장의 원본을 먼저 검토하면 확인 범위를 좁힐 수 있습니다.',
  text:'33건 중 운영 문서가 15건으로 가장 많습니다. 정비 11건과 안전 7건을 담당 부서에 배분하기 전에 주제가 겹치는 문서를 확인합니다.'
 }[state.task];
}
function maintenanceReport(d){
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
 const groups=[['우선 점검',urgent],['관찰 필요',watch],['정기 점검',routine]];
 const visual=groups.map(([label,value])=>'<div class="example-row"><span>'+label+'</span><div><i style="width:'+(total?100*value/total:0)+'%"></i></div><strong>'+value.toLocaleString()+'건</strong></div>').join('');
 const basis=useSelected?'선택한 데이터의 기록을 집계했습니다.':'내장 가상 정비 이력 40건을 사용했습니다. 선택한 파일의 내용은 이 집계에 포함되지 않습니다.';
 return '<div class="guided-page">'+stepLine('results')+header('분석 결과',esc(d.name||d.file)+' · 상태 분류 · '+esc(model(state.model).name),button('모델 변경','go-workflow','secondary'))+
  '<div class="notice warn">시연용 분류 기준 · 모델 학습 및 추론 미실행</div>'+
  '<section class="panel demo-report"><h2>정비 이력별 점검 우선순위</h2><p>'+basis+'</p>'+visual+
  '<h3>왜 우선 점검으로 분류됐나요?</h3><p>분류한 '+total+'건 중 <strong>'+urgent+'건</strong>을 먼저 확인하도록 표시했습니다. 고장이 기록된 '+failed+'건과, 정상 기록 중 가동시간이 2,000시간 이상이면서 정비횟수가 2회 이하인 '+combined+'건입니다.</p>'+
  '<h3>나머지 기록은 어떻게 나뉘나요?</h3><p>정상 기록 중 두 조건을 하나만 충족한 '+watch+'건은 관찰 대상으로, 두 조건 모두에 해당하지 않는 '+routine+'건은 정기 점검 대상으로 집계했습니다.'+(omitted?' 값이 누락됐거나 형식이 맞지 않은 '+omitted+'건은 분류에서 제외했습니다.':'')+'</p>'+
  '<h3>다음에 확인할 사항</h3><p>고장 기록은 조치 완료 여부부터 확인하세요. 장시간 가동과 적은 정비횟수가 겹친 기록은 최근 정비일과 운전 부하를 함께 검토하세요. 2,000시간과 2회는 시연을 위한 설정값입니다.</p></section>'+
  '<div class="demo-return">'+button('다른 데이터로 시작','reset-data','secondary')+(isCsv(d)?button('내 CSV 기초 통계 계산','run-csv','secondary'):'')+'</div></div>';
}
function demoResults(d){
 const [name,title,use,labels,values,unit]=examples[state.task];
 if(state.task==='classify')return maintenanceReport(d);
 const m=model(state.model);
 let visual;
 if(m.id==='whisper'||m.id==='bart'){
  visual='<blockquote>'+(m.id==='whisper'?'09:10 &nbsp; “다음 주 월요일에 2호기 정기 점검을 진행하겠습니다.”':'정기 점검은 다음 주 월요일에 진행합니다. 설비팀은 금요일까지 점검표를 공유합니다.')+'</blockquote>';
 }else{
  visual=labels.map((label,i)=>'<div class="example-row"><span>'+label+'</span><div><i style="width:'+values[i]/Math.max(...values)*100+'%"></i></div><strong>'+values[i].toLocaleString()+unit+'</strong></div>').join('');
 }
 return '<div class="guided-page">'+stepLine('results')+header('분석 결과',esc(d.name||d.file)+' · '+name+' · '+esc(m.name),button('모델 변경','go-workflow','secondary'))+
  '<div class="notice warn">시연 데이터 · 아래 수치와 내용은 미리 구성한 시나리오입니다.</div>'+
  '<section class="panel demo-report"><h2>'+(m.id==='bart'?'문서 요약':title)+'</h2>'+visual+'<h3>결과 해석</h3><p>'+interpretation(m.id)+'</p><h3>업무에 어떻게 쓸 수 있나요?</h3><p>'+(m.id==='bart'?'긴 보고서의 결정 사항과 후속 일정을 먼저 확인합니다.':use)+'</p></section>'+
  '<div class="demo-return">'+button('다른 데이터로 시작','reset-data','secondary')+(isCsv(d)?button('내 CSV 기초 통계 계산','run-csv','secondary'):'')+'</div></div>';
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
  '<section class="panel preview-wait"><div role="status"><h1>AI 분석 중 <small>시연</small></h1>'+
  '<p>'+name+' 모델의 시연 결과를 준비하고 있습니다.</p>'+
  '<div class="preview-track" aria-hidden="true"><i></i></div></div>'+
  button('모델 선택으로 돌아가기','cancel-preview','secondary')+'</section></div>';
 content.focus();
 demoTimer=setTimeout(()=>{
  demoTimer=null;
  if(getPage()!=='workflow')return;
  state.result=true;
  go('results');
 },3300);
}
function results(){
 const d=state.dataset;
 if(d&&state.result&&matchingTasks(d,state.model).includes(state.task))return demoResults(d);
 if(isCsv(d)&&d.stats)return csvResults(d);
 return '<div class="guided-page">'+stepLine('results')+header('분석 결과',d?'분석 목적과 모델을 선택하면 분석 결과를 볼 수 있습니다.':'데이터를 선택하면 분석을 시작할 수 있습니다.')+button(d?'분석 모델 선택':'데이터 선택',d?'go-workflow':'go-home')+'</div>';
}
function toast(msg){const t=document.querySelector('#toast');t.textContent=msg;t.style.display='block';clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.style.display='none',3600);}
function getPage(){
 const p=location.hash.slice(1);
 if((p==='data'||p==='workflow'||p==='results')&&!state.dataset)return 'home';
 if(p==='stats'&&!state.dataset?.stats)return state.dataset?'data':'home';
 return Object.hasOwn(pages,p)?p:'home';
}
function render(focus=false){cancelPreview();const p=getPage();document.title=pages[p]+' | Easy Data Analysis';document.querySelector('#current-page').textContent=pages[p];document.querySelectorAll('.nav-link').forEach(a=>{const active=a.dataset.page===({data:'home',stats:'results'}[p]||p);a.classList.toggle('active',active);if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});content.innerHTML=({home:uploadView,data:analysis,stats:()=>csvResults(state.dataset),models:library,workflow,results})[p]();attachFile();if(focus){window.scrollTo(0,0);content.focus({preventScroll:true});} }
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
window.addEventListener('hashchange',()=>{
 closeNav();
 render(true);
});
function loadSample(id){const sample=sampleDefs.find(x=>x.id===id);if(!sample)return;setDataset({...sample,ext:'csv',sample:true});toast(sample.name+' 샘플을 열었습니다.');}
function parseCsv(text){
 const rows=[];
 let row=[],cell='',quoted=false,closed=false;
 function finishCell(){
  if(row.length>=100)throw Error('CSV는 최대 100열까지 분석할 수 있습니다.');
  row.push(cell.trim());
  cell='';
  closed=false;
 }
 function finishRow(){
  finishCell();
  if(row.some(Boolean)){
   if(rows.length&&row.length!==rows[0].length)throw Error((rows.length+1)+'번째 레코드의 열 수가 머리글과 다릅니다.');
   if(rows.length>50000||rows.length*row.length>1000000)throw Error('CSV는 최대 5만 행, 데이터 100만 칸까지 지원합니다.');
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
 return stepLine('stats')+header('CSV 기초 통계 · 실제 계산',esc(d.file)+' · 전체 데이터 기준',button('데이터 변경','reset-data','secondary'))+
  '<section class="panel csv-report"><div class="profile-grid">'+overview.map(([k,v])=>'<div class="profile-stat"><p>'+k+'</p><strong>'+csvFormat(v)+'</strong></div>').join('')+'</div>'+
  '<div class="table-wrap"><table><thead><tr>'+['열 이름','유형','값 있음','빈칸','평균','중앙값','최솟값','최댓값'].map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table></div></section>'+
  '<p class="description">빈칸은 통계에서 제외합니다. 문자와 숫자가 섞인 열은 혼합으로 표시합니다.</p>'+
  (nums.length>=2?'<section class="panel purpose-panel"><h2>두 숫자 열의 관계</h2><p>두 값이 함께 커지거나 작아지는 경향을 피어슨 상관계수로 확인합니다.</p>'+
   '<div class="purpose-options"><label>첫 번째 열 <select id="csv-x">'+options.join('')+'</select></label><label>두 번째 열 <select id="csv-y">'+options.slice(1).concat(options[0]).join('')+'</select></label>'+button('관계 분석','csv-pair','secondary')+'</div><div id="pair-result" role="status"></div></section>':'')+
  '<div class="section">'+button('데이터로 돌아가기','go-data','secondary')+'</div>';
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
function isCsv(d){return d?.ext==='csv'&&!d.sample;}
async function readCsv(f){
 if(typeof f.arrayBuffer!=='function')return f.text();
 const bytes=await f.arrayBuffer();
 try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes);}
 catch{return new TextDecoder('euc-kr',{fatal:true}).decode(bytes);}
}
let readSequence=0;
async function acceptFile(f){
 const seq=++readSequence;
 if(!f)return;if(f.size>20*1024*1024){toast('20MB 이하의 파일을 선택해 주세요.');return;}const ext=f.name.split('.').pop().toLowerCase();if(!['csv','xlsx','xls','pdf','txt','png','jpg','jpeg','wav','mp3'].includes(ext)){toast('지원하는 파일 형식을 선택해 주세요.');return;}const d={file:f.name,name:f.name,ext,sample:false,size:(f.size/1024).toFixed(1)+' KB',cols:[],rows:[],tasks:[]};if(ext==='csv'){
  let text;
  try {text=await readCsv(f);}
  catch {if(seq===readSequence)toast('CSV를 읽을 수 없습니다. UTF-8 CSV로 저장해 주세요.');return;}
  if(seq!==readSequence)return;
  try {
   const rows=parseCsv(text.replace(/^\uFEFF/,''));
   d.cols=rows.shift().map((name,i)=>name||'열 '+(i+1));
   d.rows=rows;
  }catch(e){toast(e.message);return;}
 }
 else if(['xlsx','xls'].includes(ext))d.tasks=['predict','anomaly','cluster'];else if(['pdf','txt'].includes(ext))d.tasks=['text'];else if(['png','jpg','jpeg'].includes(ext))d.tasks=['image'];else d.tasks=['audio'];
 setDataset(d);toast('파일을 브라우저에서 선택했습니다.');}
function attachFile(){const zone=document.querySelector('#dropzone');const input=document.querySelector('#local-file');if(!zone||!input)return;input.addEventListener('change',()=>acceptFile(input.files[0]));zone.addEventListener('dragover',e=>{e.preventDefault();zone.classList.add('dragover');});zone.addEventListener('dragleave',()=>zone.classList.remove('dragover'));zone.addEventListener('drop',e=>{e.preventDefault();zone.classList.remove('dragover');acceptFile(e.dataTransfer.files[0]);});}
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
   Object.assign(state,{dataset:null,node:0,showSteps:false,task:null,model:null,preferredTask:null,result:false,suggestedOnly:false});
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
  case 'clear-filter':state.filter='전체';state.query='';state.suggestedOnly=false;render();break;
  case 'pick-node':state.showSteps=true;state.node=Number(id);render();document.querySelector('[data-action="pick-node"][data-id="'+id+'"]')?.focus({preventScroll:true});break;
  case 'run-csv':
   if(isCsv(state.dataset)){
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
const dialog=document.querySelector('#help-dialog');['side-help','top-help'].forEach(id=>document.getElementById(id).addEventListener('click',()=>dialog.showModal()));['help-close','help-done'].forEach(id=>document.getElementById(id).addEventListener('click',()=>dialog.close()));
document.querySelector('#mobile-menu').addEventListener('click',()=>{const open=document.querySelector('#sidebar').classList.toggle('open');
 document.querySelector('#mobile-menu').setAttribute('aria-expanded',String(open));
 document.querySelector('#mobile-menu').setAttribute('aria-label',open?'메뉴 닫기':'메뉴 열기');
 if(open)document.querySelector('.brand').focus();});
document.querySelectorAll('.nav-link,.brand').forEach(a=>a.addEventListener('click',e=>{
 if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
 e.preventDefault();
 const dest=a.getAttribute('href').slice(1);
 if(!state.dataset&&['workflow','results'].includes(dest)){
  go('home');
  toast('파일 또는 샘플 데이터를 먼저 선택해 주세요.');
  return;
 }
 if(dest==='home')readSequence++;
 go(dest);
}));
document.addEventListener('click',e=>{if(!e.target.closest('#sidebar')&&!e.target.closest('#mobile-menu')&&document.querySelector('#sidebar').classList.contains('open'))closeNav();});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.querySelector('#sidebar').classList.contains('open')){
 closeNav();
 document.querySelector('#mobile-menu').focus();
}});
render();
