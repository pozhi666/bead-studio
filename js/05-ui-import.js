/* =========================================================
 * 6. UI 绑定与状态同步
 * ========================================================= */
const $ = id=>document.getElementById(id);
function syncInputsFromState(){
  $('widthInput').value=state.width; $('heightInput').value=state.height; $('widthRange').value=Math.min(120,state.width);
  const autoCount=autoCandidateCount(state.kitSize);
  $('maxColorsRange').max=autoCount;
  $('maxColorsRange').value=Math.min(state.maxColors,autoCount);
  $('maxColorsVal').textContent=state.maxColors>=autoCount ? `整套 ${autoCount} 色` : state.maxColors+' 色';
  document.querySelectorAll('[data-maxc]').forEach(b=>{
    const v=b.dataset.maxc;
    b.classList.toggle('active', v==='all' ? state.maxColors>=autoCount : Number(v)===state.maxColors);
  });
  $('brightRange').value=state.brightness; $('brightVal').textContent=state.brightness;
  $('contrastRange').value=state.contrast; $('contrastVal').textContent=state.contrast;
  $('satRange').value=state.saturation; $('satVal').textContent=state.saturation;
  $('kitSelect').value=String(state.kitSize);
  $('tierLabel').textContent = KIT_LABELS[state.kitSize] || (state.kitSize+' 色');
  document.querySelectorAll('#fitSeg button').forEach(b=>b.classList.toggle('active',b.dataset.fit===state.fitMode));
  document.querySelectorAll('[data-w]').forEach(b=>b.classList.toggle('active',Number(b.dataset.w)===state.width));
  $('lockBtn').classList.toggle('on',state.lockRatio);
  $('lockBtn').innerHTML = `<svg><use href="#i-${state.lockRatio?'lock':'unlock'}"/></svg>`;
  $('ditherSwitch').classList.toggle('on',state.dither);
  $('denoiseSwitch').classList.toggle('on',state.denoise);
  if($('sharpVoteSwitch')) $('sharpVoteSwitch').classList.toggle('on',state.sharpVote);
  document.querySelectorAll('#colorStyleSeg button').forEach(b=>b.classList.toggle('active',b.dataset.cstyle===state.colorStyle));
  $('maxColorsLabel').textContent = state.colorStyle==='auto' ? '色数上限（自适应在此范围内增减）' : (state.colorStyle==='clean' ? '指定用色数量（目标色数）' : '颜色数量上限');
  if(state.colorStyle!=='auto') $('cstyleHint').textContent = state.colorStyle==='clean' ? '严格按上方色数聚类出图，适合手动锁定 2~3 色' : '保留更多明暗渐变，适合复杂风景人像';
  $('stockSwitch').classList.toggle('on',state.useCustomStock && state.customStock.size>0);
  $('stockSubLabel').textContent = (state.useCustomStock && state.customStock.size>0) ? `已启用 · 手头 ${state.customStock.size} 色（点击右侧可切换）` : `库存记录 ${state.customStock.size} 色 · 点下方按钮勾选`;
  $('bgSwitch').classList.toggle('on',state.removeBg);
  $('bgExtra').style.display = state.removeBg ? 'block' : 'none';
  $('bgTolRange').value=state.bgTolerance; $('bgTolVal').textContent=state.bgTolerance;
  $('boardSwitch').classList.toggle('on',state.showBoards);
  $('boardSwitchLabel').textContent = `显示底板分隔线（${state.boardSize}×${state.boardSize}）`;
  document.querySelectorAll('[data-bsize]').forEach(b=>b.classList.toggle('active',Number(b.dataset.bsize)===state.boardSize));
  document.querySelectorAll('[data-mm]').forEach(b=>b.classList.toggle('active',Number(b.dataset.mm)===state.beadSizeMm));
  $('symSwitch').classList.toggle('on',state.symmetry);
  $('rulerSwitch').classList.toggle('on',state.showRulers);
  $('gridToggleBtn').classList.toggle('active',state.showGrid);
  document.querySelectorAll('#viewSeg button').forEach(b=>b.classList.toggle('active',b.dataset.view===state.viewMode));
  document.querySelectorAll('#labelSeg button').forEach(b=>b.classList.toggle('active',b.dataset.label===state.labelMode));
  syncBrushUI();
}

function updateBgUI(){
  const hex=rgbToHex(state.bgColor[0],state.bgColor[1],state.bgColor[2]);
  $('bgSwatch').style.background=hex; $('bgHexText').textContent='背景色 '+hex;
  $('bgModalSwatch').style.background=hex; $('bgModalHex').textContent='当前背景色 '+hex;
}
function syncBrushUI(){
  const p=PALETTE[state.brushColor];
  $('brushDot').style.background=p.hex;
  $('brushColorCode').textContent=p.id;
}

function setWidthAndAutoH(w){
  w=Math.max(8,Math.min(150,Math.round(w)||8));
  state.width=w;
  if(state.lockRatio && state.sourceCanvas){
    state.height=Math.max(8,Math.min(180,Math.round(w*state.sourceCanvas.height/state.sourceCanvas.width)));
  }
  syncInputsFromState();
  scheduleGenerate();
}

function setTool(t){
  state.tool=t;
  document.querySelectorAll('.dock-tool').forEach(b=>b.classList.toggle('active',b.dataset.tool===t));
  canvas.className = t==='pan' ? 'cursor-grab' : 'cursor-cross';
}

document.querySelectorAll('.dock-tool').forEach(b=>b.addEventListener('click',()=>setTool(b.dataset.tool)));
$('highlightBanner').addEventListener('click',()=>{state.highlightIdx=null;renderMaterials();drawBoard();});
$('clearHighlightBtn').addEventListener('click',()=>{state.highlightIdx=null;renderMaterials();drawBoard();});
$('colorSearch').addEventListener('input',e=>{state.searchColor=e.target.value;renderMaterials();});
$('seriesFilter').addEventListener('change',e=>{state.seriesFilter=e.target.value;renderMaterials();});

// 尺寸控件
$('widthRange').addEventListener('input',e=>setWidthAndAutoH(Number(e.target.value)));
$('widthInput').addEventListener('change',e=>setWidthAndAutoH(Number(e.target.value)));
$('heightInput').addEventListener('change',e=>{
  state.height=Math.max(8,Math.min(180,Math.round(Number(e.target.value))||8));
  state.lockRatio=false; syncInputsFromState(); scheduleGenerate();
});
$('lockBtn').addEventListener('click',()=>{
  state.lockRatio=!state.lockRatio;
  if(state.lockRatio && state.sourceCanvas){
    state.height=Math.max(8,Math.min(180,Math.round(state.width*state.sourceCanvas.height/state.sourceCanvas.width)));
  }
  syncInputsFromState(); scheduleGenerate();
});
$('resetSizeBtn').addEventListener('click',()=>{
  state.lockRatio=true; setWidthAndAutoH(state.width);
});
document.querySelectorAll('[data-w]').forEach(b=>b.addEventListener('click',()=>setWidthAndAutoH(Number(b.dataset.w))));
$('kitSelect').addEventListener('change',e=>{
  state.kitSize=Number(e.target.value);
  const autoCount=autoCandidateCount(state.kitSize);
  if(state.maxColors>autoCount) state.maxColors=autoCount;
  syncInputsFromState(); scheduleGenerate();
});
document.querySelectorAll('[data-maxc]').forEach(b=>b.addEventListener('click',()=>{
  const autoCount=autoCandidateCount(state.kitSize);
  const val = b.dataset.maxc==='all' ? autoCount : Math.min(Number(b.dataset.maxc), autoCount);
  state.maxColors = val;
  // 点 2 色 / 3 色快捷键时自动切到「指定色数」，确保精准锁定而不是被自适应合并
  if(val<=8 && state.colorStyle==='auto'){ state.colorStyle='clean'; toast(`已切到「指定色数」并锁定 ${val} 色`); }
  syncInputsFromState(); scheduleGenerate();
}));
document.querySelectorAll('#fitSeg button').forEach(b=>b.addEventListener('click',()=>{
  state.fitMode=b.dataset.fit; syncInputsFromState(); scheduleGenerate();
}));
$('maxColorsRange').addEventListener('input',e=>{state.maxColors=Number(e.target.value);syncInputsFromState();scheduleGenerate();});
$('ditherSwitch').addEventListener('click',()=>{state.dither=!state.dither;syncInputsFromState();scheduleGenerate();});
$('denoiseSwitch').addEventListener('click',()=>{state.denoise=!state.denoise;syncInputsFromState();scheduleGenerate();});
$('sharpVoteSwitch').addEventListener('click',()=>{state.sharpVote=!state.sharpVote;syncInputsFromState();scheduleGenerate();});
document.querySelectorAll('#colorStyleSeg button').forEach(b=>b.addEventListener('click',()=>{
  state.colorStyle=b.dataset.cstyle;
  if(state.colorStyle!=='photo') state.dither=false;
  syncInputsFromState(); generatePattern();
}));

[['brightRange','brightness','brightVal'],['contrastRange','contrast','contrastVal'],['satRange','saturation','satVal']].forEach(([id,key,vid])=>{
  $(id).addEventListener('input',e=>{state[key]=Number(e.target.value);$(vid).textContent=state[key];scheduleGenerate();});
});
$('resetAdjustBtn').addEventListener('click',()=>{
  state.brightness=0;state.contrast=0;state.saturation=0;state.fitMode='cover';
  syncInputsFromState(); scheduleGenerate();
});
$('bgSwitch').addEventListener('click',()=>{state.removeBg=!state.removeBg;syncInputsFromState();scheduleGenerate();});
$('bgTolRange').addEventListener('input',e=>{state.bgTolerance=Number(e.target.value);$('bgTolVal').textContent=state.bgTolerance;scheduleGenerate();});
$('boardSwitch').addEventListener('click',()=>{state.showBoards=!state.showBoards;syncInputsFromState();drawBoard();});
document.querySelectorAll('#boardSizeSeg button').forEach(b=>b.addEventListener('click',()=>{
  state.boardSize=Number(b.dataset.bsize); state.showBoards=true;
  syncInputsFromState(); renderMaterials(); drawBoard();
}));
document.querySelectorAll('#beadSizeSeg button').forEach(b=>b.addEventListener('click',()=>{
  state.beadSizeMm=Number(b.dataset.mm); syncInputsFromState(); renderMaterials();
}));
$('symSwitch').addEventListener('click',()=>{ state.symmetry=!state.symmetry; syncInputsFromState(); drawBoard(); });
$('sharpViewBtn').addEventListener('click',()=>{
  const ns=Math.max(26,view.scale*1.6);
  const cx=cssW/2, cy=cssH/2;
  zoomAt(cx,cy,ns/view.scale);
  state.labelMode='code'; syncInputsFromState(); drawBoard();
  toast('已放大到清晰读码视图，拖动画布可逐格核对');
});
$('rulerSwitch').addEventListener('click',()=>{state.showRulers=!state.showRulers;syncInputsFromState();fitView();});
$('gridToggleBtn').addEventListener('click',()=>{state.showGrid=!state.showGrid;syncInputsFromState();drawBoard();});

document.querySelectorAll('#viewSeg button').forEach(b=>b.addEventListener('click',()=>{
  state.viewMode=b.dataset.view;
  // 圆豆预览默认纯净无字，平面图纸自动带色号与底板线，方便对照拼豆
  if(state.viewMode==='flat'){ state.labelMode='code'; state.showBoards=true; }
  else if(state.viewMode==='bead'){ state.labelMode='none'; }
  syncInputsFromState(); drawBoard();
}));
document.querySelectorAll('#labelSeg button').forEach(b=>b.addEventListener('click',()=>{
  state.labelMode=b.dataset.label; syncInputsFromState(); renderMaterials(); drawBoard();
}));
$('undoBtn').addEventListener('click',doUndo); $('redoBtn').addEventListener('click',doRedo);
$('fitViewBtn').addEventListener('click',fitView);
$('zoomResetBtn').addEventListener('click',fitView);
$('zoomInBtn').addEventListener('click',()=>zoomAt(cssW/2,cssH/2,1.25));
$('zoomOutBtn').addEventListener('click',()=>zoomAt(cssW/2,cssH/2,1/1.25));

// 示例切换
document.querySelectorAll('.sample-btn').forEach(b=>b.addEventListener('click',()=>loadSample(Number(b.dataset.sample))));

/* =========================================================
 * 7. 文件导入、拖拽、粘贴
 * ========================================================= */
function triggerUpload(){ $('fileInput').click(); }
$('uploadBtn').addEventListener('click',triggerUpload);
$('dropMini').addEventListener('click',triggerUpload);

function handleFile(file){
  if(!file) return;
  if(file.name.endsWith('.json') || file.type==='application/json'){
    const reader=new FileReader();
    reader.onload=()=>{
      try{
        const obj=JSON.parse(reader.result);
        if(!obj || !Array.isArray(obj.grid) || !obj.width || !obj.height) throw new Error('bad');
        const restore=()=>{
          state.width=obj.width; state.height=obj.height; state.lockRatio=false;
          state.grid=obj.grid.map(v=>Number.isInteger(v)?v:-1);
          if(typeof obj.kitSize==='number') state.kitSize=obj.kitSize; if(typeof obj.maxColors==='number') state.maxColors=obj.maxColors;
          if(typeof obj.beadSizeMm==='number') state.beadSizeMm=obj.beadSizeMm; if(typeof obj.boardSize==='number') state.boardSize=obj.boardSize;
          if(obj.colorStyle) state.colorStyle=obj.colorStyle;
          state.activeSample=-1;
          undoStack.length=0; redoStack.length=0;
          syncInputsFromState(); drawSourceThumb(); renderMaterials();
          requestAnimationFrame(()=>fitView());
          toast('工程已恢复，可继续编辑');
        };
        if(obj.sourceImage){
          const img=new Image();
          img.onload=()=>{
            const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
            c.getContext('2d').drawImage(img,0,0);
            state.sourceCanvas=c; state.sourceName=obj.sourceName||'已导入工程'; state.sourceSub='工程备份';
            restore();
          };
          img.src=obj.sourceImage;
        } else restore();
      }catch(err){ toast('工程文件格式无法识别'); }
    };
    reader.readAsText(file);
    return;
  }
  if(!file.type.startsWith('image/')){
    toast('请选择图片文件（JPG / PNG / WEBP）'); return;
  }
  const url=URL.createObjectURL(file);
  const img=new Image();
  img.onload=()=>{
    const maxSide=1100;
    const sc=Math.min(1,maxSide/Math.max(img.width,img.height));
    const c=document.createElement('canvas');
    c.width=Math.round(img.width*sc); c.height=Math.round(img.height*sc);
    c.getContext('2d').drawImage(img,0,0,c.width,c.height);
    URL.revokeObjectURL(url);
    const cleanName=(file.name||'图片').replace(/\.[^.]+$/,'');
    // 默认宽度对高分辨率照片给 64，小图标给 48
    state.width = state.width || 48;
    setSourceCanvas(c, cleanName, '本地上传', -1);
    toast('图片已导入，拼豆图纸已生成');
  };
  img.onerror=()=>{ URL.revokeObjectURL(url); toast('图片读取失败，请换一张试试'); };
  img.src=url;
}
$('fileInput').addEventListener('change',e=>{ handleFile(e.target.files[0]); e.target.value=''; });

let dragCounter=0;
window.addEventListener('dragenter',e=>{ e.preventDefault(); dragCounter++; $('dropOverlay').classList.add('show'); $('dropMini').classList.add('drag'); });
window.addEventListener('dragover',e=>{ e.preventDefault(); });
window.addEventListener('dragleave',e=>{ e.preventDefault(); dragCounter=Math.max(0,dragCounter-1); if(!dragCounter){ $('dropOverlay').classList.remove('show'); $('dropMini').classList.remove('drag'); } });
window.addEventListener('drop',e=>{
  e.preventDefault(); dragCounter=0;
  $('dropOverlay').classList.remove('show'); $('dropMini').classList.remove('drag');
  if(e.dataTransfer && e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
});
window.addEventListener('paste',e=>{
  if(e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA') return;
  const items=e.clipboardData && e.clipboardData.items;
  if(!items) return;
  for(const it of items){ if(it.type.startsWith('image/')){ handleFile(it.getAsFile()); break; } }
});
