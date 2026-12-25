/* =========================================================
 * 3. 核心拼豆算法：超采样降采样 + Lab 贪心色板优选 + 抖动
 * ========================================================= */
function labDistSq(L0,L1){
  // 全链路统一使用 CIE76 Lab 欧氏距离平方，保证聚类、选色、像素落豆度量一致
  const dL=L0[0]-L1[0], da=L0[1]-L1[1], db=L0[2]-L1[2];
  return dL*dL+da*da+db*db;
}
function labDistReal(L0,L1){
  return Math.hypot(L0[0]-L1[0], L0[1]-L1[1], L0[2]-L1[2]);
}

// K-means++ 主色聚类：返回聚类质心及每个质心覆盖的像素数
function kmeansClusters(cellLab, isBg, N, K){
  let seedRng=987654321;
  const rand=()=>{ seedRng|=0; seedRng=seedRng+0x6D2B79F5|0; let t=Math.imul(seedRng^seedRng>>>15,1|seedRng); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
  // 直方图峰值作为第一主色（通常是背景或最大色块）
  const bCnt=new Float32Array(512), bL=new Float32Array(512), bA=new Float32Array(512), bB=new Float32Array(512);
  for(let i=0;i<N;i++){
    if(isBg[i]) continue;
    const bin=Math.max(0,Math.min(7,Math.floor(cellLab[i*3]/12.5)))*64 + (Math.abs(Math.round(cellLab[i*3+1]/8))%8)*8 + (Math.abs(Math.round(cellLab[i*3+2]/8))%8);
    bCnt[bin]++; bL[bin]+=cellLab[i*3]; bA[bin]+=cellLab[i*3+1]; bB[bin]+=cellLab[i*3+2];
  }
  let bestBin=0, bestN=-1;
  for(let b=0;b<512;b++) if(bCnt[b]>bestN){ bestN=bCnt[b]; bestBin=b; }
  const Kl=Math.min(K,96);
  const centers=new Float32Array(Kl*3);
  let actualK=0;
  if(bestN>0){
    centers[0]=bL[bestBin]/bCnt[bestBin]; centers[1]=bA[bestBin]/bCnt[bestBin]; centers[2]=bB[bestBin]/bCnt[bestBin];
    actualK=1;
  }
  const d2=new Float32Array(N).fill(Infinity);
  const updateD2=(kk)=>{
    const cl=centers[kk*3],ca=centers[kk*3+1],cb=centers[kk*3+2];
    for(let i=0;i<N;i++){
      if(isBg[i]) continue;
      const dd=(cellLab[i*3]-cl)**2+((cellLab[i*3+1]-ca)**2+(cellLab[i*3+2]-cb)**2);
      if(dd<d2[i]) d2[i]=dd;
    }
  };
  if(actualK===1) updateD2(0);
  for(let k=actualK;k<Kl;k++){
    let sum=0; for(let i=0;i<N;i++) if(!isBg[i]) sum+=d2[i];
    if(sum<=0.01) break;
    let target=rand()*sum, pick=-1;
    for(let i=0;i<N;i++){ if(isBg[i]) continue; target-=d2[i]; if(target<=0){ pick=i; break; } }
    if(pick<0) break;
    centers[k*3]=cellLab[pick*3]; centers[k*3+1]=cellLab[pick*3+1]; centers[k*3+2]=cellLab[pick*3+2];
    actualK=k+1;
    updateD2(k);
  }
  const sums=new Float32Array(Kl*3), cnts=new Uint32Array(Kl);
  for(let iter=0;iter<12;iter++){
    sums.fill(0); cnts.fill(0);
    for(let i=0;i<N;i++){
      if(isBg[i]) continue;
      const l=cellLab[i*3],a=cellLab[i*3+1],b=cellLab[i*3+2];
      let bd=Infinity, bk=0;
      for(let k=0;k<actualK;k++){
        const dd=(l-centers[k*3])**2+((a-centers[k*3+1])**2+(b-centers[k*3+2])**2);
        if(dd<bd){ bd=dd; bk=k; }
      }
      sums[bk*3]+=l; sums[bk*3+1]+=a; sums[bk*3+2]+=b; cnts[bk]++;
    }
    for(let k=0;k<actualK;k++) if(cnts[k]>0){ centers[k*3]=sums[k*3]/cnts[k]; centers[k*3+1]=sums[k*3+1]/cnts[k]; centers[k*3+2]=sums[k*3+2]/cnts[k]; }
  }
  const cOut=[], wOut=[];
  for(let k=0;k<actualK;k++) if(cnts[k]>0){ cOut.push([centers[k*3],centers[k*3+1],centers[k*3+2]]); wOut.push(cnts[k]); }
  return {centers:cOut, cnts:wOut};
}

function mapClustersToPalette(centers, cnts, cand, snapExtreme=true){
  const h7Idx=PALETTE.findIndex(p=>p.id==='H7'), h2Idx=PALETTE.findIndex(p=>p.id==='H2');
  const hasH7=cand.includes(h7Idx), hasH2=cand.includes(h2Idx);
  const out=[], seen=new Set();
  for(let k=0;k<centers.length;k++){
    const L=centers[k], chroma=Math.hypot(L[1],L[2]);
    let bi=-1;
    // 黑位归标准黑 H7，白位归标准白 H2（避免 H16/H19 等杂色充当黑白）
    if(snapExtreme && hasH7 && L[0]<15 && chroma<14) bi=h7Idx;
    else if(snapExtreme && hasH2 && L[0]>95.5 && chroma<8) bi=h2Idx;
    else {
      bi = pickPaletteColorDE2000(L, cand.map(ci=>PALETTE[ci].lab), cand, true);
    }
    if(bi>=0 && !seen.has(bi)){ seen.add(bi); out.push(bi); }
  }
  return out;
}

// 自适应合并：当最近两个主色簇的色差小于阈值时合并，直到剩下的都是人眼能明显区分的颜色
function mergeAdaptiveClusters(km, cand, mergeThreshold){
  const cs=km.centers.map(c=>c.slice()), ws=km.cnts.slice();
  const totalW=ws.reduce((a,b)=>a+b,0);
  while(cs.length>1){
    let bestScore=Infinity, bi=-1, bj=-1;
    for(let i=0;i<cs.length;i++) for(let j=i+1;j<cs.length;j++){
      const d=Math.sqrt(labDistSq(cs[i],cs[j]));
      const minW=Math.min(ws[i],ws[j]);
      const minor = minW < totalW*0.012;
      const chI=Math.hypot(cs[i][1],cs[i][2]), chJ=Math.hypot(cs[j][1],cs[j][2]);
      // 只允许极小中性灰边碎簇（色度<10）在很近色差内归并；小面积深色描边、粉色点缀一律保护不合并
      const can = d<mergeThreshold || (minor && Math.min(chI,chJ)<10 && d<22);
      if(!can) continue;
      const score=(ws[i]*ws[j]/(ws[i]+ws[j]))*d*d;
      if(score<bestScore){ bestScore=score; bi=i; bj=j; }
    }
    if(bi<0) break;
    const wi=ws[bi], wj=ws[bj], w=wi+wj;
    cs[bi]=[(cs[bi][0]*wi+cs[bj][0]*wj)/w, (cs[bi][1]*wi+cs[bj][1]*wj)/w, (cs[bi][2]*wi+cs[bj][2]*wj)/w];
    ws[bi]=w;
    cs.splice(bj,1); ws.splice(bj,1);
  }
  return mapClustersToPalette(cs, ws, cand, true);
}

// 合并色相差很小的色号
function mergeCloseColors(grid, threshold){
  const counts=new Map();
  for(const v of grid) if(v>=0) counts.set(v,(counts.get(v)||0)+1);
  const sorted=[...counts.entries()].sort((a,b)=>b[1]-a[1]).map(e=>e[0]);
  const kept=[], remap=new Map();
  const h2iMc=PALETTE.findIndex(p=>p.id==='H2'), h7iMc=PALETTE.findIndex(p=>p.id==='H7');
  for(const c of sorted){
    if(c===h2iMc || c===h7iMc){ kept.push(c); remap.set(c,c); continue; }
    let hit=-1;
    for(const k of kept){ if(labDistReal(PALETTE[c].lab,PALETTE[k].lab)<threshold){ hit=k; break; } }
    if(hit>=0) remap.set(c,hit); else { kept.push(c); remap.set(c,c); }
  }
  for(let i=0;i<grid.length;i++) if(grid[i]>=0) grid[i]=remap.get(grid[i]);
}

// 智能去杂点：只并入周围高度一致的相近色，保留 1 颗豆的眼睛/高光等强对比细节
function denoiseGrid(grid, W, H){
  const offsets=[[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]];
  for(let pass=0;pass<2;pass++){
    const next=grid.slice();
    for(let y=0;y<H;y++) for(let x=0;x<W;x++){
      const i=y*W+x, v=grid[i];
      if(v<0) continue;
      const nb={}; let total=0;
      for(const [dx,dy] of offsets){
        const nx=x+dx, ny=y+dy;
        if(nx<0||nx>=W||ny<0||ny>=H) continue;
        const nv=grid[ny*W+nx];
        if(nv>=0){ nb[nv]=(nb[nv]||0)+1; total++; }
      }
      if(total<4) continue;
      let best=-1, bestC=0;
      for(const k in nb) if(nb[k]>bestC){ bestC=nb[k]; best=Number(k); }
      if(best<0 || best===v) continue;
      const dE=labDistReal(PALETTE[v].lab,PALETTE[best].lab);
      const neighborsNeeded = pass===0 ? 5 : 6;
      if((bestC>=neighborsNeeded && dE<20) || (bestC>=7 && dE<24)){
        next[i]=best;
      }
    }
    for(let i=0;i<next.length;i++) grid[i]=next[i];
  }
}


// 细缝过渡色吸收：仅清理抗锯齿交界处细窄零散（绝对颗数小且单颗同色邻居少）的过渡色，严格保护小面积点缀
function absorbFringeColors(grid, W, H){
  const dirs=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]];
  for(let pass=0;pass<2;pass++){
    const counts=new Map();
    for(const v of grid) if(v>=0) counts.set(v,(counts.get(v)||0)+1);
    const cands=[...counts.entries()]
      .filter(([,cnt])=>cnt<=26)
      .sort((a,b)=>a[1]-b[1]);
    if(!cands.length) break;
    const sameCnt=new Map(), nbOf=new Map();
    for(const [c] of cands) nbOf.set(c,new Map());
    for(let y=0;y<H;y++) for(let x=0;x<W;x++){
      const v=grid[y*W+x]; if(v<0||!nbOf.has(v)) continue;
      let same=0; const nb=nbOf.get(v);
      for(const [dx,dy] of dirs){
        const nx=x+dx, ny=y+dy;
        if(nx<0||nx>=W||ny<0||ny>=H) continue;
        const nv=grid[ny*W+nx]; if(nv<0) continue;
        if(nv===v) same++; else nb.set(nv,(nb.get(nv)||0)+1);
      }
      sameCnt.set(v,(sameCnt.get(v)||0)+same);
    }
    const remap=new Map();
    for(const [c,cnt] of cands){
      const avgSame=(sameCnt.get(c)||0)/cnt;
      if(avgSame>=2.6) continue; // 只有细线/散点才清理，厚实小色块一律保留
      const nb=nbOf.get(c);
      let best=-1, bestD=Infinity;
      for(const [k,kc] of nb){
        if(k===c || remap.has(k)) continue;
        if(counts.get(k) < Math.max(70, cnt*3)) continue;
        const d=labDistReal(PALETTE[c].lab,PALETTE[k].lab);
        if(d<32 && d<bestD){ bestD=d; best=k; }
      }
      if(best>=0) remap.set(c,best);
    }
    if(!remap.size) break;
    for(let i=0;i<grid.length;i++) if(remap.has(grid[i])) grid[i]=remap.get(grid[i]);
  }
}

// 小比例中性灰归并：把碎灰噪点并入主黑白/主色，保留小面积高饱和度点缀（如鼻子、腮红）
function pruneMinorGrays(grid, autoMode){
  const total=grid.filter(v=>v>=0).length;
  if(!total) return;
  const counts=new Map();
  for(const v of grid) if(v>=0) counts.set(v,(counts.get(v)||0)+1);
  const maxMinorCount = autoMode ? Math.min(45, Math.max(10, Math.floor(total*0.03))) : 8;
  const chromaOf=(idx)=>Math.hypot(PALETTE[idx].lab[1],PALETTE[idx].lab[2]);
  const kept=[], minors=[];
  for(const [c,cnt] of counts){
    const h2pm=PALETTE.findIndex(p=>p.id==='H2');
    if(c===h2pm || cnt>=maxMinorCount || chromaOf(c)>14) kept.push(c);
    else minors.push(c);
  }
  if(!minors.length || !kept.length) return;
  const remap=new Map();
  for(const m of minors){
    let bd=Infinity, best=kept[0];
    for(const k of kept){ const d=labDistSq(PALETTE[m].lab,PALETTE[k].lab); if(d<bd){bd=d;best=k;} }
    remap.set(m,best);
  }
  for(let i=0;i<grid.length;i++) if(remap.has(grid[i])) grid[i]=remap.get(grid[i]);
}


// 色卡约束的 Lloyd 精化（codebook k-means）：在已选定的 MARD 色号集合内做 3 轮迭代，
// 让每颗豆映射到离它最近的已选色，再让每个色号位置重选最能代表这组像素的色号，直到收敛。
// 色数不会增加（只会去重减少冗余），能修正合并质心偏移或度量不一致导致的次优色号（如紫底选成蓝靛 D15）。
function refinePaletteChoice(chosenInit, cellLab, isBg, cand, N, dist){
  let chosen=[...new Set(chosenInit)];
  if(chosen.length<=1) return chosen;
  for(let iter=0;iter<3;iter++){
    const K=chosen.length;
    const cnt=new Int32Array(K), sumL=new Float64Array(K), sumA=new Float64Array(K), sumB=new Float64Array(K);
    const chosenSet=new Set(chosen);
    for(let i=0;i<N;i++){
      if(isBg[i]) continue;
      let bd=Infinity, bi=chosen[0];
      for(let k=0;k<K;k++){
        const c=chosen[k], L=PALETTE[c].lab;
        const dL=cellLab[i*3]-L[0], da=cellLab[i*3+1]-L[1], db=cellLab[i*3+2]-L[2];
        const dd=dL*dL+da*da+db*db;
        if(dd<bd){ bd=dd; bi=c; }
      }
      const slot=chosen.indexOf(bi); // bi is in chosen so slot>=0; small K loop fine
      const sl=slot>=0?slot:0;
      cnt[sl]++; sumL[sl]+=cellLab[i*3]; sumA[sl]+=cellLab[i*3+1]; sumB[sl]+=cellLab[i*3+2];
    }
    const next=[];
    const seen=new Set();
    for(let k=0;k<K;k++){
      if(cnt[k]===0) continue;
      const mL=[sumL[k]/cnt[k], sumA[k]/cnt[k], sumB[k]/cnt[k]];
      let bestC=chosen[k], bd=Infinity;
      for(const ci of cand){
        const dd=labDistSq(mL, PALETTE[ci].lab);
        if(dd<bd){ bd=dd; bestC=ci; }
      }
      if(!seen.has(bestC)){ seen.add(bestC); next.push(bestC); }
    }
    if(!next.length) break;
    chosen=next;
  }
  return chosen;
}

let genTimer = null;
function scheduleGenerate(){
  clearTimeout(genTimer);
  genTimer = setTimeout(()=>generatePattern(), 45);
}

function generatePattern(){
  const src = state.sourceCanvas;
  if(!src) return;
  const W = state.width, H = state.height, N = W*H;

  // 高质量超采样降采样（清晰色块模式用 6×6=36 个子像素投票，普通均值模式用 4×4）
  const SS = (state.sharpVote && !state.dither) ? 6 : 4;
  const mid = document.createElement('canvas');
  mid.width = W*SS; mid.height = H*SS;
  const mg = mid.getContext('2d');
  mg.imageSmoothingEnabled = true; mg.imageSmoothingQuality='high';
  mg.fillStyle = '#FAF8F2'; mg.fillRect(0,0,mid.width,mid.height);

  let dw=mid.width, dh=mid.height, dx=0, dy=0;
  const srcRatio = src.width/src.height, dstRatio = mid.width/mid.height;
  if(state.fitMode==='cover'){
    if(srcRatio > dstRatio){ dh=mid.height; dw=dh*srcRatio; dx=(mid.width-dw)/2; }
    else { dw=mid.width; dh=dw/srcRatio; dy=(mid.height-dh)/2; }
    mg.drawImage(src,dx,dy,dw,dh);
  } else {
    mg.fillStyle='#FAF8F2'; mg.fillRect(0,0,mid.width,mid.height);
    if(srcRatio > dstRatio){ dw=mid.width; dh=dw/srcRatio; dy=(mid.height-dh)/2; }
    else { dh=mid.height; dw=dh*srcRatio; dx=(mid.width-dw)/2; }
    mg.drawImage(src,dx,dy,dw,dh);
  }

  // 原始 alpha 掩膜：与 mid 一样先在 4 倍画布绘制（坐标空间一致），再两次降采样到 W×H，保证边缘覆盖率准确
  const alphaMid=document.createElement('canvas'); alphaMid.width=W*SS; alphaMid.height=H*SS;
  const amg=alphaMid.getContext('2d'); amg.imageSmoothingEnabled=true; amg.imageSmoothingQuality='high';
  amg.drawImage(src,dx,dy,dw,dh);
  const alphaC=document.createElement('canvas'); alphaC.width=W; alphaC.height=H;
  const ag=alphaC.getContext('2d'); ag.imageSmoothingEnabled=true; ag.imageSmoothingQuality='high';
  ag.drawImage(alphaMid,0,0,W,H);
  const alphaData=ag.getImageData(0,0,W,H).data;

  const small = document.createElement('canvas'); small.width=W; small.height=H;
  const sg = small.getContext('2d');
  sg.imageSmoothingEnabled=true; sg.imageSmoothingQuality='high';
  sg.drawImage(mid,0,0,W,H);
  const imgData = sg.getImageData(0,0,W,H);
  const d = imgData.data;

  // 原始平均色度（在描边保护与色阶处理前计算）：用于区分墨线/灰度图与饱和彩色图
  let sumChPre=0, cntChPre=0;
  for(let i=0;i<N;i++){
    if(alphaData[i*4+3]<110) continue;
    const Lp=rgbToLab(d[i*4],d[i*4+1],d[i*4+2]); sumChPre+=Math.hypot(Lp[1],Lp[2]); cntChPre++;
  }
  const meanChPre = cntChPre ? sumChPre/cntChPre : 0;

  // 细线描边保护：若 4×4 超采块内存在明显深于均值的线条像素，适度往深线像素拉回，防止细黑线被平均成浅灰
  const midD = mg.getImageData(0,0,mid.width,mid.height).data;
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){
    const ci=(y*W+x)*4, cLum=0.299*d[ci]+0.587*d[ci+1]+0.114*d[ci+2];
    let minL=1e9, mr=d[ci], mgc=d[ci+1], mb=d[ci+2];
    for(let sy=0;sy<SS;sy++) for(let sx=0;sx<SS;sx++){
      const mi=((y*SS+sy)*W*SS+(x*SS+sx))*4;
      const ml=0.299*midD[mi]+0.587*midD[mi+1]+0.114*midD[mi+2];
      if(ml<minL){ minL=ml; mr=midD[mi]; mgc=midD[mi+1]; mb=midD[mi+2]; }
    }
    // 只对低色度深墨线（黑/深灰线稿）做拉回，饱和彩色物体自身的深色纹理不拉，防止色相偏移
    const minLab=rgbToLab(Math.round(mr),Math.round(mgc),Math.round(mb));
    const minCh=Math.hypot(minLab[1],minLab[2]);
    if(cLum-minL>32 && minCh<18){
      d[ci]=d[ci]*0.62+mr*0.38; d[ci+1]=d[ci+1]*0.62+mgc*0.38; d[ci+2]=d[ci+2]*0.62+mb*0.38;
    }
  }

  // 亮度/对比度/饱和度调节
  const cIn = state.contrast*1.25;
  const cFac = (259*(cIn+255))/(255*(259-cIn));
  const bAdd = state.brightness*2.3;
  const sFac = 1 + state.saturation/100;
  for(let i=0;i<d.length;i+=4){
    let r=d[i], g=d[i+1], b=d[i+2];
    r=(r-128)*cFac+128+bAdd; g=(g-128)*cFac+128+bAdd; b=(b-128)*cFac+128+bAdd;
    const gray = 0.299*r+0.587*g+0.114*b;
    r=gray+(r-gray)*sFac; g=gray+(g-gray)*sFac; b=gray+(b-gray)*sFac;
    d[i]=Math.max(0,Math.min(255,r)); d[i+1]=Math.max(0,Math.min(255,g)); d[i+2]=Math.max(0,Math.min(255,b));
  }

  // 背景去除掩膜：真透明像素直接留空；纯色背景按「从外边缘连通漫水(flood-fill)」去除，
  // 只去掉与外部相连的背景，封闭在图案内部的白豆/白底保留。容差用 Lab 感知距离避免漏进肤色。
  const isBg = new Uint8Array(N);
  const isAlphaClear = new Uint8Array(N);
  for(let i=0;i<N;i++) if(alphaData[i*4+3]<110){ isAlphaClear[i]=1; isBg[i]=1; }
  if(state.removeBg){
    let rr=state.bgColor[0], gg=state.bgColor[1], bl=state.bgColor[2];
    rr=(rr-128)*cFac+128+bAdd; gg=(gg-128)*cFac+128+bAdd; bl=(bl-128)*cFac+128+bAdd;
    const bgray=0.299*rr+0.587*gg+0.114*bl;
    rr=bgray+(rr-bgray)*sFac; gg=bgray+(gg-bgray)*sFac; bl=bgray+(bl-bgray)*sFac;
    const bgLab=rgbToLab(Math.max(0,Math.min(255,rr)),Math.max(0,Math.min(255,gg)),Math.max(0,Math.min(255,bl)));
    const tolDE = state.bgTolerance*0.42;
    const matchBg=(i)=>{
      if(isAlphaClear[i]) return true;
      const o=i*4, r=(d[o]-128)*cFac+128+bAdd, g=(d[o+1]-128)*cFac+128+bAdd, b=(d[o+2]-128)*cFac+128+bAdd;
      const gray=0.299*r+0.587*g+0.114*b, sr=gray+(r-gray)*sFac, sg=gray+(g-gray)*sFac, sb=gray+(b-gray)*sFac;
      const L=rgbToLab(Math.max(0,Math.min(255,sr)),Math.max(0,Math.min(255,sg)),Math.max(0,Math.min(255,sb)));
      const dl=(L[0]-bgLab[0]), da=(L[1]-bgLab[1]), db=(L[2]-bgLab[2]);
      return dl*dl+da*da+db*db < tolDE*tolDE;
    };
    const inQueue=new Uint8Array(N), queue=[];
    const pushSeed=(x,y)=>{
      if(x<0||x>=W||y<0||y>=H) return;
      const i=y*W+x;
      if(inQueue[i]) return;
      if(isAlphaClear[i]||matchBg(i)){ inQueue[i]=1; isBg[i]=1; queue.push(i); }
    };
    for(let x=0;x<W;x++){ pushSeed(x,0); pushSeed(x,H-1); }
    for(let y=0;y<H;y++){ pushSeed(0,y); pushSeed(W-1,y); }
    for(let i=0;i<N;i++) if(isAlphaClear[i] && !inQueue[i]){ inQueue[i]=1; queue.push(i); }
    for(let head=0;head<queue.length;head++){
      const cur=queue[head], cx=cur%W, cy=(cur/W)|0;
      if(cx>0){const n=cur-1;if(!inQueue[n]&&matchBg(n)){inQueue[n]=1;isBg[n]=1;queue.push(n);}}
      if(cx<W-1){const n=cur+1;if(!inQueue[n]&&matchBg(n)){inQueue[n]=1;isBg[n]=1;queue.push(n);}}
      if(cy>0){const n=cur-W;if(!inQueue[n]&&matchBg(n)){inQueue[n]=1;isBg[n]=1;queue.push(n);}}
      if(cy<H-1){const n=cur+W;if(!inQueue[n]&&matchBg(n)){inQueue[n]=1;isBg[n]=1;queue.push(n);}}
    }
  }

  // 智能自适应色阶：按图片亮度 1.5% 与 98.5% 分位校正白位；黑位拉伸只用于低饱和灰度图/线稿，彩色图跳过以防色比失真
  let lvSc=1, lvBias=0;
  if(state.colorStyle==='auto' || state.colorStyle==='clean'){
    const hist=new Float32Array(256);
    let cntAll=0;
    for(let i=0;i<N;i++){
      if(isBg[i]) continue;
      const lum=Math.max(0,Math.min(255,Math.round(0.299*d[i*4]+0.587*d[i*4+1]+0.114*d[i*4+2])));
      hist[lum]++; cntAll++;
    }
    if(cntAll>0){
      let acc=0, lo=0, hi=255;
      for(let v=0;v<256;v++){ acc+=hist[v]; if(acc>=cntAll*0.015){ lo=v; break; } }
      acc=0;
      for(let v=255;v>=0;v--){ acc+=hist[v]; if(acc>=cntAll*0.015){ hi=v; break; } }
      // 色阶校正：仅当黑位不足(lo<45)时拉黑白位；亮调插画 lo 高（如富士山 lo=92）不动黑位，避免压黑中间色
      if(hi-lo>=80 && state.brightness===0 && state.contrast===0 && meanChPre<10){
        let targetLo=lo, targetHi=hi;
        if(lo<45){ targetLo=state.colorStyle==='auto'?Math.round(lo*0.55):Math.round(lo*0.5); }
        if(hi<245){ targetHi=state.colorStyle==='auto'?244:246; }
        if(targetLo<lo || targetHi>hi){
          const sc=(targetHi-targetLo)/(hi-lo), bias=targetLo-lo*sc;
          lvSc=sc; lvBias=bias;
          for(let i=0;i<d.length;i+=4){
            d[i]=Math.max(0,Math.min(255,d[i]*sc+bias));
            d[i+1]=Math.max(0,Math.min(255,d[i+1]*sc+bias));
            d[i+2]=Math.max(0,Math.min(255,d[i+2]*sc+bias));
          }
        }
      }
    }
  }

  // 候选色卡：优先用「我的豆盒」库存，否则用当前 MARD 套装，并排除透明豆 H1
  const cand = getCandidateIndices();
  if(!cand.length){ state.grid = new Array(N).fill(-1); renderMaterials(); drawBoard(); return; }
  const P = cand.length;
  // 先算一次每个格子的 Lab，再与色卡批量比对
  const cellLab = new Float32Array(N*3);
  for(let i=0;i<N;i++){
    const o=i*4;
    const lab=rgbToLab(d[o],d[o+1],d[o+2]);
    cellLab[i*3]=lab[0]; cellLab[i*3+1]=lab[1]; cellLab[i*3+2]=lab[2];
  }
  const dist = new Float32Array(P*N);
  for(let ci=0;ci<P;ci++){
    const L = PALETTE[cand[ci]].lab;
    const off = ci*N;
    for(let i=0;i<N;i++){
      const dL=cellLab[i*3]-L[0], da=cellLab[i*3+1]-L[1], db=cellLab[i*3+2]-L[2];
      dist[off+i] = dL*dL + da*da + db*db;
    }
  }

  let chosen = [];
  // 双值图检测（Logo / 线稿 / 剪影）：Otsu 双峰 + 深谷底 + 逐像素低色度，三者同时满足才二分黑白。
  // 直方图统计忽略全透明像素但保留已被去底的白底，保证开关去底时阈值稳定。
  let otsuL = -1, twoTonePair = null;
  const otsuCells=new Uint8Array(N); let nT=0;
  let sumPixChAll=0, cntPixCh20All=0;
  for(let i=0;i<N;i++){
    if(alphaData[i*4+3]<110) continue;
    otsuCells[i]=1; nT++;
    const c=Math.hypot(cellLab[i*3+1],cellLab[i*3+2]);
    sumPixChAll+=c; if(c>20) cntPixCh20All++;
  }
  const meanPixCh = nT ? sumPixChAll/nT : 99;
  const fracPixCh20 = nT ? cntPixCh20All/nT : 1;
  const isGrayInput = meanPixCh < 5.5 && fracPixCh20 < 0.03;
  if(state.colorStyle==='auto' || (state.colorStyle==='clean' && state.maxColors===2)){
    const hb=new Float64Array(256);
    for(let i=0;i<N;i++) if(otsuCells[i]){ hb[Math.max(0,Math.min(255,Math.round(cellLab[i*3]*2.55)))]++; }
    if(nT>0){
      let sumT=0, sumSq=0;
      for(let b=0;b<256;b++){ sumT+=b*hb[b]; sumSq+=b*b*hb[b]; }
      const meanAll=sumT/nT, varT=Math.max(1, sumSq/nT - meanAll*meanAll);
      let wB=0, sumB=0, bestB=-1, bestT=128;
      for(let t=0;t<256;t++){
        wB+=hb[t]; sumB+=t*hb[t];
        if(wB<=0 || wB>=nT) continue;
        const mB=sumB/wB, mF=(sumT-sumB)/(nT-wB);
        const sB2=wB*(nT-wB)*(mB-mF)*(mB-mF)/(nT*nT);
        if(sB2>bestB){ bestB=sB2; bestT=t; }
      }
      const eta=bestB/varT;
      let p1=0,p2=0,vSum=0,vN=0;
      for(let b=0;b<=bestT-20;b++) p1=Math.max(p1,hb[b]);
      for(let b=bestT+20;b<256;b++) p2=Math.max(p2,hb[b]);
      for(let b=Math.max(0,bestT-20);b<=Math.min(255,bestT+20);b++){ vSum+=hb[b]; vN++; }
      const valleyRatio = vN>0 ? (vSum/vN)/Math.max(1,Math.max(p1,p2)) : 1;
      if(eta>=0.82){
        let l0=[0,0,0], n0=0, l1=[0,0,0], n1=0;
        for(let i=0;i<N;i++){
          if(!otsuCells[i]) continue;
          if(cellLab[i*3]*2.55 < bestT){ l0[0]+=cellLab[i*3]; l0[1]+=cellLab[i*3+1]; l0[2]+=cellLab[i*3+2]; n0++; }
          else { l1[0]+=cellLab[i*3]; l1[1]+=cellLab[i*3+1]; l1[2]+=cellLab[i*3+2]; n1++; }
        }
        if(n0>0 && n1>0){
          l0=l0.map(v=>v/n0); l1=l1.map(v=>v/n1);
          const pickNear=(L)=>{
            let bd=Infinity, bi=cand[0];
            for(const ci of cand){ const dd=labDistSq(L,PALETTE[ci].lab); if(dd<bd){bd=dd;bi=ci;} }
            return bi;
          };
          const darkMean = l0[0]<l1[0] ? l0 : l1, lightMean = l0[0]<l1[0] ? l1 : l0;
          const h7i=PALETTE.findIndex(p=>p.id==='H7'), h2i=PALETTE.findIndex(p=>p.id==='H2');
          const darkChroma=Math.hypot(darkMean[1],darkMean[2]);
          const lightChroma=Math.hypot(lightMean[1],lightMean[2]);
          const isNeutral = meanPixCh<8 && fracPixCh20<0.01 &&
            darkMean[0]<50 && lightMean[0]>72 && (lightMean[0]-darkMean[0])>35;
          // 深谷底区分扁平 Logo 与黑白照片：连续灰阶照片谷底比实测 ≥0.01，扁平 Logo ≤0.004
          const sharpBimodal = valleyRatio < 0.006;
          if(isNeutral && (sharpBimodal || state.colorStyle!=='auto')){
            const darkPal = (cand.includes(h7i) && darkMean[0]<48 && darkChroma<16) ? h7i : pickNear(darkMean);
            let lightPal = (cand.includes(h2i) && lightMean[0]>86 && lightChroma<12) ? h2i : pickNear(lightMean);
            if(lightPal===darkPal){ lightPal=cand.find(x=>x!==darkPal) ?? darkPal; }
            otsuL = bestT/2.55;
            twoTonePair = [darkPal, lightPal];
            chosen = twoTonePair.slice();
          }
        }
      }
    }
  }

  // 纯白锚点保护：把真纯白像素（雪顶/白云/白底，L>97 且色度<3）从 K-means 输入中摘出，
  // 避免链式合并把纯白慢慢稀释进浅蓝/浅粉簇；达到 0.8% 以上时固定用 H2 白豆呈现。
  const pureWhiteMask = new Uint8Array(N);
  let nPureWhite=0, nNonBgTotal=0;
  for(let i=0;i<N;i++){
    if(isBg[i]) continue;
    nNonBgTotal++;
    if(cellLab[i*3]>97 && Math.hypot(cellLab[i*3+1],cellLab[i*3+2])<3){ pureWhiteMask[i]=1; nPureWhite++; }
  }
  const usePureWhiteAnchor = !twoTonePair && (state.colorStyle==='auto' || state.colorStyle==='clean') &&
    nPureWhite >= Math.max(8, Math.floor(nNonBgTotal*0.008)) && cand.includes(PALETTE.findIndex(p=>p.id==='H2'));
  const h2PureIdx = PALETTE.findIndex(p=>p.id==='H2');
  const kmInputBg = new Uint8Array(N);
  for(let i=0;i<N;i++) kmInputBg[i] = (isBg[i] || (usePureWhiteAnchor && pureWhiteMask[i])) ? 1 : 0;
  // 供像素映射使用的有效 isBg 不变（纯白像素仍要落豆，不置为 -1）
  const K = Math.min(state.maxColors, P);
  if(!twoTonePair){
  if(state.colorStyle==='auto' || state.colorStyle==='clean' || state.maxColors>=P){
    if(state.maxColors>=P){
      chosen = cand.slice();
    } else if(state.colorStyle==='auto'){
      // 先聚出较多候选主色，再按人眼感知色差自动合并，图片本身几色就出几色
      const initK = Math.min(Math.max(K, 28), 48, P);
      const km = kmeansClusters(cellLab, kmInputBg, N, initK);
      chosen = mergeAdaptiveClusters(km, cand, isGrayInput ? 10 : 15);
    } else {
      const km = kmeansClusters(cellLab, kmInputBg, N, K);
      chosen = mapClustersToPalette(km.centers, km.cnts, cand);
    }
  } else {
    // 细腻过渡：贪心挑选最能降低整体 Lab 误差的前 K 色
    const minD = new Float32Array(N).fill(Infinity);
    const isPicked = new Uint8Array(P);
    for(let k=0;k<K;k++){
      let bestC=-1, bestCost=Infinity;
      for(let c=0;c<P;c++){
        if(isPicked[c]) continue;
        const off=c*N;
        let cost=0;
        for(let i=0;i<N;i++){
          if(isBg[i]) continue;
          const v = dist[off+i] < minD[i] ? dist[off+i] : minD[i];
          cost += v;
        }
        if(cost < bestCost){ bestCost=cost; bestC=c; }
      }
      if(bestC<0) break;
      isPicked[bestC]=1;
      chosen.push(cand[bestC]);
      const off=bestC*N;
      for(let i=0;i<N;i++) if(dist[off+i]<minD[i]) minD[i]=dist[off+i];
    }
  }
  }

  if(!twoTonePair && state.colorStyle==='auto' && state.maxColors<P){
    chosen = refinePaletteChoice(chosen, cellLab, kmInputBg, cand, N, dist);
  }

  // 映射像素到选定色
  const grid = new Array(N).fill(-1);
  if(state.dither){
    const rBuf = new Float32Array(N), gBuf = new Float32Array(N), bBuf = new Float32Array(N);
    for(let i=0;i<N;i++){ rBuf[i]=d[i*4]; gBuf[i]=d[i*4+1]; bBuf[i]=d[i*4+2]; }
    const cache = new Map();
    const Kc = chosen.length;
    const chosenLabs = chosen.map(idx=>PALETTE[idx].lab);
    for(let y=0;y<H;y++){
      for(let x=0;x<W;x++){
        const i=y*W+x;
        if(isBg[i]) continue;
        const r=Math.max(0,Math.min(255,rBuf[i])), g=Math.max(0,Math.min(255,gBuf[i])), b=Math.max(0,Math.min(255,bBuf[i]));
        const key = ((r|0)>>2)*4096 + ((g|0)>>2)*64 + ((b|0)>>2);
        let best = cache.get(key);
        if(!best){
          const lab = rgbToLab(r,g,b);
          let bd=Infinity, bi=0;
          for(let c=0;c<Kc;c++){
            const L=chosenLabs[c];
            const dL=(lab[0]-L[0])*1.15, da=lab[1]-L[1], db=lab[2]-L[2];
            const dd=dL*dL+da*da+db*db;
            if(dd<bd){bd=dd;bi=c;}
          }
          best = chosen[bi];
          cache.set(key,best);
        }
        grid[i]=best;
        const pr = r - PALETTE[best].rgb[0], pg = g - PALETTE[best].rgb[1], pb = b - PALETTE[best].rgb[2];
        const spread = (xx,yy,w)=>{
          if(xx>=0&&xx<W&&yy<H){
            const j=yy*W+xx;
            if(!isBg[j]){ rBuf[j]+=pr*w; gBuf[j]+=pg*w; bBuf[j]+=pb*w; }
          }
        };
        spread(x+1,y,7/16); spread(x-1,y+1,3/16); spread(x,y+1,5/16); spread(x+1,y+1,1/16);
      }
    }
  } else {
    const chosenLabs = chosen.map(idx=>PALETTE[idx].lab);
    const Kc = chosen.length;
    const h7IdxSnap = PALETTE.findIndex(p=>p.id==='H7');
    const canSnapH7 = (state.colorStyle==='auto' || state.colorStyle==='clean') && chosen.includes(h7IdxSnap);
    const h2IdxSnap = PALETTE.findIndex(p=>p.id==='H2');
    const hasH2InChosen = h2IdxSnap>=0 && chosen.includes(h2IdxSnap);
    if(state.sharpVote && !twoTonePair){
      // 清晰色块模式（色卡众数投票）：每个 6×6 超采子像素先独立映射到真实豆色（CIEDE2000 + 彩色防灰豆），
      // 再在豆格内投票取众数。避免黑睫毛+蓝虹膜+肤色被均值混成紫褐泥色，或蓝发+肤交界混出 D16 珍珠灰斑。
      const rgbCache=new Map();
      const posOf=new Int32Array(PALETTE.length).fill(-1);
      chosen.forEach((c,k)=>{ posOf[c]=k; });
      const chosenCh=chosenLabs.map(L=>Math.hypot(L[1],L[2]));
      const votes=new Int32Array(PALETTE.length);
      const bgLabMv = state.removeBg ? rgbToLab(state.bgColor[0],state.bgColor[1],state.bgColor[2]) : null;
      const tolDE = state.bgTolerance*0.42, tolBgSq=tolDE*tolDE;
      for(let cy=0;cy<H;cy++) for(let cx=0;cx<W;cx++){
        const i=cy*W+cx;
        if(isBg[i]) continue;
        if(usePureWhiteAnchor && pureWhiteMask[i]){ grid[i]=h2PureIdx; continue; }
        votes.fill(0);
        let voted=0, firstC=chosen[0];
        for(let sy=0;sy<SS;sy++) for(let sx=0;sx<SS;sx++){
          const mi=((cy*SS+sy)*W*SS+(cx*SS+sx))*4;
          let r=midD[mi], g=midD[mi+1], b=midD[mi+2];
          const key=((r>>3)<<10)|((g>>3)<<5)|(b>>3);
          let c=rgbCache.get(key);
          if(c===undefined){
            r=(r-128)*cFac+128+bAdd; g=(g-128)*cFac+128+bAdd; b=(b-128)*cFac+128+bAdd;
            const gr=0.299*r+0.587*g+0.114*b;
            r=gr+(r-gr)*sFac; g=gr+(g-gr)*sFac; b=gr+(b-gr)*sFac;
            const L=rgbToLab(Math.max(0,Math.min(255,r*lvSc+lvBias)),Math.max(0,Math.min(255,g*lvSc+lvBias)),Math.max(0,Math.min(255,b*lvSc+lvBias)));
            const lc=Math.hypot(L[1],L[2]);
            const tI=[-1,-1,-1,-1], tD=[1e9,1e9,1e9,1e9];
            for(let k=0;k<Kc;k++){
              const pl=chosenLabs[k], dl=(L[0]-pl[0])*1.15, da=L[1]-pl[1], db=L[2]-pl[2], d2=dl*dl+da*da+db*db;
              if(d2<tD[3]){ let pos=3; while(pos>0&&tD[pos-1]>d2){ tD[pos]=tD[pos-1]; tI[pos]=tI[pos-1]; pos--; } tD[pos]=d2; tI[pos]=k; }
            }
            let bd=Infinity, bi=chosen[tI[0]];
            for(let j=0;j<4;j++){
              const k=tI[j]; if(k<0) break;
              let d=deltaE2000(L,chosenLabs[k]);
              if(!isGrayInput){
                if(lc>=5.5 && chosenCh[k]<9.0 && chosenLabs[k][0]>42 && chosenLabs[k][0]<97) d+=7.0;
                if(L[0]>92 && chosenCh[k]<2.0 && chosenLabs[k][0]<97) d+=5.0;
              }
              if(d<bd){ bd=d; bi=chosen[k]; }
            }
            c=bi; rgbCache.set(key,c);
          }
          if(bgLabMv){
            const pl=PALETTE[c].lab;
            const dl=pl[0]-bgLabMv[0],da=pl[1]-bgLabMv[1],db=pl[2]-bgLabMv[2];
            if(dl*dl+da*da+db*db<tolBgSq*0.8) continue;
          }
          votes[c]++; voted++;
          if(voted===1) firstC=c;
        }
        if(voted===0){ grid[i] = pickPaletteColorDE2000([cellLab[i*3],cellLab[i*3+1],cellLab[i*3+2]], chosenLabs, chosen, !isGrayInput); continue; }
        let bestC=firstC, bc=-1;
        for(let k=0;k<Kc;k++){
          const c=chosen[k];
          if(votes[c]>bc){ bc=votes[c]; bestC=c; }
        }
        // 全黑深暗块保底吸附黑豆
        if(canSnapH7 && cellLab[i*3]<11 && Math.hypot(cellLab[i*3+1],cellLab[i*3+2])<14 && bestC!==h7IdxSnap){
          grid[i]=h7IdxSnap;
        } else {
          grid[i]=bestC;
        }
      }
    } else {
      for(let i=0;i<N;i++){
        if(isBg[i]) continue;
        if(twoTonePair){ grid[i] = cellLab[i*3] < otsuL ? twoTonePair[0] : twoTonePair[1]; continue; }
        const L0=cellLab[i*3], a0=cellLab[i*3+1], b0=cellLab[i*3+2];
        if(canSnapH7 && L0<14 && Math.hypot(a0,b0)<18){ grid[i]=h7IdxSnap; continue; }
        if(usePureWhiteAnchor && pureWhiteMask[i]){ grid[i]=h2PureIdx; continue; }
        grid[i] = pickPaletteColorDE2000([L0,a0,b0], chosenLabs, chosen, !isGrayInput);
      }
    }
    if(!twoTonePair && (state.colorStyle==='auto' || state.colorStyle==='clean') && !(state.sharpVote && !state.dither)){
      mergeCloseColors(grid, isGrayInput ? 4.5 : (state.colorStyle==='auto' ? 5.5 : 8));
      if(state.colorStyle==='auto' && !isGrayInput) absorbFringeColors(grid, W, H);
      if(state.denoise) denoiseGrid(grid, W, H);
      if((state.colorStyle==='auto' || state.maxColors>3) && !isGrayInput) pruneMinorGrays(grid, state.colorStyle==='auto');
    }
  }
  state.grid = grid;
  if(state.colorStyle==='auto'){
    const usedN = new Set(grid.filter(v=>v>=0)).size;
    $('cstyleHint').textContent = `已自动识别出 ${usedN} 种主色（上限 ${state.maxColors} 色）`;
  }
  restoreProgressForGrid();
  renderMaterials();
  updateCheckUI();
  updateUndoButtons();
  drawBoard();
}
