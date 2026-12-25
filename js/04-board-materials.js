/* =========================================================
 * 4. 画布绘制、平移缩放、触摸捏合、修豆
 * ========================================================= */
const canvas = document.getElementById('beadCanvas');
const ctx = canvas.getContext('2d');
const workspace = document.getElementById('workspace');
let cssW = 800, cssH = 600, dpr = window.devicePixelRatio||1;

function resizeCanvas(){
  const r = workspace.getBoundingClientRect();
  cssW = Math.max(100, r.width); cssH = Math.max(100, r.height);
  dpr = window.devicePixelRatio||1;
  canvas.width = Math.round(cssW*dpr); canvas.height = Math.round(cssH*dpr);
  drawBoard();
}
new ResizeObserver(()=>resizeCanvas()).observe(workspace);

function fitView(){
  if(!state.grid.length) return;
  // 根据顶部工具栏实际占位留白（手机端常为两行），再给标尺预留空间，避免标尺被遮或出界
  const wsRect = workspace.getBoundingClientRect();
  const topBar = document.querySelector('.ws-top');
  let topPad = 76;
  if(topBar && topBar.getBoundingClientRect().height>0){
    topPad = (topBar.getBoundingClientRect().bottom - wsRect.top) + (state.showRulers ? 34 : 14);
  }
  const sidePad = state.showRulers ? (cssW<640 ? 30 : 44) : (cssW<640 ? 18 : 48);
  const bottomPad = cssW < 640 ? 86 : 100;
  const availW = Math.max(120, cssW - sidePad*2);
  const availH = Math.max(120, cssH - topPad - bottomPad);
  view.scale = Math.max(2, Math.min(38, Math.min(availW/state.width, availH/state.height)));
  view.x = sidePad + (availW - state.width*view.scale)/2;
  view.y = topPad + (availH - state.height*view.scale)/2;
  updateZoomLabel();
  drawBoard();
}

function updateZoomLabel(){
  // 以适配图为例的相对倍率更直观：直接用像素/格百分比换算，以 fit 基准=100%
  const base = Math.min((cssW-96)/state.width, (cssH-172)/state.height);
  const pct = Math.round(view.scale / Math.max(2,base) * 100);
  document.getElementById('zoomResetBtn').textContent = pct + '%';
}

function getUsedStats(){
  const map = new Map();
  let total=0;
  for(const v of state.grid){ if(v>=0){ map.set(v,(map.get(v)||0)+1); total++; } }
  const arr = [...map.entries()].map(([idx,count])=>({idx,count})).sort((a,b)=>b.count-a.count);
  return {map, arr, total};
}
let symbolLookup = new Map();
function refreshSymbolLookup(){
  symbolLookup = new Map();
  const {arr} = getUsedStats();
  arr.forEach((it,i)=>symbolLookup.set(it.idx, SYMBOLS[i%SYMBOLS.length]));
}

function drawBoard(){
  if(!ctx || !cssW) return;
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.clearRect(0,0,cssW,cssH);
  const W=state.width, H=state.height, s=view.scale, ox=view.x, oy=view.y;
  if(!W||!state.grid.length) return;
  refreshSymbolLookup();

  const gw = W*s, gh = H*s;
  // 纸张底板阴影
  ctx.save();
  ctx.shadowColor='rgba(40,35,25,0.13)'; ctx.shadowBlur=28; ctx.shadowOffsetY=10;
  ctx.fillStyle='#FBF9F4';
  ctx.fillRect(ox-8,oy-8,gw+16,gh+16);
  ctx.restore();
  ctx.fillStyle='#FAF8F2';
  ctx.fillRect(ox,oy,gw,gh);

  const minX = Math.max(0, Math.floor(-ox/s)), maxX = Math.min(W-1, Math.ceil((cssW-ox)/s));
  const minY = Math.max(0, Math.floor(-oy/s)), maxY = Math.min(H-1, Math.ceil((cssH-oy)/s));
  const hl = state.highlightIdx;

  // 绘制豆粒或色块（支持单色高亮，其余自动淡化）
  for(let y=minY;y<=maxY;y++){
    const row=y*W;
    for(let x=minX;x<=maxX;x++){
      const idx=state.grid[row+x];
      const isMatch = (hl===null) || (idx===hl);
      const px=ox+x*s, py=oy+y*s;
      ctx.save();
      if(!isMatch) ctx.globalAlpha=0.13;
      if(idx<0){
        if(s>=8){
          ctx.fillStyle='rgba(140,135,125,0.12)';
          ctx.beginPath(); ctx.arc(px+s/2,py+s/2,Math.max(1.2,s*0.07),0,Math.PI*2); ctx.fill();
        }
      } else if(state.viewMode==='bead' && s>=7){
        ctx.drawImage(beadSprites[idx],px,py,s,s);
      } else if(state.viewMode==='bead'){
        ctx.fillStyle=PALETTE[idx].hex;
        ctx.beginPath(); ctx.arc(px+s/2,py+s/2,s*0.45,0,Math.PI*2); ctx.fill();
      } else {
        ctx.fillStyle=PALETTE[idx].hex;
        ctx.fillRect(px,py,s+0.35,s+0.35);
      }
      ctx.restore();
    }
  }

  // 制作打卡：已拼格子盖半透明层 + 小勾
  if(state.checkMode && state.doneCells.size){
    ctx.fillStyle='rgba(248,246,240,0.66)';
    for(const idx of state.doneCells){
      const x=idx%W, y=(idx/W)|0;
      if(x<minX||x>maxX||y<minY||y>maxY) continue;
      ctx.fillRect(ox+x*s,oy+y*s,s+0.4,s+0.4);
      if(s>=14){
        ctx.strokeStyle='rgba(42,123,108,0.75)'; ctx.lineWidth=Math.max(1.4,s*0.09);
        ctx.beginPath(); ctx.moveTo(ox+x*s+s*0.28,oy+y*s+s*0.52); ctx.lineTo(ox+x*s+s*0.45,oy+y*s+s*0.68); ctx.lineTo(ox+x*s+s*0.73,oy+y*s+s*0.34); ctx.stroke();
      }
    }
  }

  // 网格线
  if(state.showGrid && s>=4.5){
    ctx.strokeStyle = s<8 ? 'rgba(60,55,45,0.12)' : 'rgba(60,55,45,0.24)';
    ctx.lineWidth = s<10 ? 0.6 : 0.9;
    ctx.beginPath();
    for(let x=0;x<=W;x++){
      const px=ox+x*s; if(px<-1||px>cssW+1) continue;
      ctx.moveTo(px,Math.max(0,oy)); ctx.lineTo(px,Math.min(cssH,oy+gh));
    }
    for(let y=0;y<=H;y++){
      const py=oy+y*s; if(py<-1||py>cssH+1) continue;
      ctx.moveTo(Math.max(0,ox),py); ctx.lineTo(Math.min(cssW,ox+gw),py);
    }
    ctx.stroke();
  }

  // 文字标注（绘制在网格线之上；格宽过窄时自动隐藏防止糊成一团，点「读码」可放大查看）
  if(state.labelMode!=='none' && s>=9.5){
    let maxCodeLen=0;
    if(state.labelMode==='code'){
      for(let y=minY;y<=maxY;y++) for(let x=minX;x<=maxX;x++){
        const idx=state.grid[y*W+x]; if(idx>=0) maxCodeLen=Math.max(maxCodeLen,PALETTE[idx].id.length);
      }
    }
    const minS = state.labelMode==='code' ? (maxCodeLen>=3 ? 13.2 : 10.6) : 9.5;
    if(s>=minS){
      ctx.textAlign='center'; ctx.textBaseline='middle';
      for(let y=minY;y<=maxY;y++){
        for(let x=minX;x<=maxX;x++){
          const idx=state.grid[y*W+x];
          if(idx<0) continue;
          const isMatch = (hl===null || idx===hl);
          ctx.globalAlpha = isMatch ? 1 : 0.16;
          const p=PALETTE[idx];
          ctx.fillStyle = p.lum>0.58 ? 'rgba(25,25,25,0.88)' : 'rgba(255,255,255,0.96)';
          const txt = state.labelMode==='code' ? p.id : (symbolLookup.get(idx)||'•');
          const fs = state.labelMode==='code' ? (txt.length<=2 ? s*0.60 : s*0.48) : s*0.48;
          ctx.font = `700 ${fs.toFixed(1)}px "Space Grotesk","Arial Narrow","Noto Sans SC",sans-serif`;
          ctx.save();
          ctx.translate(ox+x*s+s/2, oy+y*s+s/2+0.5);
          ctx.scale(0.86, 1);
          ctx.fillText(txt, 0, 0);
          ctx.restore();
        }
      }
      ctx.globalAlpha=1;
    }
  }

  // 原图对比模式（左侧裁切显示原图）
  if(state.viewMode==='compare' && state.sourceCanvas){
    ctx.save();
    ctx.beginPath(); ctx.rect(ox,oy,gw*state.comparePos,gh); ctx.clip();
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality='high';
    ctx.drawImage(state.sourceCanvas,ox,oy,gw,gh);
    ctx.restore();
    const hx = ox+gw*state.comparePos;
    ctx.strokeStyle='#E65B3E'; ctx.lineWidth=3;
    ctx.beginPath(); ctx.moveTo(hx,oy); ctx.lineTo(hx,oy+gh); ctx.stroke();
    ctx.fillStyle='#E65B3E';
    ctx.beginPath(); ctx.arc(hx,oy+gh/2,17,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle='#fff'; ctx.lineWidth=2.2;
    ctx.beginPath(); ctx.moveTo(hx-5,oy+gh/2-5); ctx.lineTo(hx-9,oy+gh/2); ctx.lineTo(hx-5,oy+gh/2+5);
    ctx.moveTo(hx+5,oy+gh/2-5); ctx.lineTo(hx+9,oy+gh/2); ctx.lineTo(hx+5,oy+gh/2+5); ctx.stroke();
  }

  // 29x29 底板分隔线
  if(state.showBoards){
    ctx.save();
    ctx.strokeStyle='rgba(230,91,62,0.78)'; ctx.lineWidth=1.8; ctx.setLineDash([6,4]);
    ctx.beginPath();
    const bStep=state.boardSize;
    for(let x=bStep;x<W;x+=bStep){ ctx.moveTo(ox+x*s,oy); ctx.lineTo(ox+x*s,oy+gh); }
    for(let y=bStep;y<H;y+=bStep){ ctx.moveTo(ox,oy+y*s); ctx.lineTo(ox+gw,oy+y*s); }
    ctx.stroke();
    ctx.restore();
  }

  // 标尺
  if(state.showRulers && s>=8){
    ctx.font='600 10px "Space Grotesk",sans-serif';
    ctx.fillStyle='#6B716B';
    ctx.textAlign='center'; ctx.textBaseline='middle';
    for(let x=0;x<W;x+=5){
      const px=ox+(x+0.5)*s;
      if(px<20||px>cssW-10) continue;
      ctx.fillText(String(x+1), px, oy-18);
    }
    ctx.textAlign='right';
    const lx = ox - 10;
    if(lx>=12){
      for(let y=0;y<H;y+=5){
        const py=oy+(y+0.5)*s;
        if(py<20||py>cssH-10) continue;
        ctx.fillText(String(y+1), lx, py);
      }
    }
  }

  // 悬停高亮框
  if(state.hoverCell>=0 && state.tool!=='pan' || (state.hoverCell>=0 && state.tool==='pan')){
    const hx=state.hoverCell%W, hy=Math.floor(state.hoverCell/W);
    if(hx>=0&&hx<W&&hy>=0&&hy<H){
      ctx.strokeStyle = state.tool==='paint' ? PALETTE[state.brushColor].hex : '#E65B3E';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(ox+hx*s+1,oy+hy*s+1,s-2,s-2);
      if(state.symmetry){
        const mx=(W-1-hx);
        ctx.save(); ctx.setLineDash([3,3]); ctx.strokeStyle='rgba(42,123,108,0.85)';
        ctx.strokeRect(ox+mx*s+1,oy+hy*s+1,s-2,s-2); ctx.restore();
      }
      if(state.tool==='paint'){
        ctx.globalAlpha=0.5; ctx.fillStyle=PALETTE[state.brushColor].hex;
        ctx.fillRect(ox+hx*s,oy+hy*s,s,s); ctx.globalAlpha=1;
      }
    }
  }

  document.getElementById('wsMeta').textContent = `${W} × ${H} 豆`;
  document.getElementById('compareLabels').classList.toggle('show', state.viewMode==='compare');
}

// 指针交互（支持单指平移/绘制、双指捏合缩放、原图对比分割线拖动）
const pointers = new Map();
let dragMode = null, dragStart = null, lastPinchDist = 0, strokePushed = false;

function screenToCell(cx,cy){
  const r = canvas.getBoundingClientRect();
  const px = cx - r.left, py = cy - r.top;
  const gx = Math.floor((px - view.x)/view.scale), gy = Math.floor((py - view.y)/view.scale);
  if(gx>=0&&gx<state.width&&gy>=0&&gy<state.height) return gy*state.width+gx;
  return -1;
}
function updateInspector(idx){
  const chip = document.getElementById('inspectorChip');
  if(idx<0){ chip.classList.remove('show'); return; }
  const v = state.grid[idx];
  const col = v>=0 ? v : state.brushColor;
  document.getElementById('inspSwatch').style.background = v>=0 ? PALETTE[v].hex : 'transparent';
  document.getElementById('inspTitle').textContent = `第 ${Math.floor(idx/state.width)+1} 行 · 第 ${(idx%state.width)+1} 列`;
  document.getElementById('inspSub').textContent = v>=0 ? `${PALETTE[v].id} ${PALETTE[v].name} · ${PALETTE[v].hex}` : '空白格（无豆）';
  chip.classList.add('show');
}

function applyToolAt(idx){
  if(idx<0) return;
  const W=state.width;
  const col=idx%W, row=Math.floor(idx/W);
  const targets = state.symmetry ? [idx, row*W+(W-1-col)] : [idx];
  if(state.tool==='paint' || state.tool==='erase'){
    const val = state.tool==='paint' ? state.brushColor : -1;
    if(targets.some(t=>state.grid[t]!==val)){
      if(!strokePushed){ pushUndo(); strokePushed=true; }
      targets.forEach(t=>state.grid[t]=val);
      state.highlightIdx=null;
      renderMaterials(); drawBoard();
    }
  } else if(state.tool==='pick'){
    if(state.grid[idx]>=0){
      state.brushColor = state.grid[idx];
      setTool('paint');
      syncBrushUI();
      toast(`已吸取 ${PALETTE[state.brushColor].id} ${PALETTE[state.brushColor].name}`);
    }
  }
}

canvas.addEventListener('pointerdown', e=>{
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  strokePushed=false;
  if(pointers.size===2){
    dragMode='pinch';
    const pts=[...pointers.values()];
    lastPinchDist=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);
    dragStart={x:(pts[0].x+pts[1].x)/2,y:(pts[0].y+pts[1].y)/2};
    return;
  }
  const r=canvas.getBoundingClientRect();
  const px=e.clientX-r.left, py=e.clientY-r.top;
  // 对比模式中线拖动
  if(state.viewMode==='compare'){
    const hx = view.x + state.width*view.scale*state.comparePos;
    if(Math.abs(px-hx)<24 && py>view.y && py<view.y+state.height*view.scale){
      dragMode='compare'; return;
    }
  }
  if(state.checkMode){
    dragMode='check';
    const idx=screenToCell(e.clientX,e.clientY);
    checkAction = idx>=0 ? !state.doneCells.has(idx) : true;
    lastCheckIdx=-1;
    applyCheckAt(idx, checkAction);
  } else if(state.tool==='paint'||state.tool==='erase'||state.tool==='pick'){
    dragMode='tool';
    applyToolAt(screenToCell(e.clientX,e.clientY));
  } else {
    dragMode='pan';
    dragStart={x:e.clientX,y:e.clientY,vx:view.x,vy:view.y,moved:false};
  }
});

canvas.addEventListener('pointermove', e=>{
  if(pointers.has(e.pointerId)) pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  const idx = screenToCell(e.clientX,e.clientY);
  if(idx!==state.hoverCell){ state.hoverCell=idx; if(dragMode!=='pinch') drawBoard(); }
  updateInspector(idx);

  if(dragMode==='pinch' && pointers.size===2){
    const pts=[...pointers.values()];
    const dist=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);
    const mid={x:(pts[0].x+pts[1].x)/2,y:(pts[0].y+pts[1].y)/2};
    if(lastPinchDist>0){
      const factor=dist/lastPinchDist;
      zoomAt(mid.x-canvas.getBoundingClientRect().left, mid.y-canvas.getBoundingClientRect().top, factor);
    }
    lastPinchDist=dist;
    return;
  }
  if(dragMode==='check'){
    applyCheckAt(idx, checkAction);
    return;
  }
  if(dragMode==='compare'){
    const r=canvas.getBoundingClientRect();
    const px=e.clientX-r.left;
    state.comparePos=Math.max(0.02,Math.min(0.98,(px-view.x)/(state.width*view.scale)));
    drawBoard();
  } else if(dragMode==='tool' && e.buttons!==0){
    applyToolAt(idx);
  } else if(dragMode==='pan' && dragStart){
    const dx=e.clientX-dragStart.x, dy=e.clientY-dragStart.y;
    if(Math.hypot(dx,dy)>4) dragStart.moved=true;
    if(dragStart.moved){
      view.x=dragStart.vx+dx; view.y=dragStart.vy+dy;
      drawBoard();
    }
  }
});

function endPointer(e){
  const wasPan = dragMode==='pan' && dragStart && !dragStart.moved;
  pointers.delete(e.pointerId);
  if(pointers.size===0){
    dragMode=null; dragStart=null; strokePushed=false;
  } else if(pointers.size===1){
    dragMode='pan'; lastPinchDist=0;
    const p=[...pointers.values()][0];
    dragStart={x:p.x,y:p.y,vx:view.x,vy:view.y,moved:true};
  }
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('pointerleave', ()=>{ if(!dragMode){ state.hoverCell=-1; updateInspector(-1); drawBoard(); } });

canvas.addEventListener('dblclick', e=>{
  if(state.checkMode) return;
  const idx=screenToCell(e.clientX,e.clientY);
  if(idx>=0) openPaletteModal({cellIndex:idx});
});

canvas.addEventListener('wheel', e=>{
  e.preventDefault();
  const r=canvas.getBoundingClientRect();
  const factor = e.deltaY<0 ? 1.13 : 1/1.13;
  zoomAt(e.clientX-r.left, e.clientY-r.top, factor);
}, {passive:false});

function zoomAt(px,py,factor){
  const ns=Math.max(2.5,Math.min(70,view.scale*factor));
  const real=ns/view.scale;
  view.x = px - (px-view.x)*real;
  view.y = py - (py-view.y)*real;
  view.scale=ns;
  updateZoomLabel(); drawBoard();
}

function pushUndo(){
  undoStack.push(state.grid.slice());
  if(undoStack.length>30) undoStack.shift();
  redoStack.length=0;
  updateUndoButtons();
}
function doUndo(){
  if(!undoStack.length) return;
  redoStack.push(state.grid.slice());
  state.grid = undoStack.pop();
  renderMaterials(); updateUndoButtons(); drawBoard();
}
function doRedo(){
  if(!redoStack.length) return;
  undoStack.push(state.grid.slice());
  state.grid = redoStack.pop();
  renderMaterials(); updateUndoButtons(); drawBoard();
}
function updateUndoButtons(){
  document.getElementById('undoBtn').disabled = !undoStack.length;
  document.getElementById('redoBtn').disabled = !redoStack.length;
}

/* =========================================================
 * 5. 右侧材料清单与渲染
 * ========================================================= */
function renderMaterials(){
  const {arr,total} = getUsedStats();
  document.getElementById('totalBeads').textContent = total.toLocaleString();
  document.getElementById('usedColorCount').textContent = arr.length;
  const bStep=state.boardSize;
  const bw = Math.ceil(state.width/bStep), bh = Math.ceil(state.height/bStep);
  document.getElementById('boardSizeText').textContent = `${bw} × ${bh}`;
  document.getElementById('boardBadgeLabel').textContent = `${bStep}×${bStep} 板`;
  document.getElementById('boardCountSub').textContent = `底板 ${bw}×${bh}`;
  const cmW=(state.width*state.beadSizeMm/10).toFixed(1), cmH=(state.height*state.beadSizeMm/10).toFixed(1);
  document.getElementById('physicalSize').textContent = `成品约 ${cmW} × ${cmH} cm（${state.beadSizeMm}mm 豆）`;
  document.getElementById('timeEstimate').textContent = Math.max(5, Math.round(total/110/5)*5);

  const topForBar = arr.slice(0,16);
  document.getElementById('statBars').innerHTML = topForBar.map(it=>`<span style="flex:${it.count};background:${PALETTE[it.idx].hex}" title="${PALETTE[it.idx].name} ${it.count}颗"></span>`).join('');

  const q = state.searchColor.trim().toLowerCase();
  const sf = state.seriesFilter;
  const filtered = arr.filter(it=>{
    const p=PALETTE[it.idx];
    const seriesOk = sf==='all' ? true : (sf==='ext' ? !/^[A-HM]/.test(p.id) : p.id.startsWith(sf));
    if(!seriesOk) return false;
    if(!q) return true;
    return p.id.toLowerCase().includes(q) || p.name.toLowerCase().includes(q) || p.hex.toLowerCase().includes(q);
  });

  const list = document.getElementById('matList');
  if(!filtered.length){
    list.innerHTML = `<div class="empty-list">${arr.length?'没有匹配的颜色':'当前图纸没有豆子'}</div>`;
    return;
  }
  refreshSymbolLookup();
  const maxCount = arr[0] ? arr[0].count : 1;
  list.innerHTML = filtered.map(it=>{
    const p=PALETTE[it.idx];
    const pct = total ? (it.count/total*100) : 0;
    const textCol = p.lum>0.58 ? '#222' : '#fff';
    const symHtml = state.labelMode==='symbol' ? `<span class="sym" style="color:${textCol};text-shadow:none;background:${p.hex};border-radius:50%">${symbolLookup.get(it.idx)}</span>` : '';
    return `<div class="mat-item ${state.highlightIdx===it.idx?'active':''}" data-pal="${it.idx}" title="点击高亮此颜色在图纸中的位置">
      <div class="bead-swatch" style="background:${p.hex}">${symHtml}</div>
      <div class="mat-info">
        <div class="mat-code">${p.id}<span class="mat-name">${p.name}</span></div>
        <div class="mat-bar"><i style="width:${Math.max(4,it.count/maxCount*100)}%;background:${p.hex}"></i></div>
      </div>
      <div class="mat-right">
        <span class="mat-count">${it.count}</span><span class="mat-pct">${pct.toFixed(1)}%</span>
      </div>
      <div class="mat-tools">
        <button class="brush-mini" data-brush="${it.idx}" title="用此颜色作画笔"><svg><use href="#i-brush"/></svg></button>
        <button class="brush-mini" data-replace="${it.idx}" title="缺豆替换：把全图这个色号统一换成别的色号">⇄</button>
      </div>
    </div>`;
  }).join('');

  document.getElementById('clearHighlightBtn').style.display = state.highlightIdx!==null ? 'inline-block' : 'none';
  const banner = document.getElementById('highlightBanner');
  banner.classList.toggle('show', state.highlightIdx!==null);
  if(state.highlightIdx!==null){
    const p=PALETTE[state.highlightIdx];
    banner.textContent = `正在突出显示 ${p.id} ${p.name} · 点击取消 ✕`;
  }
}

document.getElementById('matList').addEventListener('click', e=>{
  const repBtn = e.target.closest('[data-replace]');
  if(repBtn){
    e.stopPropagation();
    openPaletteModal({replaceFromIdx:Number(repBtn.dataset.replace)});
    return;
  }
  const brushBtn = e.target.closest('[data-brush]');
  if(brushBtn){
    e.stopPropagation();
    state.brushColor = Number(brushBtn.dataset.brush);
    setTool('paint'); syncBrushUI();
    toast(`画笔已设为 ${PALETTE[state.brushColor].id} ${PALETTE[state.brushColor].name}`);
    return;
  }
  const item = e.target.closest('.mat-item');
  if(item){
    const idx=Number(item.dataset.pal);
    state.highlightIdx = state.highlightIdx===idx ? null : idx;
    renderMaterials(); drawBoard();
  }
});
