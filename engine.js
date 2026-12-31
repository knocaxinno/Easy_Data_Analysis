'use strict';
(function(global){

function csvNumber(v){
  if(v==null||v==='')return null;
  const s=String(v).trim();
  if(!s)return null;
  const c=/^[+-]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)?s.replaceAll(',',''):s;
  if(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(c))return null;
  const n=Number(c);
  return Number.isFinite(n)?n:null;
}

/* --- Minimal ZIP Reader (uses built-in browser DecompressionStream('deflate-raw')) --- */
async function inflateRaw(bytes){
  if(typeof DecompressionStream==='undefined')throw new Error('브라우저가 ZIP 압축 해제를 지원하지 않습니다.');
  const ds=new DecompressionStream('deflate-raw');
  const writer=ds.writable.getWriter();
  writer.write(bytes);
  writer.close();
  const out=[];
  const reader=ds.readable.getReader();
  while(true){
    const {value,done}=await reader.read();
    if(done)break;
    out.push(value);
  }
  const total=out.reduce((a,b)=>a+b.byteLength,0);
  const res=new Uint8Array(total);
  let off=0;
  for(const chunk of out){res.set(chunk,off);off+=chunk.byteLength;}
  return res;
}

function parseZipDirectory(buf){
  const u8=new Uint8Array(buf);
  const dv=new DataView(buf);
  const minPos=Math.max(0,u8.length-65557);
  let eocd=-1;
  for(let i=u8.length-22;i>=minPos;i--){
    if(dv.getUint32(i,true)===0x06054b50){eocd=i;break;}
  }
  if(eocd<0)throw new Error('올바른 ZIP 기반 문서 형식이 아닙니다.');
  const cdCount=dv.getUint16(eocd+10,true);
  const cdOffset=dv.getUint32(eocd+16,true);
  const dec=new TextDecoder('utf-8');
  const entries=new Map();
  let p=cdOffset;
  for(let i=0;i<cdCount&&p+46<=u8.length;i++){
    if(dv.getUint32(p,true)!==0x02014b50)break;
    const method=dv.getUint16(p+10,true);
    const compSize=dv.getUint32(p+20,true);
    const uncompSize=dv.getUint32(p+24,true);
    const nameLen=dv.getUint16(p+28,true);
    const extraLen=dv.getUint16(p+30,true);
    const commentLen=dv.getUint16(p+32,true);
    const localOff=dv.getUint32(p+42,true);
    const name=dec.decode(u8.subarray(p+46,p+46+nameLen));
    entries.set(name,{name,method,compSize,uncompSize,localOff});
    p+=46+nameLen+extraLen+commentLen;
  }
  async function readText(name){
    const e=entries.get(name);
    if(!e)return null;
    if(dv.getUint32(e.localOff,true)!==0x04034b50)return null;
    const fnLen=dv.getUint16(e.localOff+26,true);
    const exLen=dv.getUint16(e.localOff+28,true);
    const start=e.localOff+30+fnLen+exLen;
    const slice=u8.subarray(start,start+e.compSize);
    let raw;
    if(e.method===0)raw=slice;
    else if(e.method===8)raw=await inflateRaw(slice);
    else throw new Error('지원하지 않는 압축 방식입니다.');
    return new TextDecoder('utf-8').decode(raw);
  }
  return {entries,readText};
}

function xmlDecode(s){
  return String(s||'')
    .replaceAll('&lt;','<').replaceAll('&gt;','>')
    .replaceAll('&quot;','"').replaceAll('&apos;',"'")
    .replace(/&#(\d+);/g,(_,n)=>String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi,(_,n)=>String.fromCharCode(parseInt(n,16)))
    .replaceAll('&amp;','&');
}

function colRefToIdx(ref){
  const m=/^([A-Z]+)/i.exec(ref||'');
  if(!m)return -1;
  let idx=0;
  for(const ch of m[1].toUpperCase())idx=idx*26+(ch.charCodeAt(0)-64);
  return idx-1;
}

/* --- XLSX Parser (pure JS, zero external deps) --- */
async function parseXlsx(buf){
  const zip=parseZipDirectory(buf);
  const shared=[];
  const ssXml=await zip.readText('xl/sharedStrings.xml');
  if(ssXml){
    const siRe=/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g;
    let m;
    while((m=siRe.exec(ssXml))){
      if(m[1]==null){shared.push('');continue;}
      const parts=[];
      const tRe=/<t\b[^>]*?(?:\/>|>([\s\S]*?)<\/t>)/g;
      let tm;
      while((tm=tRe.exec(m[1])))if(tm[1]!=null)parts.push(xmlDecode(tm[1]));
      shared.push(parts.join(''));
    }
  }
  let sheetPath='xl/worksheets/sheet1.xml';
  if(!zip.entries.has(sheetPath)){
    sheetPath=[...zip.entries.keys()].filter(k=>/^xl\/worksheets\/sheet\d+\.xml$/i.test(k)).sort()[0];
  }
  if(!sheetPath)throw new Error('Excel 워크시트를 찾을 수 없습니다.');
  const xml=await zip.readText(sheetPath);
  const rawRows=[];
  const rowRe=/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g;
  let rm;
  while((rm=rowRe.exec(xml))&&rawRows.length<20001){
    if(rm[1]==null)continue;
    const row=[];
    const cellRe=/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
    let cm;
    let fallbackIdx=0;
    while((cm=cellRe.exec(rm[1]))){
      const attrs=cm[1],body=cm[2];
      const rMatch=/\br="([A-Z]+\d+)"/i.exec(attrs);
      const tMatch=/\bt="([^"]+)"/.exec(attrs);
      const cIdx=rMatch?colRefToIdx(rMatch[1]):fallbackIdx;
      fallbackIdx=cIdx+1;
      if(body==null||cIdx<0||cIdx>=100)continue;
      const type=tMatch?tMatch[1]:'';
      let val='';
      if(type==='s'){
        const vm=/<v>([\s\S]*?)<\/v>/.exec(body);
        val=vm?(shared[Number(vm[1])]??''):'';
      }else if(type==='inlineStr'){
        const parts=[];
        const tRe=/<t\b[^>]*?(?:\/>|>([\s\S]*?)<\/t>)/g;
        let tm;while((tm=tRe.exec(body)))if(tm[1]!=null)parts.push(xmlDecode(tm[1]));
        val=parts.join('');
      }else{
        const vm=/<v>([\s\S]*?)<\/v>/.exec(body);
        val=vm?xmlDecode(vm[1]):'';
        if(type==='b')val=val==='1'?'TRUE':'FALSE';
      }
      row[cIdx]=val.trim();
    }
    if(row.some(Boolean))rawRows.push(row);
  }
  if(rawRows.length<2)throw new Error('표 데이터가 2행 이상인 Excel 시트가 필요합니다.');
  const maxCols=Math.min(100,Math.max(...rawRows.slice(0,50).map(r=>r.length)));
  const cols=Array.from({length:maxCols},(_,i)=>rawRows[0][i]||'열 '+(i+1));
  const rows=rawRows.slice(1).map(r=>Array.from({length:maxCols},(_,i)=>r[i]??''));
  return {cols,rows};
}

/* --- HWPX Parser (pure JS) --- */
async function parseHwpx(buf){
  const zip=parseZipDirectory(buf);
  const secNames=[...zip.entries.keys()]
    .filter(k=>/^Contents\/section\d+\.xml$/i.test(k))
    .sort((a,b)=>Number(a.match(/\d+/)[0])-Number(b.match(/\d+/)[0]));
  if(!secNames.length)throw new Error('HWPX 본문 섹션을 찾을 수 없습니다.');
  const paragraphs=[];
  const tables=[];
  let mergedCells=0;
  for(const sName of secNames){
    const xml=await zip.readText(sName);
    if(!xml)continue;
    let cleaned=xml;
    const tblRe=/<(?:\w+:)?tbl\b[^>]*>([\s\S]*?)<\/(?:\w+:)?tbl>/g;
    let tm;
    while((tm=tblRe.exec(xml))){
      const tBody=tm[1];
      const tRows=[];
      const trRe=/<(?:\w+:)?tr\b[^>]*>([\s\S]*?)<\/(?:\w+:)?tr>/g;
      let trm;
      while((trm=trRe.exec(tBody))){
        const cells=[];
        const tcRe=/<(?:\w+:)?tc\b[^>]*>([\s\S]*?)<\/(?:\w+:)?tc>/g;
        let tcm;
        while((tcm=tcRe.exec(trm[1]))){
          const cellXml=tcm[1];
          const spanM=/cellSpan\b[^>]*\bcolSpan="(\d+)"[^>]*\browSpan="(\d+)"/i.exec(cellXml)
            || /cellSpan\b[^>]*\browSpan="(\d+)"[^>]*\bcolSpan="(\d+)"/i.exec(cellXml);
          if(spanM&&(Number(spanM[1])>1||Number(spanM[2])>1))mergedCells++;
          const txt=[];
          const tRe=/<(?:\w+:)?t\b[^>]*?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?t>)/g;
          let x;while((x=tRe.exec(cellXml)))if(x[1]!=null)txt.push(xmlDecode(x[1]));
          cells.push(txt.join(' ').replace(/\s+/g,' ').trim());
        }
        if(cells.some(Boolean))tRows.push(cells);
      }
      if(tRows.length)tables.push(tRows);
    }
    cleaned=cleaned.replace(tblRe,'');
    const pRe=/<(?:\w+:)?p\b[^>]*?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?p>)/g;
    let pm;
    while((pm=pRe.exec(cleaned))){
      if(pm[1]==null)continue;
      const txt=[];
      const tRe=/<(?:\w+:)?t\b[^>]*?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?t>)/g;
      let x;while((x=tRe.exec(pm[1])))if(x[1]!=null)txt.push(xmlDecode(x[1]));
      const line=txt.join('').replace(/\s+/g,' ').trim();
      if(line)paragraphs.push(line);
    }
  }
  return buildDocPayload(paragraphs,tables,mergedCells);
}

/* --- DOCX Parser (pure JS) --- */
async function parseDocx(buf){
  const zip=parseZipDirectory(buf);
  const xml=await zip.readText('word/document.xml');
  if(!xml)throw new Error('DOCX 본문(word/document.xml)을 찾을 수 없습니다.');
  const paragraphs=[];
  const headings=[];
  const tables=[];
  let mergedCells=0;
  const tblRe=/<w:tbl\b[^>]*>([\s\S]*?)<\/w:tbl>/g;
  let tm;
  while((tm=tblRe.exec(xml))){
    const tRows=[];
    const trRe=/<w:tr\b[^>]*>([\s\S]*?)<\/w:tr>/g;
    let trm;
    while((trm=trRe.exec(tm[1]))){
      const cells=[];
      const tcRe=/<w:tc\b[^>]*>([\s\S]*?)<\/w:tc>/g;
      let tcm;
      while((tcm=tcRe.exec(trm[1]))){
        const cellXml=tcm[1];
        const gs=/<w:gridSpan\b[^>]*w:val="(\d+)"/.exec(cellXml);
        if((gs&&Number(gs[1])>1)||/<w:vMerge\b/.test(cellXml))mergedCells++;
        const txt=[];
        const tRe=/<w:t\b[^>]*?(?:\/>|>([\s\S]*?)<\/w:t>)/g;
        let x;while((x=tRe.exec(cellXml)))if(x[1]!=null)txt.push(xmlDecode(x[1]));
        cells.push(txt.join('').replace(/\s+/g,' ').trim());
      }
      if(cells.some(Boolean))tRows.push(cells);
    }
    if(tRows.length)tables.push(tRows);
  }
  const bodyNoTbl=xml.replace(tblRe,'');
  const pRe=/<w:p\b[^>]*?(?:\/>|>([\s\S]*?)<\/w:p>)/g;
  let pm;
  while((pm=pRe.exec(bodyNoTbl))){
    if(pm[1]==null)continue;
    const pXml=pm[1];
    const isHeading=/<w:pStyle\b[^>]*w:val="(?:Heading|제목|Title)/i.test(pXml);
    const txt=[];
    const tRe=/<w:t\b[^>]*?(?:\/>|>([\s\S]*?)<\/w:t>)/g;
    let x;while((x=tRe.exec(pXml)))if(x[1]!=null)txt.push(xmlDecode(x[1]));
    const line=txt.join('').replace(/\s+/g,' ').trim();
    if(line){
      paragraphs.push(isHeading?'# '+line:line);
      if(isHeading)headings.push(line);
    }
  }
  return buildDocPayload(paragraphs,tables,mergedCells,headings);
}

function buildDocPayload(paragraphs,tables,mergedCells,explicitHeadings=[]){
  const headings=explicitHeadings.length?explicitHeadings:paragraphs.filter(p=>/^(?:#{1,3}\s|\d+\.\s|제\d+조|\[.+\])/.test(p)).slice(0,30);
  const parts=[...paragraphs];
  if(tables.length){
    tables.forEach((t,idx)=>{
      parts.push('\n[표 '+(idx+1)+']');
      t.slice(0,20).forEach(r=>parts.push('| '+r.join(' | ')+' |'));
    });
  }
  const text=parts.join('\n').trim();
  return {text,paragraphs,tables,mergedCells,headings};
}

/* --- Document Quality, PII Diagnostics & MD/JSON Standardizer --- */
function analyzeDocument(d,model){
  const raw=d.rawText||d.textPreview||'';
  const lines=raw.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
  const paragraphs=d.docInfo?.paragraphs||lines;
  const tables=d.docInfo?.tables||(d.cols?.length&&d.rows?.length?[[d.cols,...d.rows.slice(0,30)]]:[]);
  const mergedCells=d.docInfo?.mergedCells||0;
  const headings=(d.docInfo?.headings?.length?d.docInfo.headings:lines.filter(l=>/^(?:#{1,4}\s|\d+\.\s|[ⅠⅡⅢⅣⅤ]\.\s|제\d+조|\[.+\])/.test(l))).slice(0,20);

  const rrnHits=(raw.match(/\b\d{6}-[1-4]\d{6}\b/g)||[]).length;
  const phoneHits=(raw.match(/\b01[016789]-\d{3,4}-\d{4}\b/g)||[]).length;
  const emailHits=(raw.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g)||[]).length;
  const sensitiveHits=(raw.match(/대외비|비밀문서|폐지|구버전|내부한정/g)||[]).length;
  const piiTotal=rrnHits+phoneHits+emailHits;
  const warnTotal=mergedCells+piiTotal+sensitiveHits;

  const today=new Date().toISOString().slice(0,10);
  const cleanTitle=(d.file||d.name||'문서').replace(/\.[^.]+$/,'');
  const mdLines=[
    '---',
    '제목: '+cleanTitle,
    '원본파일: '+(d.file||d.name),
    '형식: '+(d.ext||'txt').toUpperCase(),
    '변환일: '+today,
    '글자수: '+raw.length,
    '문단수: '+paragraphs.length,
    '표수: '+tables.length,
    '---',
    ''
  ];
  paragraphs.slice(0,80).forEach(p=>{
    if(/^#{1,4}\s/.test(p))mdLines.push(p);
    else if(/^(?:\d+\.\s|제\d+조)/.test(p))mdLines.push('## '+p);
    else mdLines.push(p);
  });
  tables.slice(0,5).forEach((tbl,idx)=>{
    if(!tbl.length)return;
    const cols=Math.max(...tbl.map(r=>r.length));
    const head=Array.from({length:cols},(_,i)=>tbl[0][i]||'항목'+(i+1));
    mdLines.push('','### 표 '+(idx+1),'| '+head.join(' | ')+' |','| '+head.map(()=>'---').join(' | ')+' |');
    tbl.slice(1,25).forEach(r=>mdLines.push('| '+Array.from({length:cols},(_,i)=>r[i]||'').join(' | ')+' |'));
  });
  const standardMd=mdLines.join('\n');

  const standardJsonObj={
    metadata:{
      title:cleanTitle,
      source_file:d.file||d.name,
      format:(d.ext||'txt').toUpperCase(),
      converted_at:today,
      char_count:raw.length,
      paragraph_count:paragraphs.length,
      table_count:tables.length
    },
    diagnostics:{
      merged_cells:mergedCells,
      pii_pattern_hits:piiTotal,
      sensitive_keyword_hits:sensitiveHits,
      ready_for_rag:warnTotal===0&&paragraphs.length>0
    },
    headings:headings.slice(0,15),
    chunks:paragraphs.slice(0,40).map((text,i)=>({chunk_id:i+1,text})),
    tables:tables.slice(0,5).map((tbl,i)=>({
      table_id:i+1,
      headers:tbl[0]||[],
      rows:tbl.slice(1,25)
    }))
  };

  const diagRows=[
    ['추출 문단',paragraphs.length+'건','본문 텍스트 분리 완료'],
    ['추출 표',tables.length+'개',tables.length?'Markdown 표 구조 반영':'표 없음'],
    ['병합 셀',mergedCells+'건',mergedCells?'병합 해제 권장':'이상 없음'],
    ['개인정보 패턴',piiTotal+'건',piiTotal?'주민번호·연락처·이메일 마스킹 필요':'미검출'],
    ['민감·구버전 키워드',sensitiveHits+'건',sensitiveHits?'대외비·폐지 여부 확인 필요':'미검출']
  ];

  return {
    isReal:true,
    title:'문서 구조화 · 품질 점검 결과',
    labels:['추출 문단','제목·조항','추출 표','점검 주의'],
    values:[paragraphs.length,headings.length,tables.length,warnTotal],
    unit:'건',
    kpi1:['원문 분량',raw.length.toLocaleString()+'자',d.file||d.name],
    kpi2:['사전 점검',warnTotal===0?'즉시 적재 가능':'주의 '+warnTotal+'건 검출',paragraphs.length+'문단 · 표 '+tables.length+'개'],
    oneLine:warnTotal===0
      ? '민감정보 및 병합 셀 경고가 검출되지 않았습니다. 아래 표준 MD·JSON으로 바로 변환해 활용할 수 있습니다.'
      : '병합 셀('+mergedCells+'건), 개인정보 패턴('+piiTotal+'건), 민감·구버전 키워드('+sensitiveHits+'건)를 확인한 뒤 적재하십시오.',
    extraTitle:'문서 품질 · 보안 사전 점검',
    extraCols:['점검 항목','검출 수치','판정'],
    extraRows:diagRows,
    standardMd,
    standardJson:JSON.stringify(standardJsonObj,null,2),
    m:model
  };
}

/* --- Real Tabular Analytics Engine (OLS Forecast, Z-Score/IQR Anomaly, Classify, Predict, K-Means) --- */
function getNumericCols(d){
  if(!d?.cols?.length||!d?.rows?.length)return [];
  const res=[];
  for(let i=0;i<d.cols.length;i++){
    let valid=0,nonEmpty=0;
    for(const r of d.rows){
      const raw=r[i];
      if(raw!=null&&String(raw).trim()!==''){
        nonEmpty++;
        if(csvNumber(raw)!==null)valid++;
      }
    }
    if(nonEmpty>0&&valid/nonEmpty>=0.6)res.push({i,label:d.cols[i],valid});
  }
  return res;
}

function pickDefaultTargetCol(d,numCols){
  if(!numCols.length)return -1;
  const nonId=numCols.filter(c=>!/^(?:id|no|번호|순번|연번|코드|연도|년도|년|year)$/i.test(c.label.trim()));
  const pool=nonId.length?nonId:numCols;
  return pool[0].i;
}

function pickLabelCol(d,numCols){
  const numSet=new Set(numCols.map(c=>c.i));
  const dateIdx=d.cols.findIndex(c=>/일자|날짜|기준일|기준월|월|년|date|time|period/i.test(c));
  if(dateIdx>=0)return dateIdx;
  const catIdx=d.cols.findIndex((c,i)=>!numSet.has(i));
  return catIdx>=0?catIdx:0;
}

function pickCategoryCol(d,numCols,excludeIdx){
  const numSet=new Set(numCols.map(c=>c.i));
  let best=-1,bestScore=-1;
  for(let i=0;i<d.cols.length;i++){
    if(i===excludeIdx||numSet.has(i))continue;
    if(/일자|날짜|기준일|date|time/i.test(d.cols[i]))continue;
    const vals=new Set(d.rows.map(r=>String(r[i]??'').trim()).filter(Boolean));
    if(vals.size>=2&&vals.size<=12){
      const score=12-Math.abs(vals.size-4);
      if(score>bestScore){bestScore=score;best=i;}
    }
  }
  return best;
}

function pearson(xs,ys){
  const n=xs.length;
  if(n<2)return {r:0,slope:0,intercept:0,r2:0};
  const mx=xs.reduce((a,b)=>a+b,0)/n;
  const my=ys.reduce((a,b)=>a+b,0)/n;
  let sxx=0,syy=0,sxy=0;
  for(let i=0;i<n;i++){
    const dx=xs[i]-mx,dy=ys[i]-my;
    sxx+=dx*dx;syy+=dy*dy;sxy+=dx*dy;
  }
  const slope=sxx?sxy/sxx:0;
  const intercept=my-slope*mx;
  const r=(sxx&&syy)?Math.max(-1,Math.min(1,sxy/Math.sqrt(sxx*syy))):0;
  return {r,slope,intercept,r2:r*r};
}

function roundSmart(v){
  if(!Number.isFinite(v))return 0;
  if(Math.abs(v)>=100)return Math.round(v);
  if(Math.abs(v)>=10)return Number(v.toFixed(1));
  return Number(v.toFixed(2));
}

function shortLabel(s,max=10){
  const t=String(s??'').trim();
  return t.length>max?t.slice(0,max-1)+'…':t;
}

function inferUnit(colName){
  const m=/\(([^)]+)\)/.exec(colName||'');
  if(m&&m[1].length<=6)return m[1];
  if(/가격|원|금액/.test(colName||''))return '';
  if(/비율|율|%/.test(colName||''))return '%';
  return '';
}

function analyzeTabular(d,task,model,targetColIdx){
  const numCols=getNumericCols(d);
  if(!numCols.length){
    return analyzeDocument(d,model);
  }
  const tIdx=(Number.isInteger(targetColIdx)&&numCols.some(c=>c.i===targetColIdx))
    ? targetColIdx
    : pickDefaultTargetCol(d,numCols);
  const tColName=d.cols[tIdx];
  const unit=inferUnit(tColName);
  const labelIdx=pickLabelCol(d,numCols);
  const catIdx=pickCategoryCol(d,numCols,tIdx);

  const validRows=[];
  for(let r=0;r<d.rows.length;r++){
    const v=csvNumber(d.rows[r][tIdx]);
    if(v!==null)validRows.push({idx:r,label:String(d.rows[r][labelIdx]??('#'+(r+1))).trim()||('#'+(r+1)),val:v,row:d.rows[r]});
  }
  if(validRows.length<2){
    return analyzeDocument(d,model);
  }

  /* 1. FORECAST: OLS 선형 추세 예측 */
  if(task==='forecast'){
    const series=validRows.slice(-60);
    const xs=series.map((_,i)=>i);
    const ys=series.map(p=>p.val);
    const reg=pearson(xs,ys);
    const recent=series.slice(-4);
    const n=series.length;
    const preds=[1,2,3].map(step=>({
      label:'예측 +'+step,
      val:roundSmart(Math.max(0,reg.intercept+reg.slope*(n-1+step)))
    }));
    const labels=[...recent.map(p=>shortLabel(p.label,10)),...preds.map(p=>p.label)];
    const values=[...recent.map(p=>roundSmart(p.val)),...preds.map(p=>p.val)];
    const lastActual=recent[recent.length-1].val;
    const peakPred=Math.max(...preds.map(p=>p.val));
    const deltaPct=lastActual?((preds[2].val-lastActual)/Math.abs(lastActual)*100):0;
    return {
      isReal:true,
      chartType:'line',
      forecastFromIdx:recent.length,
      title:tColName+' 추세 예측 (실제 계산)',
      labels,values,unit,
      kpi1:['분석 대상',validRows.length.toLocaleString()+'행 · '+tColName,d.file||d.name],
      kpi2:['예측 3구간 변동',(deltaPct>=0?'+':'')+deltaPct.toFixed(1)+'%','최고 예측 '+peakPred.toLocaleString()+unit+' · R² '+reg.r2.toFixed(2)],
      oneLine:tColName+' 최근 '+series.length+'건 추세(기울기 '+(reg.slope>=0?'+':'')+roundSmart(reg.slope)+') 기준, +3구간 예측치는 '+preds[2].val.toLocaleString()+unit+'입니다.',
      extraTitle:'추세 예측 상세 지표',
      extraCols:['지표','계산값','비고'],
      extraRows:[
        ['최근 실적 ('+recent[recent.length-1].label+')',roundSmart(lastActual).toLocaleString()+unit,'최신 관측치'],
        ['+1구간 예측',preds[0].val.toLocaleString()+unit,'선형 추세 기준'],
        ['+2구간 예측',preds[1].val.toLocaleString()+unit,'선형 추세 기준'],
        ['+3구간 예측',preds[2].val.toLocaleString()+unit,(deltaPct>=0?'+':'')+deltaPct.toFixed(1)+'% 변동'],
        ['추세 설명력 (R²)',reg.r2.toFixed(3),reg.r2>=0.6?'추세 뚜렷':'변동성 주의']
      ],
      m:model
    };
  }

  /* 2. ANOMALY: Z-score + IQR 이상 탐지 */
  if(task==='anomaly'){
    const vals=validRows.map(p=>p.val);
    const mean=vals.reduce((a,b)=>a+b,0)/vals.length;
    const std=Math.sqrt(vals.reduce((a,b)=>a+(b-mean)**2,0)/vals.length)||1e-9;
    const sorted=[...vals].sort((a,b)=>a-b);
    const q1=sorted[Math.floor(sorted.length*0.25)];
    const q3=sorted[Math.floor(sorted.length*0.75)];
    const iqr=q3-q1;
    const lo=q1-1.5*iqr,hi=q3+1.5*iqr;
    let normal=0,watch=0,anom=0;
    const scored=validRows.map(p=>{
      const z=(p.val-mean)/std;
      const absZ=Math.abs(z);
      let status='정상';
      if(absZ>=2.0||p.val<lo||p.val>hi){status='이상 감지';anom++;}
      else if(absZ>=1.5){status='관찰 필요';watch++;}
      else normal++;
      return {...p,z,absZ,status};
    }).sort((a,b)=>b.absZ-a.absZ);
    const topOutliers=scored.slice(0,5).map(p=>[
      shortLabel(p.label,18),
      roundSmart(p.val).toLocaleString()+unit,
      (p.z>=0?'+':'')+p.z.toFixed(2)+'σ',
      p.status
    ]);
    return {
      isReal:true,
      title:tColName+' 이상 패턴 탐지 (실제 계산)',
      labels:['정상','관찰 필요','이상 감지'],
      values:[normal,watch,anom],
      unit:'건',
      kpi1:['전체 검사',validRows.length.toLocaleString()+'건 · 평균 '+roundSmart(mean).toLocaleString()+unit,d.file||d.name],
      kpi2:['이상 감지',anom+'건 ('+(anom/validRows.length*100).toFixed(1)+'%)','Z-score ±2σ · IQR 기준'],
      oneLine:'전체 '+validRows.length.toLocaleString()+'건 중 이상 '+anom+'건, 관찰 필요 '+watch+'건을 검출했습니다.',
      extraTitle:'편차 상위 5건 ('+tColName+')',
      extraCols:[d.cols[labelIdx]||'항목',tColName,'표준편차(Z)','판정'],
      extraRows:topOutliers,
      m:model
    };
  }

  /* 3. CLUSTER: 다변수 표준화 K-Means (K=3) */
  if(task==='cluster'){
    const featCols=numCols.slice(0,4).map(c=>c.i);
    const pts=[];
    for(const r of d.rows){
      const vec=featCols.map(ci=>csvNumber(r[ci]));
      const tv=csvNumber(r[tIdx]);
      if(vec.every(v=>v!==null)&&tv!==null){
        pts.push({vec,tv,label:String(r[labelIdx]??'').trim()});
      }
    }
    if(pts.length>=3){
      const dim=featCols.length;
      const means=Array.from({length:dim},(_,j)=>pts.reduce((a,p)=>a+p.vec[j],0)/pts.length);
      const stds=Array.from({length:dim},(_,j)=>Math.sqrt(pts.reduce((a,p)=>a+(p.vec[j]-means[j])**2,0)/pts.length)||1);
      const norm=pts.map(p=>p.vec.map((v,j)=>(v-means[j])/stds[j]));
      const sortedIdx=pts.map((p,i)=>[p.tv,i]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
      const k=Math.min(3,pts.length);
      const seeds=[sortedIdx[Math.floor(pts.length*0.15)],sortedIdx[Math.floor(pts.length*0.5)],sortedIdx[Math.floor(pts.length*0.85)]].slice(0,k);
      let centroids=seeds.map(idx=>[...norm[idx]]);
      let assign=new Array(pts.length).fill(0);
      for(let iter=0;iter<25;iter++){
        let changed=false;
        for(let i=0;i<pts.length;i++){
          let bestC=0,bestD=Infinity;
          for(let c=0;c<k;c++){
            let dist=0;
            for(let j=0;j<dim;j++){const diff=norm[i][j]-centroids[c][j];dist+=diff*diff;}
            if(dist<bestD){bestD=dist;bestC=c;}
          }
          if(assign[i]!==bestC){assign[i]=bestC;changed=true;}
        }
        if(!changed)break;
        const sums=Array.from({length:k},()=>new Array(dim).fill(0));
        const cnts=new Array(k).fill(0);
        for(let i=0;i<pts.length;i++){
          const c=assign[i];cnts[c]++;
          for(let j=0;j<dim;j++)sums[c][j]+=norm[i][j];
        }
        for(let c=0;c<k;c++){
          if(cnts[c]>0)centroids[c]=sums[c].map(s=>s/cnts[c]);
        }
      }
      const groups=Array.from({length:k},(_,c)=>{
        const members=pts.filter((_,i)=>assign[i]===c);
        const avg=members.length?members.reduce((a,p)=>a+p.tv,0)/members.length:0;
        const min=members.length?Math.min(...members.map(p=>p.tv)):0;
        const max=members.length?Math.max(...members.map(p=>p.tv)):0;
        return {count:members.length,avg,min,max};
      }).filter(g=>g.count>0).sort((a,b)=>b.avg-a.avg);
      const names=['그룹 A (상위)','그룹 B (중위)','그룹 C (하위)'];
      return {
        isReal:true,
        title:tColName+' 기반 그룹 분류 (K-Means)',
        labels:groups.map((_,i)=>names[i]||('그룹 '+(i+1))),
        values:groups.map(g=>g.count),
        unit:'건',
        kpi1:['군집 입력',pts.length.toLocaleString()+'건 · '+dim+'개 수치 열',d.file||d.name],
        kpi2:['최대 그룹',(names[0])+' · '+groups[0].count+'건','평균 '+roundSmart(groups[0].avg).toLocaleString()+unit],
        oneLine:dim+'개 수치 열을 표준화해 '+groups.length+'개 그룹으로 분류했습니다.',
        extraTitle:'그룹별 '+tColName+' 통계',
        extraCols:['그룹','건수','평균','최소 ~ 최대'],
        extraRows:groups.map((g,i)=>[
          names[i]||('그룹 '+(i+1)),
          g.count+'건',
          roundSmart(g.avg).toLocaleString()+unit,
          roundSmart(g.min).toLocaleString()+' ~ '+roundSmart(g.max).toLocaleString()+unit
        ]),
        m:model
      };
    }
  }

  /* 4. PREDICT: 범주별 평균 비교 또는 회귀 구간 예측 */
  if(task==='predict'){
    if(catIdx>=0){
      const map=new Map();
      for(const p of validRows){
        const k=String(p.row[catIdx]??'').trim();
        if(!k)continue;
        const cur=map.get(k)||{sum:0,n:0};
        cur.sum+=p.val;cur.n++;
        map.set(k,cur);
      }
      const ranked=[...map.entries()].map(([k,v])=>({k,avg:roundSmart(v.sum/v.n),n:v.n}))
        .sort((a,b)=>b.avg-a.avg).slice(0,6);
      if(ranked.length>=2){
        return {
          isReal:true,
          title:d.cols[catIdx]+'별 '+tColName+' 평균 비교 (실제 계산)',
          labels:ranked.map(x=>shortLabel(x.k,9)),
          values:ranked.map(x=>x.avg),
          unit,
          kpi1:['집계 대상',validRows.length.toLocaleString()+'행 · '+ranked.length+'개 항목',d.file||d.name],
          kpi2:['최고 항목',ranked[0].k+' · '+ranked[0].avg.toLocaleString()+unit,'최저 대비 '+(ranked[0].avg-ranked[ranked.length-1].avg).toLocaleString()+unit+' 차이'],
          oneLine:d.cols[catIdx]+'별 '+tColName+' 평균은 '+ranked[0].k+'('+ranked[0].avg.toLocaleString()+unit+')이 가장 높습니다.',
          extraTitle:'항목별 집계 상세',
          extraCols:[d.cols[catIdx],'건수','평균 '+tColName],
          extraRows:ranked.map(x=>[x.k,x.n+'건',x.avg.toLocaleString()+unit]),
          m:model
        };
      }
    }
    const otherNums=numCols.filter(c=>c.i!==tIdx);
    if(otherNums.length){
      let best=null;
      for(const oc of otherNums){
        const xs=[],ys=[];
        for(const r of d.rows){
          const x=csvNumber(r[oc.i]),y=csvNumber(r[tIdx]);
          if(x!==null&&y!==null){xs.push(x);ys.push(y);}
        }
        if(xs.length<3)continue;
        const reg=pearson(xs,ys);
        if(!best||Math.abs(reg.r)>Math.abs(best.reg.r))best={col:oc,xs,ys,reg};
      }
      if(best){
        const pairs=best.xs.map((x,i)=>({x,y:best.ys[i]})).sort((a,b)=>a.x-b.x);
        const bins=4,size=Math.ceil(pairs.length/bins);
        const labels=[],values=[],extraRows=[];
        for(let b=0;b<bins;b++){
          const slice=pairs.slice(b*size,(b+1)*size);
          if(!slice.length)continue;
          const avgX=slice.reduce((a,p)=>a+p.x,0)/slice.length;
          const avgY=slice.reduce((a,p)=>a+p.y,0)/slice.length;
          const predY=best.reg.intercept+best.reg.slope*avgX;
          labels.push('구간 '+(b+1));
          values.push(roundSmart(predY));
          extraRows.push([
            '구간 '+(b+1)+' ('+roundSmart(slice[0].x)+'~'+roundSmart(slice[slice.length-1].x)+')',
            roundSmart(avgY).toLocaleString()+unit,
            roundSmart(predY).toLocaleString()+unit
          ]);
        }
        return {
          isReal:true,
          title:best.col.label+' 기준 '+tColName+' 회귀 예측 (실제 계산)',
          labels,values,unit,
          kpi1:['핵심 설명 변수',best.col.label+' (r='+best.reg.r.toFixed(2)+')',d.file||d.name],
          kpi2:['모델 설명력','R² '+best.reg.r2.toFixed(2),pairs.length.toLocaleString()+'행 회귀 분석'],
          oneLine:best.col.label+'과 '+tColName+'의 상관계수는 '+best.reg.r.toFixed(2)+'(R²='+best.reg.r2.toFixed(2)+')입니다.',
          extraTitle:'구간별 실측 평균 vs 회귀 예측치',
          extraCols:[best.col.label+' 구간','실측 평균','예측 평균'],
          extraRows,
          m:model
        };
      }
    }
  }

  /* 5. CLASSIFY (default fallback): 설비 샘플 전용 또는 상위 우선순위 구간 분류 */
  const maintFields=['가동시간(h)','정비횟수','고장 여부'];
  if(maintFields.every(c=>d.cols.includes(c))){
    const [hi,si,sti]=maintFields.map(c=>d.cols.indexOf(c));
    let fail=0,comb=0,watch=0,norm=0;
    for(const r of d.rows){
      if(r[sti]==='고장'){fail++;continue;}
      const h=csvNumber(r[hi]),n=csvNumber(r[si]);
      if(h===null||n===null)continue;
      if(h>=2000&&n<=2)comb++;
      else if(h>=2000||n<=2)watch++;
      else norm++;
    }
    const urgent=fail+comb,total=urgent+watch+norm;
    return {
      isReal:true,
      title:'점검 우선순위 분류 (실제 계산)',
      labels:['우선 점검','관찰 필요','정기 점검'],
      values:[urgent,watch,norm],
      unit:'건',
      kpi1:['전체 분석',total+'건',d.file||d.name],
      kpi2:['우선 점검 대상',urgent+'건','전체의 '+(total?(urgent/total*100).toFixed(1):'0')+'%'],
      oneLine:'고장 이력('+fail+'건)과 장시간 가동·저정비('+comb+'건)를 합친 '+urgent+'건을 우선 점검 대상으로 분류했습니다.',
      m:model
    };
  }

  const sorted=[...validRows].sort((a,b)=>b.val-a.val);
  const cut1=sorted[Math.max(0,Math.floor(sorted.length*0.2)-1)].val;
  const cut2=sorted[Math.max(0,Math.floor(sorted.length*0.5)-1)].val;
  let high=0,mid=0,low=0;
  for(const p of sorted){
    if(p.val>=cut1)high++;
    else if(p.val>=cut2)mid++;
    else low++;
  }
  return {
    isReal:true,
    title:tColName+' 우선순위 등급 분류 (실제 계산)',
    labels:['상위 20% (우선)','중위 30% (관찰)','하위 50% (일반)'],
    values:[high,mid,low],
    unit:'건',
    kpi1:['전체 분류',sorted.length.toLocaleString()+'건 · '+tColName,d.file||d.name],
    kpi2:['우선 확인 기준',roundSmart(cut1).toLocaleString()+unit+' 이상',high+'건 선별'],
    oneLine:tColName+' 상위 20% 기준('+roundSmart(cut1).toLocaleString()+unit+' 이상)으로 '+high+'건을 우선 확인 대상으로 선별했습니다.',
    extraTitle:'상위 5건 ('+tColName+' 기준)',
    extraCols:[d.cols[labelIdx]||'항목',tColName,'분류 등급'],
    extraRows:sorted.slice(0,5).map(p=>[shortLabel(p.label,18),roundSmart(p.val).toLocaleString()+unit,'우선 확인']),
    m:model
  };
}

global.EDEngine = {
  csvNumber,
  parseXlsx,
  parseHwpx,
  parseDocx,
  getNumericCols,
  pickDefaultTargetCol,
  analyzeTabular,
  analyzeDocument
};
})(typeof window!=='undefined'?window:globalThis);
