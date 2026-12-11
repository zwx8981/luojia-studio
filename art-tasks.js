const escapeHTML=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const plain=value=>value==null?'':typeof value==='string'?value:JSON.stringify(value,null,2);
const missing='未填写（待补充）';
const tokens=value=>Array.isArray(value)?value.flatMap(tokens):typeof value==='string'?value.split(/[,，\n]/).map(x=>x.trim()).filter(Boolean):[];
export function imageURL(value,origin){
  if(/^asset:[a-zA-Z0-9_-]+$/.test(String(value||''))||/^\/art\/[a-zA-Z0-9_.-]+$/.test(String(value||'')))return value;
  try{const url=new URL(String(value||''),origin);return value&&['https:','http:'].includes(url.protocol)?url.href:'';}catch{return '';}
}
export function buildArtTaskSheet(records,{chapterId='all',ids=null,origin='',now=new Date()}={}){
  const map=new Map(records.map(r=>[r.id,r])),allowed=ids?new Set(ids):null,groups=new Map();
  for(const r of records){
    const d=r.data||{};
    if(r.kind!=='illustration'||d.purpose==='portrait'||d.status!=='待重画'||(chapterId!=='all'&&d.chapterId!==chapterId)||(allowed&&!allowed.has(r.id)))continue;
    const chapter=map.get(d.chapterId),ch=chapter?.data||{},id=chapter?.id||'unlinked';
    if(!groups.has(id))groups.set(id,{id,label:chapter?`${ch.volume||'篇章未标注'} · ${ch.displayLabel||'第'+(ch.volume_chapter??ch.number??'?')+'章'}${ch.title?'《'+ch.title.replace(/^第[\d一二三四五六七八九十百]+章\s*/,'')+'》':''}`:'未关联章节',order:chapter?(Number(ch.number)||Number(ch.volume_chapter)||0):Infinity,tasks:[]});
    // Only explicit portrait links are exported. Similar names never select a face reference.
    const explicit=[...new Set([...tokens(d.referenceIds),...tokens(d.links).filter(ref=>map.get(ref)?.data?.purpose==='portrait')])];
    const references=explicit.map(ref=>{
      const row=map.get(ref);if(!row||row.kind!=='illustration'||row.data.purpose!=='portrait')return {id:ref,title:'关联参考未找到',status:'待核对',image:'',original:'',note:'请重新关联定妆参考。',revision:null};
      return {id:row.id,title:row.data.title||'未命名参考',status:row.data.status||'待确认',image:imageURL(row.data.imageUrl,origin),original:imageURL(row.data.originalHref||row.data.imageUrl,origin),note:plain(row.data.reference||row.data.detail),revision:row.revision};
    });
    const people=tokens(d.people).map(person=>{const target=map.get(person);return target?.kind==='character'?target.data.title.split(/[｜／（]/)[0]:person;});
    const task={id:r.id,title:d.title||'未命名插图',revision:r.revision,status:'待重画',people,classification:d.classification||'沿原插图记录',image:imageURL(d.imageUrl,origin),original:imageURL(d.originalHref||d.imageUrl,origin),description:plain(d.detail),problems:plain(d.problems).trim()||missing,fix:plain(d.fix).trim()||missing,referenceNote:plain(d.reference).trim(),references,referenceMissing:!references.length&&!plain(d.reference).trim(),checks:plain(d.continuity).trim(),anchor:plain(d.anchor).trim(),style:plain(d.style).trim()||'水墨淡彩',updatedAt:r.updatedAt||'',chapterId:d.chapterId||''};
    groups.get(id).tasks.push(task);
  }
  const rows=[...groups.values()].sort((a,b)=>a.order-b.order||a.label.localeCompare(b.label,'zh-CN'));
  rows.forEach(g=>g.tasks.sort((a,b)=>a.title.localeCompare(b.title,'zh-CN')||a.id.localeCompare(b.id)));
  const tasks=rows.flatMap(g=>g.tasks);
  return {title:'风过珞珈 · 插图修正任务单',generatedAt:now.toISOString(),displayDate:new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',dateStyle:'medium',timeStyle:'short'}).format(now),scope:chapterId==='all'?'全部章节':map.get(chapterId)?.data?.displayLabel||'指定章节',origin,groups:rows,total:tasks.length,missingCount:tasks.filter(t=>t.problems===missing||t.fix===missing||t.referenceMissing||t.references.some(r=>r.status!=='已确认')).length};
}
function referenceText(task){
  const lines=[];if(task.referenceNote)lines.push('使用说明：'+task.referenceNote);
  for(const r of task.references)lines.push(`${r.title}（${r.status}；${r.id}${r.revision!=null?'；修订 '+r.revision:''}）${r.original?'\n'+r.original:''}${r.note?'\n'+r.note:''}`);
  if(!lines.length)lines.push('未关联定妆参考（待补充）');return lines.join('\n\n');
}
const markdown=value=>plain(value).replace(/\\/g,'\\\\').replace(/[<>]/g,c=>c==='<'?'&lt;':'&gt;').replace(/([\[\]`*#_])/g,'\\$1');
const mdURL=url=>url.replace(/[<>()\s]/g,c=>encodeURIComponent(c));
export function taskMarkdown(sheet){
  const lines=[`# ${sheet.title}`,'',`导出时间：${sheet.displayDate}（北京时间）`, `范围：${sheet.scope}；${sheet.groups.length} 个章节分组，${sheet.total} 张待重画。`,'','仅依据导出时的记录生成。空缺内容明确列为待补充；定妆参考保留原有确认状态。', '图片地址可能需要原站访问权限；图文HTML可携带站内预览。',''];
  if(!sheet.total)lines.push('当前范围没有标记为“待重画”的章节插图。');
  for(const group of sheet.groups){lines.push(`## ${markdown(group.label)}`,'');for(const task of group.tasks){
    lines.push(`### ${markdown(task.title)}`,'',`图片ID：${markdown(task.id)} · 修订 ${task.revision} · 状态：待重画`,'');
    if(task.image)lines.push(`![${markdown(task.title)}](<${mdURL(task.image)}>)`,'');
    if(task.original)lines.push(`原图地址：${task.original}`,'');
    lines.push(`人物：${markdown(task.people.join('、')||'未标注')}`,'',`画风：${markdown(task.style)}`,'','**画面问题**','',markdown(task.problems),'','**修正意见**','',markdown(task.fix),'','**对应定妆参考**','',markdown(referenceText(task)),'');
    if(task.description)lines.push('**画面内容（原记录）**','',markdown(task.description),'');
    if(task.anchor)lines.push('**对应正文段落**','',markdown(task.anchor),'');
    if(task.checks)lines.push('**通用核对要求（不等于已确认的画面问题）**','',markdown(task.checks),'');
    lines.push('---','');
  }}return lines.join('\n');
}
function csvCell(value){let text=plain(value);if(/^[\s\uFEFF]*[=+@-]/.test(text)||/^[\t\r]/.test(text))text="'"+text;return '"'+text.replace(/"/g,'""')+'"';}
export function taskCSV(sheet){
  const rows=[['章节','图片名称','图片ID','图片修订','状态','人物','画面问题','修正意见','对应定妆参考','参考说明','图片预览地址','原图地址','对应正文段落','画风','通用核对要求','导出时间']];
  for(const g of sheet.groups)for(const t of g.tasks)rows.push([g.label,t.title,t.id,t.revision,t.status,t.people.join('、'),t.problems,t.fix,referenceText(t),t.referenceNote,t.image,t.original,t.anchor,t.style,t.checks,sheet.displayDate]);
  return '\uFEFF'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n');
}
const e=escapeHTML;
export function taskHTML(sheet,images={}){
 const image=(url,alt)=>{const embedded=images[url];return embedded&&/^data:image\/(png|jpeg|webp|gif);base64,/.test(embedded)?`<img src="${e(embedded)}" alt="${e(alt)}">`:'<div class="no-image">'+(url?'预览未嵌入，原图地址保留在下方。':'图片尚未上传。')+'</div>';};
 const link=(url,label)=>url?`<a href="${e(url)}" target="_blank" rel="noopener noreferrer">${e(label)}</a>`:'';
 const paragraph=text=>`<p>${e(text)}</p>`;
 return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>${e(sheet.title)}</title><style>*{box-sizing:border-box}body{margin:0;background:#f3f6f2;color:#253e34;font:16px/1.9 'Microsoft YaHei','PingFang SC',sans-serif}main{max-width:1040px;margin:40px auto;padding:38px;background:white}h1,h2,h3{font-family:'Songti SC',SimSun,serif;font-weight:500;line-height:1.5}h1{font-size:30px;margin:0 0 15px}h2{font-size:24px;border-bottom:2px solid #365e4a;margin:36px 0 18px;padding-bottom:10px}h3{font-size:22px;margin:0 0 8px}.meta{font-size:14px;color:#697e6c}.notice{padding:14px 18px;border-left:3px solid #a1b68d;background:#f0f5ea;font-size:14px}article{border:1px solid #d7e1d1;margin-bottom:25px;padding:22px;break-inside:avoid}.grid{display:grid;grid-template-columns:250px 1fr;gap:25px;align-items:start}img{max-width:100%;max-height:320px;object-fit:contain;display:block;margin:auto}.no-image{background:#eef2e8;color:#7c8d70;padding:30px 15px;text-align:center;font-size:14px}dt{font-size:14px;color:#658052;margin:17px 0 5px}dd{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}p{white-space:pre-wrap;overflow-wrap:anywhere;margin:7px 0 12px}a{color:#285746;overflow-wrap:anywhere}.status{padding:3px 8px;background:#f8eddd;color:#9b7335;font-size:13px;border-radius:4px}.reference{border:1px solid #dce5d3;padding:14px;margin-top:10px}.reference img{max-width:160px;max-height:200px;margin:12px 0}.reference strong{font-weight:500}.tools{display:flex;gap:20px;align-items:center}.tools button{border:0;background:#285847;color:white;padding:10px 17px;border-radius:5px;font:14px inherit;cursor:pointer}.page-foot{font-size:13px;color:#8b997e;border-top:1px solid #e1e7d9;padding-top:15px}@media(max-width:650px){main{margin:0;padding:22px}.grid{grid-template-columns:1fr}.tools{flex-wrap:wrap}article{padding:17px}}@page{size:A4;margin:15mm}@media print{body{background:white;font-size:11pt}main{padding:0;margin:0;max-width:none}.tools button{display:none}a{color:inherit}h2{break-after:avoid}article{break-inside:auto;page-break-inside:auto}.reference{break-inside:avoid}.grid{grid-template-columns:170px 1fr}img{max-height:220px}h3{break-after:avoid}}</style></head><body><main><div class="tools"><h1>${e(sheet.title)}</h1><button onclick="window.print()">打印 / 保存为 PDF</button></div><p class="meta">${e(sheet.displayDate)}（北京时间） · ${e(sheet.scope)} · ${sheet.groups.length} 个章节分组 · ${sheet.total} 张待重画</p><div class="notice">本任务单是导出时的记录快照。未填写的问题、修正意见和定妆参考均标为待补充；参考保留原有确认状态。嵌入的图片供画面核对，完整原图地址保留。后续以站内最新版本为准。</div>${!sheet.total?'<p>当前范围没有标记为“待重画”的章节插图。</p>':''}${sheet.groups.map(g=>`<section><h2>${e(g.label)}</h2>${g.tasks.map(t=>`<article><h3>${e(t.title)}</h3><p class="meta">${e(t.id)} · 修订 ${t.revision} · <span class="status">待重画</span>${t.people.length?' · '+e(t.people.join('、')):''}</p><div class="grid"><div>${image(t.image,t.title)}${paragraph(t.description)}<p class="meta">${link(t.original,'查看完整原图')}${t.original?' · '+e(t.original):''}</p></div><dl><dt>画面问题</dt><dd>${e(t.problems)}</dd><dt>修正意见</dt><dd>${e(t.fix)}</dd><dt>对应定妆参考</dt><dd>${t.referenceNote?paragraph(t.referenceNote):''}${t.referenceMissing?paragraph('未关联定妆参考（待补充）'):''}${t.references.map(r=>`<div class="reference"><strong>${e(r.title)}</strong><p class="meta">${e(r.status)} · ${e(r.id)}${r.revision!=null?' · 修订 '+r.revision:''}</p>${image(r.image,r.title)}${paragraph(r.note)}${link(r.original,'查看参考原图')}${r.original?paragraph(r.original):''}</div>`).join('')}</dd><dt>画风</dt><dd>${e(t.style)}</dd>${t.anchor?'<dt>对应正文段落</dt><dd>'+e(t.anchor)+'</dd>':''}${t.checks?'<dt>通用核对要求（非已确认问题）</dt><dd>'+e(t.checks)+'</dd>':''}</dl></div></article>`).join('')}</section>`).join('')}<p class="page-foot">《风过珞珈》插图协作 · 本次导出不改变图片状态、正文或人物设定。</p></main></body></html>`;
}
