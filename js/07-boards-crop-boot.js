/* ===== 纯前端 ZIP 打包（Store 存储格式 + CRC32） ===== */
const CRC_TABLE=(()=>{ const t=new Uint32Array(256); for(let n=0;n<256;n++){ let c=n; for(let k=0;k<8;k++) c=(c&1)?(0xEDB88320^(c>>>1)):(c>>>1); t[n]=c>>>0; } return t; })();
function crc32(u8){ let c=0xFFFFFFFF; for(let i=0;i<u8.length;i++) c=CRC_TABLE[(c^u8[i])&0xFF]^(c>>>8); return (c^0xFFFFFFFF)>>>0; }
function makeZipBlob(entries){
  const enc=new TextEncoder(), locals=[], centrals=[];
  let offset=0, totalSize=0;
  const now=new Date();
  const dostime=((now.getHours()&31)<<11)|((now.getMinutes()&63)<<5)|((now.getSeconds()>>1)&31);
  const dosdate=(((now.getFullYear()-1980)&127)<<9)|(((now.getMonth()+1)&15)<<5)|(now.getDate()&31);
  for(const e of entries){
    const nameB=enc.encode(e.name), data=e.bytes, crc=crc32(data), size=data.length;
    const lh=new Uint8Array(30+nameB.length), lv=new DataView(lh.buffer);
    lv.setUint32(0,0x04034b50,true); lv.setUint16(4,20,true); lv.setUint16(6,0x0800,true);
    lv.setUint16(8,0,true); lv.setUint16(10,dostime,true); lv.setUint16(12,dosdate,true);
    lv.setUint32(14,crc,true); lv.setUint32(18,size,true); lv.setUint32(22,size,true);
    lv.setUint16(26,nameB.length,true); lv.setUint16(28,0,true);
    lh.set(nameB,30);
    locals.push(lh,data); totalSize+=lh.length+size;

    const ch=new Uint8Array(46+nameB.length), cv=new DataView(ch.buffer);
    cv.setUint32(0,0x02014b50,true); cv.setUint16(4,20,true); cv.setUint16(6,20,true);
    cv.setUint16(8,0x0800,true); cv.setUint16(10,0,true); cv.setUint16(12,dostime,true); cv.setUint16(14,dosdate,true);
    cv.setUint32(16,crc,true); cv.setUint32(20,size,true); cv.setUint32(24,size,true);
    cv.setUint16(28,nameB.length,true); cv.setUint16(30,0,true); cv.setUint16(32,0,true);
    cv.setUint16(34,0,true); cv.setUint16(36,0,true); cv.setUint32(38,0,true); cv.setUint32(42,offset,true);
    ch.set(nameB,46);
    centrals.push(ch); totalSize+=ch.length;
    offset+=lh.length+size;
  }
  const cdSize=centrals.reduce((a,b)=>a+b.length,0);
  const end=new Uint8Array(22), ev=new DataView(end.buffer);
  ev.setUint32(0,0x06054b50,true); ev.setUint16(4,0,true); ev.setUint16(6,0,true);
  ev.setUint16(8,entries.length,true); ev.setUint16(10,entries.length,true);
  ev.setUint32(12,cdSize,true); ev.setUint32(16,offset,true); ev.setUint16(20,0,true);
  return new Blob([...locals,...centrals,end],{type:'application/zip'});
}
function canvasToBytes(c){
  return new Promise(res=>c.toBlob(b=>b.arrayBuffer().then(ab=>res(new Uint8Array(ab))),'image/png'));
}

function renderTileChart(bx,by){
  const W=state.width,H=state.height,bs=state.boardSize;
  const x0=bx*bs,x1=Math.min(W,x0+bs),y0=by*bs,y1=Math.min(H,y0+bs),tw=x1-x0,th=y1-y0;
  const tag=`R${by+1}C${bx+1}`;
  const counts=new Map(); let total=0;
  for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++){ const v=state.grid[y*W+x]; if(v>=0){ counts.set(v,(counts.get(v)||0)+1); total++; } }
  const arr=[...counts.entries()].map(([idx,count])=>({idx,count})).sort((a,b)=>b.count-a.count);
  const cell=34, margin=44, headerH=118, ruler=34, legendCols=3, legendRows=Math.ceil(arr.length/legendCols);
  const gridW=tw*cell, gridH=th*cell;
  const cw=Math.max(gridW+margin*2+ruler, legendCols*235+margin*2), ch=headerH+ruler+gridH+70+Math.max(1,legendRows)*44+56;
  const c=document.createElement('canvas'); c.width=cw; c.height=ch;
  const g=c.getContext('2d');
  g.fillStyle='#fff'; g.fillRect(0,0,cw,ch);
  g.fillStyle='#E65B3E'; g.fillRect(0,0,cw,7);
  g.textAlign='left'; g.textBaseline='alphabetic';
  g.fillStyle='#222723'; g.font='800 28px "Noto Sans SC",sans-serif';
  g.fillText(`分块图纸 ${tag}（第 ${by+1} 行板 · 第 ${bx+1} 列板）`, margin, 50);
  g.fillStyle='#666C66'; g.font='500 15px "Noto Sans SC",sans-serif';
  g.fillText(`总图位置：第 ${x0+1}–${x1} 列 · 第 ${y0+1}–${y1} 行    |    本块 ${total} 颗 · ${arr.length} 色`, margin, 82);

  const gx=Math.round((cw-gridW)/2), gy=headerH+ruler;
  g.fillStyle='#FAF8F2'; g.fillRect(gx,gy,gridW,gridH);
  for(let y=y0;y<y1;y++){
    for(let x=x0;x<x1;x++){
      const idx=state.grid[y*W+x]; if(idx<0) continue;
      const px=gx+(x-x0)*cell, py=gy+(y-y0)*cell;
      g.fillStyle=PALETTE[idx].hex; g.fillRect(px,py,cell,cell);
      const p=PALETTE[idx];
      g.fillStyle=p.lum>0.58?'rgba(20,20,20,0.85)':'rgba(255,255,255,0.95)';
      g.font=`700 ${Math.round(cell*(p.id.length<=2?0.56:0.43))}px "Space Grotesk","Arial Narrow",sans-serif`;
      g.textAlign='center'; g.textBaseline='middle';
      g.fillText(p.id,px+cell/2,py+cell/2+0.5);
    }
  }
  // 每一列、每一行都标全局坐标，逐格对照零误差
  g.fillStyle='#4E554F'; g.font='600 10px "Space Grotesk",sans-serif'; g.textAlign='center'; g.textBaseline='middle';
  for(let x=x0;x<x1;x++) g.fillText(String(x+1), gx+(x-x0+0.5)*cell, gy-15);
  g.textAlign='right';
  for(let y=y0;y<y1;y++) g.fillText(String(y+1), gx-8, gy+(y-y0+0.5)*cell);
  g.strokeStyle='rgba(40,40,40,0.24)'; g.lineWidth=1; g.beginPath();
  for(let x=0;x<=tw;x++){ g.moveTo(gx+x*cell,gy); g.lineTo(gx+x*cell,gy+gridH); }
  for(let y=0;y<=th;y++){ g.moveTo(gx,gy+y*cell); g.lineTo(gx+gridW,gy+y*cell); }
  g.stroke();
  g.strokeStyle='#E65B3E'; g.lineWidth=3; g.strokeRect(gx,gy,gridW,gridH);

  const ly=gy+gridH+ruler+8;
  g.textAlign='left'; g.textBaseline='alphabetic'; g.fillStyle='#222723'; g.font='700 18px "Noto Sans SC",sans-serif';
  g.fillText(`本块 ${tag} 备豆色单`, gx, ly);
  const iw=(cw-gx*2)/legendCols;
  arr.forEach((it,i)=>{
    const p=PALETTE[it.idx], col=i%legendCols, row=(i/legendCols)|0, x=gx+col*iw, y=ly+20+row*44;
    g.fillStyle=p.hex; g.beginPath(); g.arc(x+13,y,12,0,Math.PI*2); g.fill();
    g.strokeStyle='rgba(0,0,0,.15)'; g.lineWidth=1; g.stroke();
    g.fillStyle='#222723'; g.font='700 14px "Space Grotesk","Noto Sans SC",sans-serif';
    g.fillText(`${p.id} ${p.name}`, x+32, y-1);
    g.fillStyle='#6C736C'; g.font='500 12px "Noto Sans SC",sans-serif';
    g.fillText(`备豆：${it.count} 颗`, x+32, y+16);
  });
  return c;
}

function renderOverviewIndex(){
  const W=state.width,H=state.height,bs=state.boardSize;
  const cell=Math.max(8,Math.floor(960/Math.max(W,H)));
  const bw=Math.ceil(W/bs), bh=Math.ceil(H/bs);
  const margin=60, headerH=110, sideListH=bh*30+40;
  const c=document.createElement('canvas'); c.width=W*cell+margin*2; c.height=headerH+H*cell+margin+sideListH+50;
  const g=c.getContext('2d');
  g.fillStyle='#fff'; g.fillRect(0,0,c.width,c.height);
  g.fillStyle='#E65B3E'; g.fillRect(0,0,c.width,8);
  g.fillStyle='#222723'; g.textAlign='left'; g.textBaseline='alphabetic'; g.font='800 28px "Noto Sans SC",sans-serif';
  g.fillText(`${state.sourceName} · 分块总览索引`, margin, 54);
  g.fillStyle='#666'; g.font='500 15px "Noto Sans SC",sans-serif';
  g.fillText(`总尺寸 ${W}×${H} 豆，共拆为 ${bw*bh} 块 ${bs}×${bs} 底板图纸，按下方编号对应 ZIP 内的单块 PNG`, margin, 86);
  const gx=margin, gy=headerH+20;
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const v=state.grid[y*W+x]; if(v>=0){ g.fillStyle=PALETTE[v].hex; g.fillRect(gx+x*cell,gy+y*cell,cell+0.4,cell+0.4); } }
  for(let by=0;by<bh;by++) for(let bx=0;bx<bw;bx++){
    const x0=bx*bs,y0=by*bs,w=Math.min(bs,W-x0)*cell,h=Math.min(bs,H-y0)*cell;
    g.strokeStyle='#E65B3E'; g.lineWidth=3; g.strokeRect(gx+x0*cell,gy+y0*cell,w,h);
    const tx=gx+x0*cell+6, ty=gy+y0*cell+6;
    g.fillStyle='rgba(255,255,255,0.92)'; g.fillRect(tx,ty,58,26);
    g.fillStyle='#E65B3E'; g.font='800 16px "Space Grotesk",sans-serif';
    g.fillText(`R${by+1}C${bx+1}`,tx+5,ty+19);
  }
  const ly=gy+H*cell+36;
  g.fillStyle='#222723'; g.font='700 18px "Noto Sans SC",sans-serif';
  g.fillText('编号对照表', margin, ly);
  for(let by=0;by<bh;by++) for(let bx=0;bx<bw;bx++){
    const x=margin+bx*Math.floor((c.width-margin*2)/bw), y=ly+24+by*30;
    g.fillStyle='#444'; g.font='600 14px "Space Grotesk","Noto Sans SC",sans-serif';
    g.fillText(`R${by+1}C${bx+1}：列 ${bx*bs+1}–${Math.min(W,(bx+1)*bs)}，行 ${by*bs+1}–${Math.min(H,(by+1)*bs)}`, x, y);
  }
  return c;
}

function buildCSVText(){
  const {arr,total}=getUsedStats();
  const rows=[['MARD色号','颜色名称','HEX色值','用量(颗)','建议备豆(含损耗)','占比','符号']];
  arr.forEach(it=>rows.push([PALETTE[it.idx].id,PALETTE[it.idx].name,PALETTE[it.idx].hex,it.count,Math.max(10,Math.ceil(it.count*1.05/10)*10),(total?(it.count/total*100).toFixed(2):'0')+'%',symbolLookup.get(it.idx)||'']));
  return '\uFEFF'+rows.map(r=>r.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(',')).join('\r\n');
}

async function exportZipPackage(){
  const btn=$('exportZipBtn'), W=state.width,H=state.height,bs=state.boardSize;
  const bw=Math.ceil(W/bs), bh=Math.ceil(H/bs), nTiles=bw*bh;
  btn.disabled=true;
  try{
    const entries=[];
    btn.textContent='正在绘制总览索引…';
    entries.push({name:'00_总览位置索引.png', bytes:await canvasToBytes(renderOverviewIndex())});
    entries.push({name:'材料清单.csv', bytes:new TextEncoder().encode(buildCSVText())});
    let done=0;
    for(let by=0;by<bh;by++) for(let bx=0;bx<bw;bx++){
      btn.textContent=`打包单块图纸 ${++done}/${nTiles}…`;
      await new Promise(r=>setTimeout(r,10));
      entries.push({name:`R${by+1}C${bx+1}_底板图纸.png`, bytes:await canvasToBytes(renderTileChart(bx,by))});
    }
    btn.textContent='正在压缩打包…';
    await new Promise(r=>setTimeout(r,20));
    const blob=makeZipBlob(entries);
    downloadBlob(blob,`${state.sourceName}_分块底板图纸_${W}x${H}.zip`);
    toast(`已打包 ${nTiles} 张单块图纸与索引，开始下载`);
  }catch(err){ toast('分块打包失败，请重试'); }
  btn.disabled=false; btn.textContent='分块底板图纸打包（ZIP）';
}
$('exportZipBtn').addEventListener('click',exportZipPackage);

/* ===== 原图旋转 / 裁剪 / 打印 ===== */
function rotateSource90(){
  const src=state.sourceCanvas; if(!src) return;
  const c=document.createElement('canvas'); c.width=src.height; c.height=src.width;
  const g=c.getContext('2d');
  g.translate(c.width,0); g.rotate(Math.PI/2); g.drawImage(src,0,0);
  setSourceCanvas(c,state.sourceName,state.sourceSub,state.activeSample);
  toast('原图已顺时针旋转 90°');
}
$('rotateBtn').addEventListener('click',rotateSource90);

let cropRect=null, cropDragging=false, cropStart=null;
function cropCoordsFromEvent(e){
  const c=$('cropCanvas'), r=c.getBoundingClientRect();
  const src=state.sourceCanvas;
  const x=(e.clientX-r.left)/r.width*src.width, y=(e.clientY-r.top)/r.height*src.height;
  return {x:Math.max(0,Math.min(src.width,x)), y:Math.max(0,Math.min(src.height,y))};
}
function drawCropUI(){
  const c=$('cropCanvas'), src=state.sourceCanvas; if(!src||!cropRect) return;
  const g=c.getContext('2d');
  g.clearRect(0,0,c.width,c.height);
  g.drawImage(src,0,0,c.width,c.height);
  const sc=c.width/src.width;
  const x=cropRect.x*sc, y=cropRect.y*sc, w=cropRect.w*sc, h=cropRect.h*sc;
  g.fillStyle='rgba(20,24,20,0.50)';
  g.fillRect(0,0,c.width,y); g.fillRect(0,y+h,c.width,c.height-y-h);
  g.fillRect(0,y,x,h); g.fillRect(x+w,y,c.width-x-w,h);
  g.strokeStyle='#E65B3E'; g.lineWidth=2.5; g.strokeRect(x,y,w,h);
  g.fillStyle='#E65B3E';
  [[x,y],[x+w,y],[x,y+h],[x+w,y+h]].forEach(([hx,hy])=>g.fillRect(hx-4,hy-4,8,8));
  $('cropSizeText').textContent = `选中区域：${Math.round(cropRect.w)} × ${Math.round(cropRect.h)} px`;
}
function openCropModal(){
  const src=state.sourceCanvas; if(!src) return;
  const c=$('cropCanvas');
  const sc=Math.min(520/src.width, 340/src.height);
  c.width=Math.max(100,Math.round(src.width*sc));
  c.height=Math.max(100,Math.round(src.height*sc));
  cropRect={x:0,y:0,w:src.width,h:src.height};
  drawCropUI();
  $('cropModal').classList.add('show');
}
$('cropBtn').addEventListener('click',openCropModal);
$('cropCanvas').addEventListener('pointerdown',e=>{
  $('cropCanvas').setPointerCapture(e.pointerId);
  cropDragging=true; cropStart=cropCoordsFromEvent(e);
  cropRect={x:cropStart.x,y:cropStart.y,w:0,h:0};
});
$('cropCanvas').addEventListener('pointermove',e=>{
  if(!cropDragging) return;
  const p=cropCoordsFromEvent(e);
  cropRect={x:Math.min(cropStart.x,p.x), y:Math.min(cropStart.y,p.y), w:Math.abs(p.x-cropStart.x), h:Math.abs(p.y-cropStart.y)};
  drawCropUI();
});
function endCropDrag(){ cropDragging=false; }
$('cropCanvas').addEventListener('pointerup',endCropDrag);
$('cropCanvas').addEventListener('pointercancel',endCropDrag);
$('cropResetBtn').addEventListener('click',()=>{ const s=state.sourceCanvas; cropRect={x:0,y:0,w:s.width,h:s.height}; drawCropUI(); });
$('cropSquareBtn').addEventListener('click',()=>{
  const s=state.sourceCanvas, side=Math.min(s.width,s.height);
  cropRect={x:(s.width-side)/2,y:(s.height-side)/2,w:side,h:side}; drawCropUI();
});
$('cropConfirmBtn').addEventListener('click',()=>{
  const src=state.sourceCanvas;
  if(!cropRect||cropRect.w<6||cropRect.h<6){ toast('请拖选一个稍大一点的区域'); return; }
  const c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(cropRect.w)); c.height=Math.max(1,Math.round(cropRect.h));
  c.getContext('2d').drawImage(src,cropRect.x,cropRect.y,cropRect.w,cropRect.h,0,0,c.width,c.height);
  $('cropModal').classList.remove('show');
  setSourceCanvas(c,state.sourceName,'已裁剪主体',-1);
  toast('已按裁剪区域重新生成拼豆图纸');
});

$('printChartBtn').addEventListener('click',()=>{
  toast('正在准备打印版图纸…');
  setTimeout(()=>{
    try{
      const tmp=document.createElement('canvas');
      renderExportToCanvas(tmp,false);
      const pc=$('printCanvas'); pc.width=tmp.width; pc.height=tmp.height; pc.getContext('2d').drawImage(tmp,0,0);
      $('exportModal').classList.remove('show');
      setTimeout(()=>window.print(),150);
    }catch(err){ toast('生成打印图失败，请用下载 PNG 打印'); }
  },60);
});


/* ===== 智能裁边 & 零星色合并 ===== */
function solve3x3(A, b){
  const M=[[A[0][0],A[0][1],A[0][2],b[0]],[A[1][0],A[1][1],A[1][2],b[1]],[A[2][0],A[2][1],A[2][2],b[2]]];
  for(let col=0;col<3;col++){
    let piv=col; for(let r=col+1;r<3;r++) if(Math.abs(M[r][col])>Math.abs(M[piv][col])) piv=r;
    [M[col],M[piv]]=[M[piv],M[col]];
    const d=M[col][col]; if(Math.abs(d)<1e-12) return null;
    for(let j=col;j<4;j++) M[col][j]/=d;
    for(let r=0;r<3;r++) if(r!==col){ const f=M[r][col]; for(let j=col;j<4;j++) M[r][j]-=f*M[col][j]; }
  }
  return [M[0][3],M[1][3],M[2][3]];
}
function autoTrimSubject(){
  const src=state.sourceCanvas;
  if(!src){ toast('请先导入一张图片'); return; }
  const w=src.width, h=src.height;
  const data=src.getContext('2d').getImageData(0,0,w,h).data;
  const step=Math.max(1,Math.floor(Math.max(w,h)/420)); // 大图上隔点采样加速
  // 判断边缘是否以透明像素为主
  let borderAlphaClear=0, borderN=0;
  for(let x=0;x<w;x+=Math.max(1,Math.floor(w/60))){
    for(const yy of [0,h-1]){ borderN++; if(data[(yy*w+x)*4+3]<110) borderAlphaClear++; }
  }
  for(let y=0;y<h;y+=Math.max(1,Math.floor(h/60))){
    for(const xx of [0,w-1]){ borderN++; if(data[(y*w+xx)*4+3]<110) borderAlphaClear++; }
  }
  const isTransparentBg = borderAlphaClear >= borderN*0.5;
  const bg=state.bgColor, tolSq=48*48;

  // 收集外边缘背景样本用于平面渐变模型拟合（适配天空/水面/背景布这类渐变背景）
  const pts=[];
  const pushPt=(x,y)=>{ const o=(y*w+x)*4; if(data[o+3]>=220) pts.push([x/w-0.5, y/h-0.5, data[o], data[o+1], data[o+2]]); };
  const bTop=Math.max(1,Math.round(h*0.02)), bLeft=Math.max(1,Math.round(w*0.02));
  for(let x=0;x<w;x+=step*2){ for(const y of [0,Math.floor(bTop/2),h-1,h-1-Math.floor(bTop/2)]) pushPt(x,y); }
  for(let y=0;y<h;y+=step*2){ for(const x of [0,Math.floor(bLeft/2),w-1,w-1-Math.floor(bLeft/2)]) pushPt(x,y); }

  function findBBox(mode, coef, bgLabPlane){
    const fg=new Uint8Array(Math.ceil(h/step)*Math.ceil(w/step));
    const rw=Math.ceil(w/step), rh=Math.ceil(h/step);
    const rowCnt=new Int32Array(rh), colCnt=new Int32Array(rw);
    for(let ry=0, y=0; y<h; ry++, y+=step){
      for(let rx=0, x=0; x<w; rx++, x+=step){
        const o=(y*w+x)*4;
        if(data[o+3]<110) continue;
        let ok=false;
        if(mode==='alpha') ok=true;
        else if(mode==='solid'){
          const dr=data[o]-bg[0], dg=data[o+1]-bg[1], db=data[o+2]-bg[2];
          ok = dr*dr+dg*dg+db*db > tolSq;
        }else{
          const nx=x/w-0.5, ny=y/h-0.5;
          const br=coef[0][0]+coef[0][1]*nx+coef[0][2]*ny;
          const bgc=coef[1][0]+coef[1][1]*nx+coef[1][2]*ny;
          const bb=coef[2][0]+coef[2][1]*nx+coef[2][2]*ny;
          const labP=rgbToLab(data[o],data[o+1],data[o+2]);
          const labB=rgbToLab(Math.max(0,Math.min(255,br)),Math.max(0,Math.min(255,bgc)),Math.max(0,Math.min(255,bb)));
          const dL=labP[0]-labB[0], da=labP[1]-labB[1], db=labP[2]-labB[2];
          ok = (dL*dL+da*da+db*db) > 12.5*12.5;
        }
        if(ok){ fg[ry*rw+rx]=1; rowCnt[ry]++; colCnt[rx]++; }
      }
    }
    const rowMin=mode==='grad'?Math.max(2,Math.floor(rw*0.014)):Math.max(2,Math.floor(rw*0.008));
    const colMin=mode==='grad'?Math.max(2,Math.floor(rh*0.014)):Math.max(2,Math.floor(rh*0.008));
    let r0=0,r1=rh-1,c0=0,c1=rw-1;
    while(r0<rh && rowCnt[r0]<rowMin) r0++;
    while(r1>r0 && rowCnt[r1]<rowMin) r1--;
    while(c0<rw && colCnt[c0]<colMin) c0++;
    while(c1>c0 && colCnt[c1]<colMin) c1--;
    if(r1<=r0 || c1<=c0) return null;
    return {x0:c0*step, y0:r0*step, x1:Math.min(w-1,(c1+1)*step-1), y1:Math.min(h-1,(r1+1)*step-1)};
  }

  let box=null;
  if(isTransparentBg){
    box=findBBox('alpha',null,null);
  }else{
    const sBox=findBBox('solid',null,null);
    if(sBox){
      const bw=sBox.x1-sBox.x0+1, bh=sBox.y1-sBox.y0+1;
      // 校验纯色边界一致性：如果四边都接近纯色背景且主体框合理，直接用纯色模型（最准）
      const isBgSolid=(x,y)=>{const o=(y*w+x)*4;if(data[o+3]<110)return true;const dr=data[o]-bg[0],dg=data[o+1]-bg[1],db=data[o+2]-bg[2];return dr*dr+dg*dg+db*db<44*44;};
      let bordersOk=0;
      for(let which=0;which<4;which++){
        let ok=0,n=0; const band=Math.max(2,Math.floor((which<2?h:w)*0.015));
        if(which<2){const yy=which===0?0:h-band;for(let y=yy;y<yy+band;y+=step)for(let x=0;x<w;x+=step*2){n++;if(isBgSolid(x,y))ok++;}}
        else{const xx=which===2?0:w-band;for(let x=xx;x<xx+band;x+=step)for(let y=0;y<h;y+=step*2){n++;if(isBgSolid(x,y))ok++;}}
        if(n>0 && ok/n>=0.85) bordersOk++;
      }
      if(bordersOk>=3 && bw*bh < w*h*0.93) box=sBox;
    }
    if(!box){
      // 渐变背景：拟合 RGB 随位置线性变化平面
      const A=[[0,0,0],[0,0,0],[0,0,0]], b=[[0,0,0],[0,0,0],[0,0,0]];
      for(const p of pts){
        const v=[1,p[0],p[1]];
        for(let r=0;r<3;r++) for(let c=0;c<3;c++) A[r][c]+=v[r]*v[c];
        for(let ch=0;ch<3;ch++) for(let r=0;r<3;r++) b[ch][r]+=v[r]*p[2+ch];
      }
      const cR=solve3x3(A,b[0]), cG=solve3x3(A,b[1]), cB=solve3x3(A,b[2]);
      if(cR && cG && cB){
        const coef=[cR,cG,cB];
        let errSum=0;
        for(const p of pts){
          const pr=cR[0]+cR[1]*p[0]+cR[2]*p[1], pg=cG[0]+cG[1]*p[0]+cG[2]*p[1], pb=cB[0]+cB[1]*p[0]+cB[2]*p[1];
          errSum+=Math.hypot(pr-p[2],pg-p[3],pb-p[4]);
        }
        const meanBorderErr = pts.length? errSum/pts.length : 999;
        if(meanBorderErr < 13.5){
          box=findBBox('grad',coef,null);
          if(box){
            const bw=box.x1-box.x0+1, bh=box.y1-box.y0+1;
            if(bw*bh > w*h*0.90 || bw*bh < w*h*0.03) box=null;
          }
        }
      }
    }
  }
  if(!box){ toast('未检测到可自动裁出的白边/渐变留白主体，请点「手动裁剪」框选局部'); return; }
  let {x0,y0,x1,y1}=box;
  const bw=x1-x0+1, bh=y1-y0+1;
  if(bw*bh > w*h*0.94){ toast('主体已经撑满画面，白边很少，无需裁边'); return; }
  const pad=Math.round(Math.max(bw,bh)*0.04);
  x0=Math.max(0,x0-pad); y0=Math.max(0,y0-pad); x1=Math.min(w-1,x1+pad); y1=Math.min(h-1,y1+pad);
  const cw=x1-x0+1, ch=y1-y0+1;
  const c=document.createElement('canvas'); c.width=cw; c.height=ch;
  c.getContext('2d').drawImage(src,x0,y0,cw,ch,0,0,cw,ch);
  const oldDim=`${state.width}×${state.height}`;
  setSourceCanvas(c,state.sourceName,'已智能裁边',-1);
  const ratio=Math.round(100*Math.sqrt((cw*ch)/(w*h)));
  toast(`已框出主体（${x0},${y0} 起 ${cw}×${ch}px），画面更新为 ${state.width}×${state.height} 豆（原 ${oldDim}），细节放大更清晰`);
}
$('autoTrimBtn').addEventListener('click',autoTrimSubject);

function mergeTinyColors(){
  const {arr,total}=getUsedStats();
  if(arr.length<=1){ toast('当前图纸只有 1 个色号，无需合并'); return; }
  // 阈值：总豆数的 0.8%，并限制在 8~24 颗之间（最多自动合并 30 个零星色/次）
  const limit=Math.min(40, Math.max(12, Math.floor(total*0.012)));
  const candidates=arr.filter(it=>it.count<limit).slice(-30);
  const bigColors=arr.filter(it=>it.count>=limit).map(it=>it.idx);
  if(!bigColors.length){ toast('各颜色用量比较均匀，没有明显零星色'); return; }
  const remap=new Map();
  for(const it of candidates){
    let best=-1, bestD=Infinity;
    for(const b of bigColors){
      const d=labDistReal(PALETTE[it.idx].lab, PALETTE[b].lab);
      if(d<bestD){ bestD=d; best=b; }
    }
    // 距离过远说明是独特的点缀色，不强行合并
    if(best>=0 && bestD<26) remap.set(it.idx,best);
  }
  if(!remap.size){ toast('零星色与主色差异较大，已全部保留以免丢细节'); return; }
  pushUndo();
  for(let i=0;i<state.grid.length;i++){ const v=state.grid[i]; if(v>=0 && remap.has(v)) state.grid[i]=remap.get(v); }
  state.highlightIdx=null;
  currentProgressKey=computeGridKey(); saveProgressSoon();
  renderMaterials(); updateCheckUI(); drawBoard();
  toast(`已将 ${remap.size} 个零星色号并入相近主色，节省 ${remap.size} 种豆包（点撤销可还原）`);
}
$('mergeTinyColorsBtn').addEventListener('click',mergeTinyColors);

/* ===== 启动 ===== */
loadSample(0);
resizeCanvas();
fitView();
// 延迟一次确保字体/布局稳定后视图居中
setTimeout(()=>{ resizeCanvas(); fitView(); }, 250);
