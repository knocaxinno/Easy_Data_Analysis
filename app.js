'use strict';
const content = document.querySelector('#content');
const pages = {home:'데이터 업로드',analysis:'데이터 확인',models:'AI 모델 둘러보기',workflow:'워크플로우',results:'분석 결과'};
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
function uploadPanel(){return '<section class="panel upload-panel"><div class="panel-head"><div><h2>파일 업로드</h2><p>CSV는 전체 데이터를 분석합니다. 첫 행에 열 이름을 넣어 주세요.</p></div></div><div id="dropzone" class="dropzone"><span class="file-symbol" aria-hidden="true">↑</span><strong>파일을 끌어다 놓으세요</strong><p class="format">CSV, Excel, PDF, TXT, 이미지, 음성 · 최대 20MB</p>'+button('내 PC에서 파일 선택','choose-file')+fileInput()+'</div><div class="privacy-note"><span class="shield" aria-hidden="true">✓</span><span>CSV 최대 5만 행 · 100열 · 100만 칸 · 브라우저에서만 처리</span></div></section>';}
const categories=['예측','분류','이상탐지','군집화','시계열','이미지','텍스트','음성','전체'];
function matchingTasks(d,id){
  if(!d||!id)return [];
  return (d.tasks||[]).filter(t=>taskDefs[t]?.models.includes(id));
}
function stepLine(page){
 const steps=[['home','데이터 업로드'],['analysis','데이터 확인'],['workflow','워크플로우'],['results','결과 확인']];
 return '<nav class="step-line" aria-label="분석 진행 순서">'+steps.map(([id,label],i)=>'<span class="step-part '+(page===id?'current':'')+'" '+(page===id?'aria-current="step"':'')+'><span class="step-index">'+(i+1)+'</span>'+label+'</span>'+(i<steps.length-1?'<span class="step-divider" aria-hidden="true">›</span>':'')).join('')+'</nav>';
}
function uploadView(){
 const active=state.dataset||state.model;
 const label=state.dataset?.file||model(state.model)?.name;
 const resume=active?'<div class="current-selection"><span><small>진행 중인 분석</small><strong>'+esc(label)+'</strong></span>'+button('계속하기 '+arrow,'go-analysis','secondary')+'</div>':'';
 return '<div class="guided-page">'+header('분석할 데이터를 올려주세요',active?'새 파일이나 샘플을 선택하면 기존 분석을 새로 시작합니다.':'파일을 선택하거나 샘플 데이터로 분석을 체험하세요.')+resume+
  '<div class="home-grid simple-data-grid">'+uploadPanel()+samplesPanel(false)+'</div>'+
  '<p class="security-reminder">공개 시연 환경입니다. 실제 사내자료와 개인정보는 사용하지 마세요.</p>'+
  '<section class="simple-steps"><h2>분석 순서</h2>'+stepLine('home')+'</section></div>';
}
function samplesPanel(filterByModel=true){
 const compatible=filterByModel&&state.model?sampleDefs.filter(d=>matchingTasks(d,state.model).length):sampleDefs;
 return '<section class="panel simple-samples"><div class="panel-head"><div><h2>샘플 데이터 사용</h2><p>파일을 준비하지 않아도 체험할 수 있습니다.</p></div></div>'+
  (compatible.length?'<div class="samples-list">'+compatible.map(d=>'<button class="sample-row" data-action="sample" data-id="'+d.id+'"><span class="sample-icon" aria-hidden="true">CSV</span><span class="sample-name"><span class="sample-title">'+d.name+'</span><span class="sample-meta">'+d.detail+'</span></span><span class="sample-action">선택&nbsp; →</span></button>').join('')+'</div>':'<p class="sample-empty">이 모델에 맞는 샘플은 아직 준비되지 않았습니다. 파일 선택을 이용하거나 다른 모델을 선택해 주세요.</p>')+'</section>';
}
function selectionBar(){
 const m=model(state.model);
 return m?'<div class="current-selection"><span><small>선택한 AI 모델</small><strong>'+esc(m.name)+'</strong></span>'+button('모델 변경','go-models','secondary')+'</div>':'';
}
function profileRows(d){const values=d.rows||[],columns=d.cols||[];const missing=values.reduce((sum,row)=>sum+columns.filter((_,i)=>String(row[i]??'').trim()==='').length,0);return [['파일 형식',d.ext.toUpperCase()],[d.truncated?'확인한 행':'데이터 행',values.length?values.length.toLocaleString():'확인 전'],['컬럼 수',columns.length?columns.length:'확인 전'],['결측값',columns.length?missing.toLocaleString():'확인 전']];}
function dataPreview(d){
 if(!d.cols?.length)return '<p class="plain-note">이 형식은 파일 선택까지만 지원합니다. 파일 내용 분석은 후속 구현 대상입니다.</p>';
 return '<details class="preview-details panel"><summary>데이터 미리보기 <span class="small-muted">('+d.rows.length.toLocaleString()+'행 · '+d.cols.length+'열'+(d.truncated?' · 일부 확인':'')+')</span></summary><div class="profile-grid">'+profileRows(d).map(v=>'<div class="profile-stat"><p>'+v[0]+'</p><strong>'+v[1]+'</strong></div>').join('')+'</div><div class="table-wrap"><table><thead><tr>'+d.cols.map(c=>'<th scope="col">'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+d.rows.slice(0,5).map(r=>'<tr>'+d.cols.map((_,i)=>'<td>'+esc(r[i]??'')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div></details>';
}
function purposePanel(d){
 if(!d.tasks.length)return '<div class="notice">분석 목적을 추천할 수 없습니다. 숫자가 포함된 CSV 파일이나 샘플 데이터를 선택해 주세요.</div>';
 const choices=d.tasks.map(id=>button(taskDefs[id].name+' '+arrow,'choose-purpose','secondary','data-id="'+id+'"')).join('');
 return '<section class="panel purpose-panel"><h2>무엇을 알아보고 싶으세요?</h2><p>목적을 선택하면 기본 모델로 워크플로우를 구성합니다.</p>'+
  '<div class="purpose-options">'+choices+'</div>'+button('AI 모델 직접 선택','suggest-models','text')+'</section>';
}
function analysis(){
 const d=state.dataset,m=model(state.model);
 if(!d&&!m)return uploadView();
 if(!d)return '<div class="guided-page">'+header('데이터 업로드','선택한 모델과 함께 사용할 파일이나 샘플을 선택하세요.')+selectionBar()+'<div class="home-grid simple-data-grid">'+uploadPanel()+samplesPanel()+'</div></div>';
 const tasks=matchingTasks(d,state.model),valid=tasks.includes(state.task);
 return '<div class="guided-page">'+stepLine('analysis')+header('선택한 데이터 확인','파일 정보를 확인하고 다음 단계로 진행하세요.')+selectionBar()+
  '<section class="panel file-selected"><div class="analysis-head"><div class="file-summary"><span class="sample-icon" aria-hidden="true">'+esc(d.ext.toUpperCase().slice(0,4))+'</span><div><span class="filename">'+esc(d.file)+'</span><small>'+(d.sample?'가상 샘플 데이터':'PC에서 선택한 파일 · '+esc(d.size))+'</small></div></div>'+button('파일 변경','reset-data','secondary')+'</div></section>'+
  dataPreview(d)+
  (isCsv(d)?'<section class="panel next-panel"><div><h2>CSV 데이터 분석</h2><p>전체 행을 사용해 열별 통계와 결측값을 계산합니다.</p></div>'+button('분석 실행 '+arrow,'run-csv')+'</section>':
   !m?purposePanel(d):
   !valid?'<section class="panel next-panel"><div><h2>모델과 데이터 확인</h2><p>현재 모델과 데이터 조합을 확인하기 어렵습니다. 다른 모델 또는 데이터를 선택해 주세요.</p></div>'+button('모델 다시 선택 '+arrow,'suggest-models')+'</section>':
   '<section class="panel next-panel"><div><h2>분석을 준비했습니다</h2>'+ (tasks.length>1?'<label for="analysis-task">분석 목적</label><select id="analysis-task" aria-label="분석 목적">'+tasks.map(t=>'<option value="'+t+'" '+(state.task===t?'selected':'')+'>'+taskDefs[t].name+'</option>').join('')+'</select>':'<p>'+esc(taskDefs[state.task]?.name||m.task)+'</p>')+'</div>'+button('워크플로우 확인 '+arrow,'go-workflow')+'</section>')+
  '<p class="security-reminder">CSV는 브라우저에서 직접 계산합니다. 샘플의 AI 실행 결과는 모의 예시입니다.</p></div>';
}
function filteredModels(){
 const q=state.query.trim().toLowerCase();
 return modelList.filter(m=>(state.filter==='전체'||m.task.includes(state.filter))&&(!state.suggestedOnly||matchingTasks(state.dataset,m.id).length)&&[m.name,m.type,m.task,m.input,m.desc].join(' ').toLowerCase().includes(q));
}
function library(){
 if(isCsv(state.dataset))return header('AI 모델 둘러보기','현재 CSV의 통계와 상관관계는 모델 없이 계산할 수 있습니다.')+
  '<div class="panel purpose-panel"><h2>'+esc(state.dataset.file)+'</h2><p>AI 모델 시연을 이용하려면 샘플 데이터로 시작하세요.</p><div class="purpose-options">'+button('CSV 데이터 확인','go-analysis')+button('샘플 선택으로 이동','go-home','secondary')+'</div></div>';
 const m=model(state.model);
 return '<div class="guided-page">'+header('AI 모델 둘러보기','직접 사용할 모델을 선택하거나 데이터에 맞는 후보를 확인하세요.')+
  (state.dataset?'<div class="data-context"><span>선택한 데이터: <strong>'+esc(state.dataset.name||state.dataset.file)+'</strong></span><button class="text-button" data-action="go-analysis">데이터 확인</button></div>':'')+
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
 (list.length?'<div class="model-choice-list">'+list.map(m=>'<article class="model-choice"><div class="choice-main"><div class="choice-text"><div class="choice-name"><h3>'+esc(m.name)+'</h3><span class="choice-type">'+esc(m.type)+'</span></div><p>'+esc(m.desc)+'</p></div>'+button(state.model===m.id?'다시 선택':'선택 '+arrow,'select-model','primary','data-id="'+m.id+'" aria-label="'+esc(m.name)+' 모델 선택"')+'</div><details class="model-extra"><summary>모델 정보 보기</summary><div><p>'+esc(m.why)+'</p><dl><div><dt>입력 데이터</dt><dd>'+esc(m.input)+'</dd></div><div><dt>활용 방식</dt><dd>'+esc(m.mode)+'</dd></div><div><dt>실행 상태</dt><dd>'+esc(m.support)+'</dd></div></dl>'+(m.hub?'<a href="https://huggingface.co/models?pipeline_tag='+encodeURIComponent(m.hub)+'" target="_blank" rel="noopener noreferrer">Hugging Face 관련 모델 보기 ↗</a>':'')+'</div></details></article>').join('')+'</div>':'<div class="empty-state"><p>조건에 맞는 모델이 없습니다.</p><button class="text-button" data-action="clear-filter">전체 모델 보기</button></div>');
}
function refreshModels(){document.querySelector('#model-categories').innerHTML=categoryTabs();document.querySelector('#model-list').innerHTML=modelListView();}
function selectModel(id){const m=model(id);if(!m)return;state.model=id;state.modelDetail=id;state.result=false;state.node=0;const tasks=matchingTasks(state.dataset,id);const preference=state.filter==='분류'?'classify':state.filter==='예측'?'predict':null;state.preferredTask=preference;state.task=tasks.includes(preference)?preference:tasks.includes(state.task)?state.task:tasks[0]||null;go('analysis');toast(m.name+' 모델을 선택했습니다.');}
function setDataset(d){
 readSequence++;
 if(isCsv(d)){state.model=null;state.task=null;state.preferredTask=null;}
 if(getPage()==='home'){state.model=null;state.preferredTask=null;state.task=null;}
 state.dataset=d;const tasks=matchingTasks(d,state.model);state.task=tasks.includes(state.preferredTask)?state.preferredTask:tasks.includes(state.task)?state.task:tasks[0]||null;state.result=false;state.node=0;go('analysis');}
const workflowItems=()=>[
  {title:'데이터 입력',sub:state.dataset?.file||'데이터 미선택',desc:'선택한 파일을 분석 파이프라인에 연결합니다.'},
  {title:'데이터 전처리',sub:state.settings.missing,desc:'누락된 값과 데이터 유형을 확인하는 단계입니다.'},
  {title:'AI 모델 설정',sub:model(state.model)?.name||'모델 미선택',desc:'선택한 AI 모델과 분석 목적을 설정합니다.'},
  {title:'검증 및 평가',sub:state.settings.validation,desc:'학습 데이터와 검증 데이터를 구분하고 모델 성능을 확인하는 절차입니다.'},
  {title:'결과 출력',sub:'분석 결과 확인',desc:'분석 결과와 업무 활용 아이디어를 검토합니다.'}
];
function inspector(){const w=workflowItems()[state.node];const opt=(name,label,choices)=>'<label for="setting-'+name+'">'+label+'</label><select data-setting="'+name+'" id="setting-'+name+'">'+choices.map(v=>'<option '+(state.settings[name]===v?'selected':'')+'>'+v+'</option>').join('')+'</select>';return '<aside class="panel inspector"><h2>'+esc(w.title)+'</h2><p>'+esc(w.desc)+'</p>'+(state.node===0?'<div class="notice">'+esc(state.dataset?.file||'데이터를 선택하지 않았습니다.')+'</div>'+button('데이터 선택','go-analysis','secondary'):state.node===1?opt('missing','결측치 처리',['결측치 확인','평균값 대체 (설정 예시)','결측 행 제외 (설정 예시)']):state.node===2?'<label>선택된 모델</label><div class="notice">'+esc(model(state.model)?.name||'미선택')+'</div>'+button('모델 변경','go-models','secondary'):state.node===3?opt('validation','검증 방법',['학습·검증 구분','시계열 검증 (설정 예시)','교차검증 (설정 예시)']):'<div class="notice">결과는 시연용 예시로 제공됩니다.</div>')+'<hr style="border:0;border-top:1px solid var(--line);margin:20px 0 0"><p style="font-size:12px">실제 학습이 아닌 시연입니다.</p>'+button('시연 실행 '+arrow,'demo-run','primary',(state.dataset?.sample&&state.model&&state.task)?'':'disabled')+'</aside>';}
function workflow(){
 if(isCsv(state.dataset))return csvWorkflow(state.dataset);
 return stepLine('workflow')+header('분석 워크플로우','각 단계를 선택하여 설정을 확인하세요.')+(!state.dataset||!state.model?'<div class="notice warn" style="margin-bottom:15px">데이터 및 모델을 선택해야 시연 절차를 완성할 수 있습니다.</div>':!state.task?'<div class="notice warn" style="margin-bottom:15px">선택한 데이터와 모델의 분석 목적을 다시 확인해 주세요. 시연 실행은 호환되는 샘플과 모델에 한해 지원합니다.</div>':'')+'<div class="workflow-layout"><section class="panel"><div class="panel-head"><div><h2>분석 흐름</h2><p>노드를 선택하면 오른쪽에 설정 항목이 표시됩니다.</p></div></div><div class="canvas">'+workflowItems().map((w,i)=>'<button class="flow-node '+(state.node===i?'active':'')+'" data-action="pick-node" data-id="'+i+'" aria-pressed="'+(state.node===i)+'"><span class="node-number">'+(i+1)+'</span><span><strong>'+esc(w.title)+'</strong><small>'+esc(w.sub)+'</small></span></button>'+(i<4?'<div class="flow-connector" aria-hidden="true"></div>':'')).join('')+'</div></section><div>'+inspector()+'</div></div><div class="notice section">시연 실행은 호환되는 가상 샘플에서만 가능합니다.</div>';}
function results(){
 const data=state.dataset;
 if(isCsv(data)){
  if(data.stats)return csvResults(data);
  return stepLine('results')+header('분석 결과','선택한 CSV의 전체 데이터를 분석하세요.')+button('분석 실행 '+arrow,'run-csv');
 }
 if(!state.result)return stepLine('results')+header('분석 결과','워크플로우를 실행하면 시연 결과 화면을 확인할 수 있습니다.')+'<div class="panel empty-state"><h2>아직 표시할 결과가 없습니다.</h2><p>샘플 데이터와 모델을 선택한 후 워크플로우에서 시연 실행을 눌러주세요.</p>'+button('워크플로우로 이동 '+arrow,'go-workflow')+'</div>';
 const d=state.dataset;const m=model(state.model);
 const prediction=['predict','forecast'].includes(state.task);
 const resultVisual=prediction?'<div class="bar-chart" role="img" aria-label="가상 관측값과 예측값을 비교하는 예시 막대그래프">'+[55,72,67,88,82,95].map((v,i)=>'<div class="bar-pair"><div class="chart-bar" style="height:'+v+'%"></div><div class="chart-bar pred" style="height:'+Math.min(100,v+[4,-8,5,-5,6,-7][i])+'%"></div><span>'+ (i+1)+'구간</span></div>').join('')+'</div><div class="chart-legend"><span><i></i> 관측값 예시</span><span><i class="pred"></i> 예측값 예시</span></div>':'<div class="table-wrap"><table><thead><tr><th>데이터 구간</th><th>결과 예시 (모의)</th></tr></thead><tbody>'+['A','B','C','D','E'].map((v,i)=>'<tr><td>표본 '+v+'</td><td>'+esc(state.task==='anomaly'?(i===2?'검토 필요':'정상 패턴'):state.task==='classify'?(i===2?'고장 유형':'정상 유형'):'그룹 '+(i%3+1))+'</td></tr>').join('')+'</tbody></table></div>';
 return stepLine('results')+header('분석 결과','가상 데이터에 대한 결과 화면의 예시입니다.',button('워크플로우 돌아가기','go-workflow','secondary'))+'<div class="notice warn" style="margin-bottom:18px">모의 결과 · 실제 모델을 학습하거나 정확도를 측정한 결과가 아닙니다.</div><div class="results-grid"><section class="panel"><div class="panel-head"><div><h2>'+esc(taskDefs[state.task]?.name||'분석')+' 결과 화면 예시</h2><p>가상 결과 · 화면 표현 방식 검토용</p></div></div>'+resultVisual+'</section><section class="panel result-info"><h2>분석 개요</h2><dl class="summary-dl"><div><dt>데이터</dt><dd>'+esc(d?.name||d?.file)+'</dd></div><div><dt>분석 모델</dt><dd>'+esc(m?.name)+'</dd></div><div><dt>분석 목적</dt><dd>'+esc(taskDefs[state.task]?.name||m?.task)+'</dd></div><div><dt>성능 평가</dt><dd>미실행 (시연 화면)</dd></div></dl></section></div>';}
function toast(msg){const t=document.querySelector('#toast');t.textContent=msg;t.style.display='block';clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.style.display='none',3600);}
function getPage(){const p=location.hash.slice(1);return pages[p]?p:'home';}
function render(focus=false){const p=getPage();document.querySelector('#current-page').textContent=pages[p];document.querySelectorAll('.nav-link').forEach(a=>{const active=a.dataset.page===p;a.classList.toggle('active',active);if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});content.innerHTML=({home:uploadView,analysis,models:library,workflow,results})[p]();attachFile();if(focus){window.scrollTo(0,0);content.focus({preventScroll:true});} }
function go(p){if(getPage()===p)render(true);else location.hash=p;closeNav();}
function closeNav(){document.querySelector('#sidebar').classList.remove('open');document.querySelector('#mobile-menu').setAttribute('aria-expanded','false');}
window.addEventListener('hashchange',()=>render(true));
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
function csvWorkflow(d){
 return stepLine('workflow')+header('CSV 분석',esc(d.file)+' · '+d.rows.length.toLocaleString()+'행 · '+d.cols.length+'열')+
  '<section class="panel purpose-panel"><h2>데이터 요약</h2><p>모든 열의 빈칸을 세고 숫자 열의 평균, 중앙값, 최솟값, 최댓값을 구합니다. 빈칸은 계산에서 제외합니다.</p>'+
  button('분석 실행 '+arrow,'run-csv')+'</section>'+
  '<p class="security-reminder">이 브라우저에서만 계산합니다. 파일을 변경하거나 새로고침하면 결과가 사라집니다.</p>';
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
 return stepLine('results')+header('CSV 분석 결과',esc(d.file)+' · 전체 데이터 기준',button('데이터 변경','reset-data','secondary'))+
  '<section class="panel csv-report"><div class="profile-grid">'+overview.map(([k,v])=>'<div class="profile-stat"><p>'+k+'</p><strong>'+csvFormat(v)+'</strong></div>').join('')+'</div>'+
  '<div class="table-wrap"><table><thead><tr>'+['열 이름','유형','값 있음','빈칸','평균','중앙값','최솟값','최댓값'].map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table></div></section>'+
  '<p class="description">빈칸은 통계에서 제외합니다. 문자와 숫자가 섞인 열은 혼합으로 표시합니다.</p>'+
  (nums.length>=2?'<section class="panel purpose-panel"><h2>두 숫자 열의 관계</h2><p>두 값이 함께 커지거나 작아지는 경향을 피어슨 상관계수로 확인합니다.</p>'+
   '<div class="purpose-options"><label>첫 번째 열 <select id="csv-x">'+options.join('')+'</select></label><label>두 번째 열 <select id="csv-y">'+options.slice(1).concat(options[0]).join('')+'</select></label>'+button('관계 분석','csv-pair','secondary')+'</div><div id="pair-result" role="status"></div></section>':'')+
  '<div class="section">'+button('데이터 다시 확인','go-analysis','secondary')+'</div>';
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
  case 'choose-purpose':{
   if(!state.dataset?.tasks.includes(id))break;
   state.task=id;
   state.preferredTask=id;
   state.model=taskDefs[id].models[0];
   state.modelDetail=state.model;
   state.node=0;
   state.result=false;
   go('workflow');
   toast(taskDefs[id].name+' · 기본 모델 '+model(state.model).name);
   break;
  }
  case 'reset-data':
  case 'start-data':readSequence++;state.dataset=null;state.task=null;state.model=null;state.preferredTask=null;state.result=false;state.suggestedOnly=false;go('home');break;
  case 'go-models':state.filter=state.model?(model(state.model).task.split('·')[0]):'예측';if(!categories.includes(state.filter))state.filter='전체';state.query='';state.suggestedOnly=false;go('models');break;
  case 'suggest-models':state.filter='전체';state.query='';state.suggestedOnly=Boolean(state.dataset);go('models');break;
  case 'toggle-suggestions':state.suggestedOnly=!state.suggestedOnly;state.filter='전체';state.query='';render();break;
  case 'set-category':state.filter=id;state.query='';document.querySelector('#model-search').value='';refreshModels();document.querySelector('[data-action="set-category"][data-id="'+id+'"]')?.focus({preventScroll:true});break;
  case 'select-model':selectModel(id);break;
  case 'go-home':go('home');break;
  case 'go-analysis':go('analysis');break;
  case 'go-workflow':go('workflow');break;
  case 'go-results':go('results');break;
  case 'clear-filter':state.filter='전체';state.query='';state.suggestedOnly=false;render();break;
  case 'pick-node':state.node=Number(id);render();document.querySelector('[data-action="pick-node"][data-id="'+id+'"]')?.focus({preventScroll:true});break;
  case 'run-csv':
   if(isCsv(state.dataset)){
    state.dataset.stats=csvStats(state.dataset);
    go('results');
   }
   break;
  case 'csv-pair':
   document.querySelector('#pair-result').textContent=csvPair(state.dataset,Number(document.querySelector('#csv-x').value),Number(document.querySelector('#csv-y').value));
   break;
  case 'demo-run':if(state.dataset?.sample&&state.model&&state.task){state.result=true;go('results');}break;
 }
});
document.addEventListener('input',e=>{if(e.target.id==='model-search'){state.query=e.target.value;state.filter='전체';refreshModels();}});
document.addEventListener('change',e=>{if(e.target.id==='analysis-task'){state.task=e.target.value;state.result=false;}if(e.target.dataset.setting){state.settings[e.target.dataset.setting]=e.target.value;render();}});
const dialog=document.querySelector('#help-dialog');['side-help','top-help'].forEach(id=>document.getElementById(id).addEventListener('click',()=>dialog.showModal()));['help-close','help-done'].forEach(id=>document.getElementById(id).addEventListener('click',()=>dialog.close()));
document.querySelector('#mobile-menu').addEventListener('click',()=>{const open=document.querySelector('#sidebar').classList.toggle('open');document.querySelector('#mobile-menu').setAttribute('aria-expanded',String(open));});
document.querySelectorAll('.nav-link,.brand').forEach(a=>a.addEventListener('click',closeNav));document.addEventListener('click',e=>{if(!e.target.closest('#sidebar')&&!e.target.closest('#mobile-menu')&&document.querySelector('#sidebar').classList.contains('open'))closeNav();});document.addEventListener('keydown',e=>{if(e.key==='Escape')closeNav();});
render();
