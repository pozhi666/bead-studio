/* =========================================================
 * 2. 状态与示例插画
 * ========================================================= */
const state = {
  sourceCanvas: null,
  sourceName: '橘猫与花',
  sourceSub: '内置灵感',
  activeSample: 0,
  width: 48,
  height: 48,
  lockRatio: true,
  fitMode: 'cover',
  kitSize: 221,
  maxColors: 32,
  colorStyle: 'auto',
  denoise: true,
  useCustomStock: SAVED_STOCK.enabled,
  customStock: new Set(SAVED_STOCK.list),
  seriesFilter: 'all',
  checkMode: false,
  doneCells: new Set(),
  dither: false,
  sharpVote: true,
  removeBg: false,
  bgTolerance: 30,
  bgColor: [250,248,242],
  brightness: 0,
  contrast: 0,
  saturation: 0,
  viewMode: 'flat',
  labelMode: 'code',
  showGrid: true,
  showBoards: true,
  showRulers: true,
  comparePos: 0.5,
  tool: 'pan',
  beadSizeMm: 2.6,
  boardSize: 29,
  symmetry: false,
  brushColor: PALETTE.findIndex(p=>p.id==='H7'), // 默认画笔 H7 黑色
  highlightIdx: null,
  hoverCell: -1,
  grid: [],
  searchColor: ''
};

const undoStack = [], redoStack = [];
const view = { scale: 16, x: 100, y: 100 };

function drawFlower(ctx,x,y,r,petal,center,petals=6){
  ctx.save(); ctx.translate(x,y);
  ctx.fillStyle=petal;
  for(let i=0;i<petals;i++){
    const a=(Math.PI*2*i)/petals;
    ctx.beginPath(); ctx.arc(Math.cos(a)*r*0.62, Math.sin(a)*r*0.62, r*0.52, 0, Math.PI*2); ctx.fill();
  }
  ctx.fillStyle=center; ctx.beginPath(); ctx.arc(0,0,r*0.42,0,Math.PI*2); ctx.fill();
  ctx.restore();
}

function makeSampleCanvas(type){
  const c = document.createElement('canvas'); c.width=480; c.height=480;
  const g = c.getContext('2d');
  g.lineJoin='round'; g.lineCap='round';
  if(type===0){
    // 橘猫与花
    g.fillStyle='#F5EFE2'; g.fillRect(0,0,480,480);
    g.fillStyle='#DCE9D6'; g.beginPath(); g.arc(240,245,188,0,Math.PI*2); g.fill();
    // 叶子与枝干
    g.strokeStyle='#5E8F6B'; g.lineWidth=7;
    g.beginPath(); g.moveTo(75,420); g.quadraticCurveTo(90,330,135,295); g.stroke();
    g.beginPath(); g.moveTo(395,420); g.quadraticCurveTo(385,340,350,310); g.stroke();
    g.fillStyle='#7CB183';
    [[90,360,-0.6],[105,325,0.5],[382,365,0.6],[365,335,-0.5]].forEach(([x,y,a])=>{
      g.save(); g.translate(x,y); g.rotate(a); g.beginPath(); g.ellipse(0,0,22,11,0,0,Math.PI*2); g.fill(); g.restore();
    });
    const outline='#0E0E10';
    // 猫耳朵
    g.fillStyle='#EE8B3A'; g.strokeStyle=outline; g.lineWidth=14;
    g.beginPath(); g.moveTo(112,196); g.lineTo(98,74); g.quadraticCurveTo(100,56,118,66); g.lineTo(204,124); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(368,196); g.lineTo(382,74); g.quadraticCurveTo(380,56,362,66); g.lineTo(276,124); g.closePath(); g.fill(); g.stroke();
    g.fillStyle='#F3A6A0'; g.lineWidth=0;
    g.beginPath(); g.moveTo(128,170); g.lineTo(120,98); g.lineTo(178,136); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(352,170); g.lineTo(360,98); g.lineTo(302,136); g.closePath(); g.fill();
    // 身体
    g.fillStyle='#EE8B3A'; g.strokeStyle=outline; g.lineWidth=14;
    g.beginPath(); g.ellipse(240,405,118,95,0,0,Math.PI*2); g.fill(); g.stroke();
    g.fillStyle='#FFF4DF'; g.beginPath(); g.ellipse(240,418,68,66,0,0,Math.PI*2); g.fill();
    // 猫头
    g.fillStyle='#EE8B3A'; g.strokeStyle=outline; g.lineWidth=14;
    g.beginPath(); g.ellipse(240,240,146,122,0,0,Math.PI*2); g.fill(); g.stroke();
    // 额头花纹
    g.fillStyle='#D46828'; g.lineWidth=0;
    [[210,128,12,36,-0.15],[240,122,13,40,0],[270,128,12,36,0.15]].forEach(([x,y,rx,ry,rot])=>{
      g.beginPath(); g.ellipse(x,y,rx,ry,rot,0,Math.PI*2); g.fill();
    });
    // 脸颊奶油
    g.fillStyle='#FFF4DF';
    g.beginPath(); g.ellipse(240,282,96,62,0,0,Math.PI*2); g.fill();
    // 腮红
    g.fillStyle='#F59B8E';
    g.beginPath(); g.ellipse(152,260,25,15,0,0,Math.PI*2); g.fill();
    g.beginPath(); g.ellipse(328,260,25,15,0,0,Math.PI*2); g.fill();
    // 眼睛
    g.fillStyle=outline;
    g.beginPath(); g.ellipse(178,222,17,22,0,0,Math.PI*2); g.fill();
    g.beginPath(); g.ellipse(302,222,17,22,0,0,Math.PI*2); g.fill();
    g.fillStyle='#fff';
    g.beginPath(); g.arc(173,214,6,0,Math.PI*2); g.fill();
    g.beginPath(); g.arc(297,214,6,0,Math.PI*2); g.fill();
    // 鼻子嘴胡须
    g.fillStyle='#E56B63';
    g.beginPath(); g.moveTo(226,262); g.lineTo(254,262); g.lineTo(240,278); g.closePath(); g.fill();
    g.strokeStyle=outline; g.lineWidth=6;
    g.beginPath(); g.moveTo(240,278); g.quadraticCurveTo(224,296,210,282); g.moveTo(240,278); g.quadraticCurveTo(256,296,270,282); g.stroke();
    g.lineWidth=5; g.strokeStyle='#5B4636';
    g.beginPath(); g.moveTo(132,276); g.lineTo(86,266); g.moveTo(134,292); g.lineTo(90,298);
    g.moveTo(348,276); g.lineTo(394,266); g.moveTo(346,292); g.lineTo(390,298); g.stroke();
    // 小花
    drawFlower(g,112,342,30,'#FFFFFF','#F2B33D',6);
    drawFlower(g,368,346,28,'#FFF8E7','#F2B33D',6);
    drawFlower(g,84,392,22,'#F9C6CF','#F2B33D',5);
    // 蝴蝶
    g.fillStyle='#F6C445';
    g.beginPath(); g.ellipse(378,88,22,15,-0.5,0,Math.PI*2); g.fill();
    g.beginPath(); g.ellipse(406,76,18,13,0.4,0,Math.PI*2); g.fill();
    g.fillStyle=outline; g.beginPath(); g.ellipse(392,84,4,14,0.5,0,Math.PI*2); g.fill();
  } else if(type===1){
    // 落日海湾
    const bands=[['#464B88',0,72],['#755596',72,134],['#B96386',134,192],['#E97E73',192,244],['#F7B46C',244,300]];
    bands.forEach(([col,y,h])=>{g.fillStyle=col; g.fillRect(0,y,480,h);});
    g.fillStyle='#FFE7A8'; g.beginPath(); g.arc(244,238,86,0,Math.PI*2); g.fill();
    // 远山
    g.fillStyle='#5C4A78';
    g.beginPath(); g.moveTo(0,290); g.lineTo(78,212); g.lineTo(148,258); g.lineTo(216,232); g.lineTo(300,296); g.lineTo(480,296); g.lineTo(480,320); g.lineTo(0,320); g.closePath(); g.fill();
    g.fillStyle='#42395F';
    g.beginPath(); g.moveTo(240,302); g.lineTo(356,226); g.lineTo(422,272); g.lineTo(480,248); g.lineTo(480,322); g.lineTo(240,322); g.closePath(); g.fill();
    // 海面
    g.fillStyle='#2C7988'; g.fillRect(0,300,480,180);
    g.fillStyle='#57A3A5'; g.fillRect(0,316,480,10); g.fillRect(0,352,480,8); g.fillRect(0,412,480,10);
    g.fillStyle='#F5B56E';
    g.fillRect(184,306,120,10); g.fillRect(164,326,160,9); g.fillRect(196,346,96,8); g.fillRect(172,370,144,10); g.fillRect(204,396,80,8);
    g.fillStyle='#1D5464';
    g.beginPath(); g.moveTo(0,430); g.quadraticCurveTo(90,400,180,438); g.quadraticCurveTo(280,472,380,434); g.quadraticCurveTo(440,412,480,426); g.lineTo(480,480); g.lineTo(0,480); g.closePath(); g.fill();
    // 海鸥
    g.strokeStyle='#2B2742'; g.lineWidth=6;
    [[120,110,1],[165,86,0.8],[364,128,0.9]].forEach(([x,y,s])=>{
      g.beginPath(); g.moveTo(x-20*s,y); g.quadraticCurveTo(x-8*s,y-14*s,x,y); g.quadraticCurveTo(x+8*s,y-14*s,x+20*s,y); g.stroke();
    });
    // 帆船
    g.fillStyle='#232C3F'; g.beginPath(); g.moveTo(66,390); g.lineTo(128,390); g.lineTo(112,408); g.lineTo(80,408); g.closePath(); g.fill();
    g.fillStyle='#FFF4DC'; g.beginPath(); g.moveTo(96,384); g.lineTo(96,330); g.lineTo(124,382); g.closePath(); g.fill();
  } else {
    // 富士樱雪
    g.fillStyle='#CBE8F3'; g.fillRect(0,0,480,480);
    g.fillStyle='#F8F4E9'; g.beginPath(); g.arc(376,110,46,0,Math.PI*2); g.fill();
    // 云
    g.fillStyle='#FFFFFF';
    [[86,130,52],[134,122,42],[64,146,36]].forEach(([x,y,r])=>{g.beginPath(); g.arc(x,y,r,0,Math.PI*2); g.fill();});
    // 山
    g.fillStyle='#2B66B0';
    g.beginPath(); g.moveTo(40,360); g.quadraticCurveTo(160,220,204,136); g.lineTo(276,136); g.quadraticCurveTo(320,220,440,360); g.closePath(); g.fill();
    // 雪顶
    g.fillStyle='#FFFFFF';
    g.beginPath(); g.moveTo(204,136); g.lineTo(276,136); g.quadraticCurveTo(294,172,318,198);
    g.lineTo(286,190); g.lineTo(266,218); g.lineTo(240,192); g.lineTo(214,222); g.lineTo(192,194); g.lineTo(162,202);
    g.quadraticCurveTo(186,170,204,136); g.closePath(); g.fill();
    g.fillStyle='#BFD8E8';
    g.beginPath(); g.moveTo(240,192); g.lineTo(266,218); g.lineTo(286,190); g.lineTo(270,204); g.lineTo(250,190); g.closePath(); g.fill();
    // 草地
    g.fillStyle='#6B9478'; g.beginPath(); g.moveTo(0,368); g.quadraticCurveTo(160,330,300,362); g.quadraticCurveTo(410,382,480,356); g.lineTo(480,480); g.lineTo(0,480); g.closePath(); g.fill();
    g.fillStyle='#4B785E'; g.beginPath(); g.moveTo(0,414); g.quadraticCurveTo(200,382,480,422); g.lineTo(480,480); g.lineTo(0,480); g.closePath(); g.fill();
    // 樱花枝
    g.strokeStyle='#4B322B'; g.lineWidth=16;
    g.beginPath(); g.moveTo(-20,48); g.quadraticCurveTo(120,40,230,98); g.stroke();
    g.lineWidth=10;
    g.beginPath(); g.moveTo(90,52); g.lineTo(150,22); g.moveTo(150,66); g.lineTo(196,44); g.stroke();
    g.beginPath(); g.moveTo(500,24); g.quadraticCurveTo(410,62,356,136); g.stroke();
    const clusters=[[44,38,34],[104,42,38],[162,26,30],[214,94,36],[176,64,28],[266,102,26],[446,36,36],[404,68,40],[372,124,34],[428,108,28]];
    clusters.forEach(([x,y,r],i)=>{
      drawFlower(g,x,y,r,i%2?'#F6A4BC':'#FAD1DE','#E5678B',5);
      drawFlower(g,x+r*0.55,y+r*0.45,r*0.6,'#F28AA7','#FFF1F5',5);
    });
    // 飘落花瓣
    [[150,200],[336,242],[98,268],[402,212],[232,318]].forEach(([x,y])=>{
      g.fillStyle='#F49BB4'; g.beginPath(); g.ellipse(x,y,11,7,0.5,0,Math.PI*2); g.fill();
    });
  }
  return c;
}

function loadSample(idx){
  const names=['橘猫与花','落日海湾','富士樱雪'];
  const c = makeSampleCanvas(idx);
  setSourceCanvas(c, names[idx], '内置灵感', idx);
}

function setSourceCanvas(canvas, name, sub, sampleIdx=-1){
  state.sourceCanvas = canvas;
  state.sourceName = name;
  state.sourceSub = sub || `${canvas.width} × ${canvas.height} px`;
  state.activeSample = sampleIdx;
  state.highlightIdx = null;
  // 沿四边采样 12 个点，过滤透明/半透明像素后按色桶众数取背景色：
  // 避免某一角压着主体（如斜置图标）或透明圆角 RGB=0 把背景均值拉脏。
  const g = canvas.getContext('2d');
  const pts=[];
  for(const t of [0.12,0.5,0.88]){
    pts.push([Math.round(canvas.width*t),3],[Math.round(canvas.width*t),canvas.height-4],
             [3,Math.round(canvas.height*t)],[canvas.width-4,Math.round(canvas.height*t)]);
  }
  const buckets=new Map();
  pts.forEach(([x,y])=>{
    x=Math.max(0,Math.min(canvas.width-1,x)); y=Math.max(0,Math.min(canvas.height-1,y));
    const d=g.getImageData(x,y,1,1).data;
    if(d[3]<235) return;
    const key=((d[0]>>4)<<8)|((d[1]>>4)<<4)|(d[2]>>4);
    if(!buckets.has(key)) buckets.set(key,{n:0,r:0,g:0,b:0});
    const o=buckets.get(key); o.n++; o.r+=d[0]; o.g+=d[1]; o.b+=d[2];
  });
  let bestB=null;
  for(const o of buckets.values()){ if(!bestB || o.n>bestB.n) bestB=o; }
  state.bgColor = bestB ? [Math.round(bestB.r/bestB.n),Math.round(bestB.g/bestB.n),Math.round(bestB.b/bestB.n)] : [250,248,242];
  updateBgUI();
  // 按比例算高度
  if(state.lockRatio){
    state.height = Math.max(8, Math.min(180, Math.round(state.width * canvas.height / canvas.width)));
  }
  syncInputsFromState();
  drawSourceThumb();
  document.querySelectorAll('.sample-btn').forEach((btn,i)=>{
    btn.classList.toggle('active', i===sampleIdx);
    if(i===sampleIdx || btn.dataset.drawn!=='1'){
      const mini = btn.querySelector('canvas');
      const mg = mini.getContext('2d');
      mg.clearRect(0,0,mini.width,mini.height);
      mg.drawImage(makeSampleCanvas(i),0,0,mini.width,mini.height);
      btn.dataset.drawn='1';
    }
  });
  document.getElementById('expTitle').value = name + ' · 拼豆图纸';
  undoStack.length=0; redoStack.length=0;
  generatePattern();
  requestAnimationFrame(()=>fitView());
}

function drawSourceThumb(){
  const c = document.getElementById('srcThumb'), g = c.getContext('2d');
  g.clearRect(0,0,c.width,c.height);
  if(!state.sourceCanvas) return;
  const s = state.sourceCanvas;
  const scale = Math.max(c.width/s.width, c.height/s.height);
  const dw=s.width*scale, dh=s.height*scale;
  g.drawImage(s,(c.width-dw)/2,(c.height-dh)/2,dw,dh);
  document.getElementById('srcName').textContent = state.sourceName;
  document.getElementById('srcMeta').textContent = `${s.width} × ${s.height} px · ${state.sourceSub}`;
}
