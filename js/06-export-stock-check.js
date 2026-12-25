/* =========================================================
 * 8. 色卡弹窗与背景吸取
 * ========================================================= */
let paletteTarget = 'brush';
function openPaletteModal(target){
  paletteTarget = target || 'brush';
  const isReplace = paletteTarget && typeof paletteTarget==='object' && typeof paletteTarget.replaceFromIdx==='number';
  if(paletteTarget==='brush') $('paletteModalTitle').textContent='选择画笔颜色';
  else if(isReplace) $('paletteModalTitle').textContent=`将 ${PALETTE[paletteTarget.replaceFromIdx].id} 全部替换为…`;
  else $('paletteModalTitle').textContent='替换这颗豆子的颜色';
  $('paletteSearch').value='';
  paletteScope = (state.useCustomStock && state.customStock.size>0) ? 'stock' : 'kit';
  paletteSeries = 'all';
  $('paletteScopeStockBtn').style.display = state.customStock.size>0 ? '' : 'none';
  document.querySelectorAll('[data-pscope]').forEach(b=>b.classList.toggle('active',b.dataset.pscope===paletteScope));
  document.querySelectorAll('[data-pser]').forEach(b=>b.classList.toggle('active',b.dataset.pser==='all'));
  const rw=$('paletteRecommendWrap');
  if(isReplace){
    const fromIdx=paletteTarget.replaceFromIdx, L0=PALETTE[fromIdx].lab;
    const useStock = state.useCustomStock && state.customStock.size>0;
    const subs=PALETTE.map((p,i)=>({p,i})).filter(({p,i})=>(useStock ? state.customStock.has(i) : getKitIndices(state.kitSize).has(i)) && !NO_AUTO_CODES.has(p.id) && i!==fromIdx)
      .map(o=>({...o, d:Math.hypot((o.p.lab[0]-L0[0])*1.15,o.p.lab[1]-L0[1],o.p.lab[2]-L0[2])}))
      .sort((a,b)=>a.d-b.d).slice(0,5);
    $('paletteRecommend').innerHTML = subs.map(({p,i,d})=>`<button class="rec-chip" data-recidx="${i}" title="色差值 ${d.toFixed(1)}"><span class="rec-dot" style="background:${p.hex}"></span>${p.id} ${p.name}</button>`).join('');
    rw.style.display='block';
  } else rw.style.display='none';
  renderPaletteGrid('');
  $('paletteModal').classList.add('show');
}
function applyPaletteChoice(idx){
  if(paletteTarget && typeof paletteTarget==='object'){
    if(typeof paletteTarget.cellIndex==='number'){
      pushUndo();
      state.grid[paletteTarget.cellIndex]=idx;
    } else if(typeof paletteTarget.replaceFromIdx==='number'){
      const from=paletteTarget.replaceFromIdx;
      const cnt=state.grid.filter(v=>v===from).length;
      if(idx!==from && cnt>0){
        pushUndo();
        state.grid=state.grid.map(v=>v===from?idx:v);
        toast(`已将 ${cnt} 颗 ${PALETTE[from].id} 替换为 ${PALETTE[idx].id}`);
      }
    }
    state.highlightIdx=null;
    renderMaterials(); drawBoard();
  } else {
    state.brushColor=idx;
    setTool('paint'); syncBrushUI();
  }
  $('paletteModal').classList.remove('show');
}
let paletteScope='kit', paletteSeries='all';
function renderPaletteGrid(q){
  q=q.trim().toLowerCase();
  const scope = q ? 'all' : paletteScope;
  const ser = q ? 'all' : paletteSeries;
  const items=PALETTE.map((p,i)=>({p,i})).filter(({p,i})=>{
    const match = !q || p.id.toLowerCase().includes(q) || p.name.includes(q) || p.hex.toLowerCase().includes(q);
    const inSer = ser==='all' ? true : (ser==='ZG' ? p.id.startsWith('ZG') : (p.id[0]===ser && !p.id.startsWith('ZG')));
    let poolOk=true;
    if(scope==='stock') poolOk=state.customStock.has(i);
    else if(scope==='kit') poolOk=inCurrentKitIdx(i);
    return match && inSer && poolOk;
  });
  $('paletteCountText').textContent = q ? `全库 291 色内匹配 ${items.length} 色` : (scope==='stock' ? `我的豆盒内 ${items.length} 色` : (scope==='all' ? `全部色库 ${items.length} 色` : `当前套装内 ${items.length} 色`));
  $('paletteGrid').innerHTML = items.map(({p,i})=>`<button class="pal-item ${i===state.brushColor?'active':''}" data-idx="${i}" title="${p.id} ${p.name} · ${p.hex}"><span class="pal-dot" style="background:${p.hex}"></span><span class="pal-code">${p.id}</span></button>`).join('');
}
$('paletteGrid').addEventListener('click',e=>{
  const b=e.target.closest('.pal-item'); if(!b) return;
  applyPaletteChoice(Number(b.dataset.idx));
});
$('paletteRecommend').addEventListener('click',e=>{
  const b=e.target.closest('[data-recidx]'); if(!b) return;
  applyPaletteChoice(Number(b.dataset.recidx));
});
$('paletteSearch').addEventListener('input',e=>renderPaletteGrid(e.target.value));
document.querySelectorAll('[data-pscope]').forEach(b=>b.addEventListener('click',()=>{
  paletteScope=b.dataset.pscope; $('paletteSearch').value='';
  document.querySelectorAll('[data-pscope]').forEach(x=>x.classList.toggle('active',x===b));
  renderPaletteGrid('');
}));
document.querySelectorAll('[data-pser]').forEach(b=>b.addEventListener('click',()=>{
  paletteSeries=b.dataset.pser; $('paletteSearch').value='';
  document.querySelectorAll('[data-pser]').forEach(x=>x.classList.toggle('active',x===b));
  renderPaletteGrid('');
}));
$('openPaletteBtn').addEventListener('click',()=>openPaletteModal('brush'));

// 背景色吸取
let pendingBgColor = null;
$('pickBgBtn').addEventListener('click',()=>{
  pendingBgColor = state.bgColor.slice();
  const c=$('bgPickCanvas'), src=state.sourceCanvas;
  const maxW=440, maxH=320, sc=Math.min(maxW/src.width,maxH/src.height);
  c.width=Math.round(src.width*sc); c.height=Math.round(src.height*sc);
  c.getContext('2d').drawImage(src,0,0,c.width,c.height);
  $('bgModalSwatch').style.background=rgbToHex(...pendingBgColor);
  $('bgModalHex').textContent='点击上方原图选择颜色';
  $('bgModal').classList.add('show');
});
$('bgPickCanvas').addEventListener('click',e=>{
  const c=$('bgPickCanvas'), r=c.getBoundingClientRect();
  const x=Math.floor((e.clientX-r.left)/r.width*state.sourceCanvas.width);
  const y=Math.floor((e.clientY-r.top)/r.height*state.sourceCanvas.height);
  const sx=Math.max(0,Math.min(state.sourceCanvas.width-6,x-3)), sy=Math.max(0,Math.min(state.sourceCanvas.height-6,y-3));
  const data=state.sourceCanvas.getContext('2d').getImageData(sx,sy,6,6).data;
  let rr=0,gg=0,bb=0,n=0;
  for(let i=0;i<data.length;i+=4){rr+=data[i];gg+=data[i+1];bb+=data[i+2];n++;}
  pendingBgColor=[rr/n,gg/n,bb/n].map(Math.round);
  const hex=rgbToHex(...pendingBgColor);
  $('bgModalSwatch').style.background=hex; $('bgModalHex').textContent='已选背景色 '+hex;
});
$('bgApplyBtn').addEventListener('click',()=>{
  if(pendingBgColor){ state.bgColor=pendingBgColor; state.removeBg=true; updateBgUI(); syncInputsFromState(); generatePattern(); }
  $('bgModal').classList.remove('show');
});

// 帮助与通用关闭
$('helpBtn').addEventListener('click',()=>$('helpModal').classList.add('show'));
document.querySelectorAll('[data-close-modal]').forEach(b=>b.addEventListener('click',e=>e.target.closest('.modal-backdrop').classList.remove('show')));
document.querySelectorAll('.modal-backdrop').forEach(m=>m.addEventListener('click',e=>{ if(e.target===m) m.classList.remove('show'); }));
window.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){ e.preventDefault(); e.shiftKey?doRedo():doUndo(); }
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){ e.preventDefault(); doRedo(); }
  if(e.target.tagName==='INPUT'||e.target.tagName==='SELECT') return;
  if(e.key==='Escape'){ document.querySelectorAll('.modal-backdrop.show').forEach(m=>m.classList.remove('show')); if(state.highlightIdx!==null){state.highlightIdx=null;renderMaterials();drawBoard();} }
  if(e.key.toLowerCase()==='f') fitView();
  if(e.key==='+'||e.key==='=') zoomAt(cssW/2,cssH/2,1.2);
  if(e.key==='-') zoomAt(cssW/2,cssH/2,1/1.2);
});

/* =========================================================
 * 9. 高清导出（PNG 带色卡清单 / CSV / JSON 工程）
 * ========================================================= */
let exportScaleFactor = 1;
function renderExportToCanvas(c, forPreview=false){
  refreshSymbolLookup();
  const W=state.width, H=state.height;
  const cell = forPreview ? Math.min(30, Math.max(14, Math.floor(560/Math.max(W,H)))) : Number($('expCell').value);
  const styleMode = forPreview ? 'flat' : $('expStyle').value;
  const labelMode = forPreview ? 'code' : $('expLabel').value;
  const showLegend = forPreview ? true : $('expLegendSwitch').checked;
  const title = (forPreview ? state.sourceName+' · 拼豆图纸' : ($('expTitle').value.trim()||'拼豆图纸'));

  const {arr,total} = getUsedStats();
  const legendCols = W>=64 ? 4 : (W>=36 ? 3 : 2);
  const legendRows = Math.ceil(arr.length/legendCols);
  const margin = 56;
  const rulerPad = 34;
  const headerH = 108;
  const legendItemH = 44;
  const legendH = showLegend ? (70 + legendRows*legendItemH + 20) : 30;
  const legendBoxW = Math.max(W*cell + rulerPad*2, legendCols*235 + margin*2);

  c.width = legendBoxW;
  c.height = headerH + H*cell + rulerPad + legendH + 54;
  const g=c.getContext('2d');
  g.fillStyle='#FFFFFF'; g.fillRect(0,0,c.width,c.height);

  // 顶栏装饰条与标题
  const grd=g.createLinearGradient(0,0,c.width,0); grd.addColorStop(0,'#E65B3E'); grd.addColorStop(.5,'#F0B23E'); grd.addColorStop(1,'#2A7B6C');
  g.fillStyle=grd; g.fillRect(0,0,c.width,8);
  g.fillStyle='#222723'; g.font='800 30px "Noto Sans SC",sans-serif'; g.textAlign='left'; g.textBaseline='alphabetic';
  g.fillText(title, margin, 58);
  g.fillStyle='#7A807A'; g.font='500 16px "Noto Sans SC",sans-serif';
  g.fillText(`尺寸 ${W} × ${H} 豆   ·   共 ${total.toLocaleString()} 颗   ·   用色 ${arr.length} 色   ·   橙色虚线为 ${state.boardSize}×${state.boardSize} 底板分界`, margin, 86);
  g.textAlign='right'; g.fillStyle='#222723'; g.font='700 16px "Space Grotesk",sans-serif';
  g.fillText('豆格 BEAD STUDIO', c.width-margin, 58);

  const gx = Math.round((c.width - W*cell)/2);
  const gy = headerH + rulerPad;

  g.fillStyle='#FAF8F2'; g.fillRect(gx,gy,W*cell,H*cell);
  // 单元格
  for(let y=0;y<H;y++){
    for(let x=0;x<W;x++){
      const idx=state.grid[y*W+x];
      if(idx<0) continue;
      const px=gx+x*cell, py=gy+y*cell;
      if(styleMode==='bead') g.drawImage(beadSprites[idx],px,py,cell,cell);
      else { g.fillStyle=PALETTE[idx].hex; g.fillRect(px,py,cell,cell); }
      if(labelMode!=='none' && cell>=18){
        const p=PALETTE[idx];
        g.fillStyle=p.lum>0.58?'rgba(25,25,25,0.80)':'rgba(255,255,255,0.92)';
        const txt = labelMode==='code' ? p.id : (symbolLookup.get(idx)||'•');
        const ratio = labelMode==='code' ? (txt.length<=2?0.58:0.44) : 0.44;
        g.font=`700 ${Math.round(cell*ratio)}px "Space Grotesk","Arial Narrow","Noto Sans SC",sans-serif`;
        g.textAlign='center'; g.textBaseline='middle';
        g.fillText(txt,px+cell/2,py+cell/2+1);
      }
    }
  }
  // 网格
  if(cell>=10){
    g.strokeStyle='rgba(40,40,40,0.16)'; g.lineWidth=1;
    g.beginPath();
    for(let x=0;x<=W;x++){ g.moveTo(gx+x*cell,gy); g.lineTo(gx+x*cell,gy+H*cell); }
    for(let y=0;y<=H;y++){ g.moveTo(gx,gy+y*cell); g.lineTo(gx+W*cell,gy+y*cell); }
    g.stroke();
  }
  // 坐标标尺
  g.fillStyle='#666B66'; g.font='600 11px "Space Grotesk",sans-serif'; g.textAlign='center'; g.textBaseline='middle';
  for(let x=0;x<W;x+=5) g.fillText(String(x+1), gx+(x+0.5)*cell, gy-16);
  g.textAlign='right';
  for(let y=0;y<H;y+=5) g.fillText(String(y+1), gx-10, gy+(y+0.5)*cell);
  // 底板线
  g.save(); g.strokeStyle='#E65B3E'; g.lineWidth=2.4; g.setLineDash([8,6]);
  g.beginPath();
  for(let x=state.boardSize;x<W;x+=state.boardSize){ g.moveTo(gx+x*cell,gy); g.lineTo(gx+x*cell,gy+H*cell); }
  for(let y=state.boardSize;y<H;y+=state.boardSize){ g.moveTo(gx,gy+y*cell); g.lineTo(gx+W*cell,gy+y*cell); }
  g.stroke(); g.restore();

  // 底部色卡清单
  if(showLegend){
    const ly = gy + H*cell + rulerPad + 24;
    g.fillStyle='#222723'; g.fillRect(gx,ly-26,c.width-gx*2>0?c.width-gx*2:W*cell,2);
    g.textAlign='left'; g.textBaseline='alphabetic'; g.fillStyle='#222723'; g.font='700 20px "Noto Sans SC",sans-serif';
    g.fillText('色号与用量清单（按用量从高到低）', gx, ly+4);
    const itemW = (c.width - gx*2)/legendCols;
    arr.forEach((it,i)=>{
      const col=i%legendCols, row=Math.floor(i/legendCols);
      const x=gx+col*itemW, y=ly+30+row*legendItemH;
      const p=PALETTE[it.idx];
      g.fillStyle=p.hex; g.beginPath(); g.arc(x+18,y+4,15,0,Math.PI*2); g.fill();
      g.strokeStyle='rgba(0,0,0,0.12)'; g.lineWidth=1; g.stroke();
      g.fillStyle='#FFFFFF'; g.beginPath(); g.arc(x+18,y+4,4.5,0,Math.PI*2); g.fill();
      g.fillStyle='#222723'; g.font='700 15px "Space Grotesk","Noto Sans SC",sans-serif';
      const symTxt = labelMode==='symbol' ? ` [${symbolLookup.get(it.idx)}]` : '';
      g.fillText(`${p.id}${symTxt} ${p.name}`, x+42, y+2);
      g.fillStyle='#7A807A'; g.font='500 13px "Noto Sans SC",sans-serif';
      g.fillText(`数量：${it.count} 颗  (${total?(it.count/total*100).toFixed(1):0}%)`, x+42, y+21);
    });
  }
  g.textAlign='center'; g.fillStyle='#9A9E9A'; g.font='400 13px "Noto Sans SC",sans-serif';
  g.fillText('由 豆格 BeadStudio 本地生成 · 打印前请核对色卡编号 · 拼图愉快', c.width/2, c.height-20);
  return c;
}

function openExportModal(){
  renderExportToCanvas($('exportPreviewCanvas'), true);
  $('exportModal').classList.add('show');
}
['expTitle','expStyle','expCell','expLabel'].forEach(id=>$(id).addEventListener('change',()=>renderExportToCanvas($('exportPreviewCanvas'),true)));
$('expTitle').addEventListener('input',()=>renderExportToCanvas($('exportPreviewCanvas'),true));
$('expLegendSwitch').addEventListener('click',()=>{ $('expLegendSwitch').classList.toggle('on'); });

$('openExportBtn').addEventListener('click',openExportModal);
$('exportPngBtn').addEventListener('click',openExportModal);

function downloadBlob(blob, filename){
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a'); a.href=url; a.download=filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),4000);
}
$('downloadPngBtn').addEventListener('click',()=>{
  toast('正在渲染高清图纸…');
  setTimeout(()=>{
    try{
      const tmp=document.createElement('canvas');
      renderExportToCanvas(tmp,false);
      tmp.toBlob(b=>{
        if(b) downloadBlob(b, `${state.sourceName}_${state.width}x${state.height}_拼豆图纸.png`);
        toast('高清 PNG 图纸已导出');
      },'image/png');
    }catch(err){ toast('导出失败，请降低单格清晰度重试'); }
  },60);
});

function exportCSV(){
  const csv=buildCSVText();
  downloadBlob(new Blob([csv],{type:'text/csv;charset=utf-8'}),`${state.sourceName}_拼豆材料清单.csv`);
  toast('材料清单 CSV 已导出，可用 Excel 打开');
}
$('exportCsvBtn').addEventListener('click',exportCSV);
$('downloadCsvBtn2').addEventListener('click',exportCSV);

function saveProject(){
  // 缩略嵌入原图，便于恢复后继续按参数重算
  const src=state.sourceCanvas;
  const c=document.createElement('canvas');
  const sc=Math.min(1,720/Math.max(src.width,src.height));
  c.width=Math.round(src.width*sc); c.height=Math.round(src.height*sc);
  c.getContext('2d').drawImage(src,0,0,c.width,c.height);
  const data={
    app:'BeadStudio', version:1, sourceName:state.sourceName,
    width:state.width, height:state.height, kitSize:state.kitSize, maxColors:state.maxColors,
    beadSizeMm:state.beadSizeMm, boardSize:state.boardSize, colorStyle:state.colorStyle,
    grid:state.grid, sourceImage:c.toDataURL('image/jpeg',0.86)
  };
  downloadBlob(new Blob([JSON.stringify(data)],{type:'application/json'}),`${state.sourceName}_豆格工程.json`);
  toast('工程文件已保存，之后可直接在「导入图片」中打开');
}
$('downloadProjectBtn').addEventListener('click',saveProject);

/* =========================================================
 * 10. 移动端底部切换与提示
 * ========================================================= */
function closeMobileSheets(){
  $('leftSidebar').classList.remove('mobile-open');
  $('rightSidebar').classList.remove('mobile-open');
  document.querySelectorAll('.mobile-nav button').forEach(b=>b.classList.toggle('active',b.dataset.mtab==='work'));
}
document.querySelectorAll('.mobile-nav button').forEach(b=>b.addEventListener('click',()=>{
  const t=b.dataset.mtab;
  if(t==='work'){ closeMobileSheets(); fitView(); return; }
  if(t==='export'){ closeMobileSheets(); openExportModal(); return; }
  const isLeft = t==='params';
  $('leftSidebar').classList.toggle('mobile-open',isLeft);
  $('rightSidebar').classList.toggle('mobile-open',!isLeft);
  document.querySelectorAll('.mobile-nav button').forEach(nb=>nb.classList.toggle('active',nb===b));
}));
document.querySelectorAll('[data-close-sheet]').forEach(b=>b.addEventListener('click',closeMobileSheets));

let toastTimer=null, toastHideTimer=null;
function toast(msg){
  clearTimeout(toastTimer);
  clearTimeout(toastHideTimer);
  const wrap=$('toastWrap');
  wrap.innerHTML='';
  const el=document.createElement('div'); el.className='toast'; el.innerHTML='<i></i><span></span>';
  el.querySelector('span').textContent=msg;
  wrap.appendChild(el);
  el.addEventListener('click',()=>{clearTimeout(toastTimer);clearTimeout(toastHideTimer);el.remove();});
  toastTimer=setTimeout(()=>{
    el.style.transition='opacity .3s ease, transform .3s ease';
    el.style.opacity='0';
    el.style.transform='translateY(-8px)';
    toastHideTimer=setTimeout(()=>{ if(el.parentNode) el.remove(); },320);
  },2600);
}

/* ===== 我的豆盒库存管理 ===== */
let tempStock = new Set();
function openStockModal(){
  const initial = state.customStock.size ? [...state.customStock] : PALETTE.map((p,i)=>({p,i})).filter(({p},i)=>getKitIndices(state.kitSize).has(i) && !NO_AUTO_CODES.has(p.id)).map(x=>x.i);
  tempStock = new Set(initial);
  $('stockSearch').value='';
  renderStockGrid();
  $('stockModal').classList.add('show');
}
function renderStockGrid(){
  const q=$('stockSearch').value.trim().toLowerCase();
  const grid=$('stockGrid'), st=grid.scrollTop;
  const items=PALETTE.map((p,i)=>({p,i})).filter(({p})=>!q||p.id.toLowerCase().includes(q)||p.name.includes(q));
  $('stockCountText').textContent=`已选 ${tempStock.size} 色`;
  grid.innerHTML=items.map(({p,i})=>`<button class="pal-item stock-item ${tempStock.has(i)?'checked':''}" data-sidx="${i}" title="${p.id} ${p.name}"><span class="stock-check">✓</span><span class="pal-dot" style="background:${p.hex}"></span><span class="pal-code">${p.id}</span></button>`).join('');
  grid.scrollTop=st;
}
$('openStockBtn').addEventListener('click',openStockModal);
$('stockSearch').addEventListener('input',renderStockGrid);
$('stockGrid').addEventListener('click',e=>{
  const b=e.target.closest('[data-sidx]'); if(!b) return;
  const i=Number(b.dataset.sidx);
  if(tempStock.has(i)) tempStock.delete(i); else tempStock.add(i);
  renderStockGrid();
});
document.querySelectorAll('[data-stockquick]').forEach(b=>b.addEventListener('click',()=>{
  const k=b.dataset.stockquick;
  tempStock.clear();
  if(k!=='clear'){ const pool=getKitIndices(k==='kit'?state.kitSize:Number(k)); pool.forEach(i=>tempStock.add(i)); }
  renderStockGrid();
}));
function saveStockStorage(){
  try{ localStorage.setItem('beadstudio_stock_v1', JSON.stringify({enabled:state.useCustomStock, codes:[...state.customStock]})); }catch(e){}
}
$('stockSaveBtn').addEventListener('click',()=>{
  const cleaned=new Set([...tempStock].filter(i=>!NO_AUTO_CODES.has(PALETTE[i].id)));
  if(!cleaned.size){ toast('请至少勾选 1 个可用色号（H1 为透明豆不计入）'); return; }
  state.customStock=cleaned; state.useCustomStock=true;
  state.maxColors=Math.min(state.maxColors, cleaned.size);
  saveStockStorage(); syncInputsFromState(); generatePattern();
  $('stockModal').classList.remove('show');
  toast(`已保存豆盒库存（${cleaned.size} 色），只用手头有的豆子配色`);
});
$('stockSwitch').addEventListener('click',()=>{
  if(state.useCustomStock){ state.useCustomStock=false; saveStockStorage(); syncInputsFromState(); scheduleGenerate(); toast('已切回标准套装色卡'); }
  else if(state.customStock.size>0){ state.useCustomStock=true; saveStockStorage(); syncInputsFromState(); scheduleGenerate(); toast(`已启用自己的豆盒（${state.customStock.size} 色）`); }
  else openStockModal();
});

/* ===== 拼豆进度打卡 ===== */
let checkAction=true, lastCheckIdx=-1, currentProgressKey='', progressSaveTimer=null;
function computeGridKey(){
  let h=2166136261;
  for(let i=0;i<state.grid.length;i++){ h^=(state.grid[i]+2); h=Math.imul(h,16777619); }
  return state.width+'x'+state.height+'_'+((h>>>0).toString(36));
}
function restoreProgressForGrid(){
  const key=computeGridKey();
  if(key===currentProgressKey) return;
  currentProgressKey=key; state.doneCells=new Set();
  try{
    const obj=JSON.parse(localStorage.getItem('beadstudio_progress_v1')||'null');
    if(obj && obj.key===key && Array.isArray(obj.done)) state.doneCells=new Set(obj.done.filter(i=>i>=0&&i<state.grid.length));
  }catch(e){}
}
function saveProgressSoon(){
  clearTimeout(progressSaveTimer);
  progressSaveTimer=setTimeout(()=>{
    try{ localStorage.setItem('beadstudio_progress_v1', JSON.stringify({key:currentProgressKey, done:[...state.doneCells]})); }catch(e){}
  },300);
}
function applyCheckAt(idx, val){
  if(idx<0 || state.grid[idx]<0) return;
  const has=state.doneCells.has(idx);
  if(val && !has){ state.doneCells.add(idx); state.lastCheckRow=Math.floor(idx/state.width); }
  else if(!val && has){ state.doneCells.delete(idx); state.lastCheckRow=Math.floor(idx/state.width); }
  else return;
  lastCheckIdx=idx;
  saveProgressSoon(); updateCheckUI(); drawBoard();
}
function updateCheckUI(){
  const total=state.grid.filter(v=>v>=0).length;
  let done=0;
  for(const i of state.doneCells) if(state.grid[i]>=0) done++;
  const pct=total?Math.round(done/total*100):0;
  const btn=$('checkModeBtn');
  btn.classList.toggle('check-on',state.checkMode);
  btn.textContent = state.checkMode ? `✓ ${pct}%` : '✓ 打卡';
  $('checkBar').style.display = state.checkMode ? 'flex' : 'none';
  if(state.checkMode){
    $('checkProgressText').textContent = pct+'%';
    $('checkProgressFill').style.width = pct+'%';
    $('checkSubText').textContent = `已拼 ${done} / ${total}`;
    const row = state.lastCheckRow ?? (state.hoverCell>=0 ? Math.floor(state.hoverCell/state.width) : null);
    $('checkRowBtn').textContent = row!==null ? `勾掉第 ${row+1} 行` : '本行勾掉';
  }
}
$('checkModeBtn').addEventListener('click',()=>{
  state.checkMode=!state.checkMode;
  if(state.checkMode){ setTool('pan'); syncBrushUI(); }
  updateCheckUI(); drawBoard();
  toast(state.checkMode ? '打卡模式：点击或滑过已拼好的豆子即可标记，再点取消' : '已退出打卡模式');
});
$('checkResetBtn').addEventListener('click',()=>{ state.doneCells.clear(); saveProgressSoon(); updateCheckUI(); drawBoard(); });
$('checkRowBtn').addEventListener('click',()=>{
  const row = state.lastCheckRow ?? (state.hoverCell>=0 ? Math.floor(state.hoverCell/state.width) : null);
  if(row===null){ toast('请先点一下或滑到你想勾掉的那一行'); return; }
  for(let x=0;x<state.width;x++){ const i=row*state.width+x; if(state.grid[i]>=0) state.doneCells.add(i); }
  saveProgressSoon(); updateCheckUI(); drawBoard();
});
