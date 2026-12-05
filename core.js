/* Geometry is independent of the screen and input event frequency. */
(function (root) {
  'use strict';
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function length(points) {
    return points.slice(1).reduce((sum, point, i) => sum + distance(points[i], point), 0);
  }
  // Tiny, densely reported stylus jitter must not count as repeated handwriting.
  // Radial sampling preserves intentional backtracking; the original ink is untouched.
  function measuredLength(points,step=2){
    if(points.length<2)return 0;
    let previous=points[0],total=0;
    for(let i=1;i<points.length-1;i++)if(distance(previous,points[i])>=step){total+=distance(previous,points[i]);previous=points[i];}
    return total+distance(previous,points[points.length-1]);
  }
  function resample(points, step = 2) {
    if (!points.length) return [];
    const result = [{ ...points[0] }];
    let carried = 0;
    for (let i = 1; i < points.length; i++) {
      let from = points[i - 1];
      const to = points[i];
      let span = distance(from, to);
      while (span > 0 && carried + span >= step) {
        const ratio = (step - carried) / span;
        from = { x: from.x + (to.x - from.x) * ratio,
          y: from.y + (to.y - from.y) * ratio,
          t: (from.t || 0) + ((to.t || 0) - (from.t || 0)) * ratio };
        result.push(from);
        span = distance(from, to);
        carried = 0;
      }
      carried += span;
    }
    const last = points[points.length - 1];
    if (distance(result[result.length - 1], last) > 0.001) result.push({ ...last });
    return result;
  }
  function pointToLine(point, a, b) {
    const square = distance(a, b) ** 2;
    const t = square ? Math.max(0, Math.min(1,
      ((point.x - a.x) * (b.x - a.x) + (point.y - a.y) * (b.y - a.y)) / square)) : 0;
    return distance(point, { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  }
  function nearest(point, line) {
    let value = Infinity;
    for (let i = 1; i < line.length; i++) value = Math.min(value, pointToLine(point, line[i - 1], line[i]));
    return line.length === 1 ? distance(point, line[0]) : value;
  }
  // Index the exact segments; testing a distance threshold does not require
  // finding the nearest segment anywhere else in the character.
  function envelope(line, tolerance) {
    const cell = Math.max(1, tolerance), limit = tolerance * tolerance;
    const buckets = new Map();
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i];
      const dx = b.x - a.x, dy = b.y - a.y;
      const segment = { x: a.x, y: a.y, dx, dy, square: dx * dx + dy * dy };
      for (let x = Math.floor(Math.min(a.x,b.x)/cell); x <= Math.floor(Math.max(a.x,b.x)/cell); x++)
        for (let y = Math.floor(Math.min(a.y,b.y)/cell); y <= Math.floor(Math.max(a.y,b.y)/cell); y++) {
          const key = x + ',' + y;
          if (!buckets.has(key)) buckets.set(key, []);
          buckets.get(key).push(segment);
        }
    }
    return point => {
      if (line.length === 1) return distance(point,line[0]) <= tolerance;
      const x = Math.floor(point.x/cell), y = Math.floor(point.y/cell);
      for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
        const segments = buckets.get((x + ox) + ',' + (y + oy));
        if (!segments) continue;
        for (const s of segments) {
          const px = point.x - s.x, py = point.y - s.y;
          const t = s.square ? Math.max(0,Math.min(1,(px*s.dx + py*s.dy)/s.square)) : 0;
          const ex = px - t*s.dx, ey = py - t*s.dy;
          if (ex*ex + ey*ey <= limit) return true;
        }
      }
      return false;
    };
  }
  // The introductory level checks only the broad shape, independent of position,
  // direction and writing size. It never changes the ink that is saved.
  function evaluateRelaxed(target,input){
    if(!input||input.length<2||measuredLength(input)<1)return {pass:false,msg:''};
    const shape=points=>{
      let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
      for(const p of points){minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);minY=Math.min(minY,p.y);maxY=Math.max(maxY,p.y);}
      const size=Math.max(maxX-minX,maxY-minY,1),cx=(minX+maxX)/2,cy=(minY+maxY)/2;
      const points48=resample(points,Math.max(length(points)/47,.001));
      return points48.map(p=>({x:(p.x-cx)/size,y:(p.y-cy)/size}));
    };
    const model=shape(target),user=shape(input),nearModel=envelope(model,.23),nearUser=envelope(user,.23);
    return user.filter(nearModel).length/user.length>=.60&&model.filter(nearUser).length/model.length>=.55
      ?{pass:true,msg:'かけたね'}:{pass:false,msg:'せんの かたちを たしかめてみよう'};
  }
  function evaluate(target, input, cfg) {
    if (target.length < 2) return { pass: false, msg: 'おてほんを もういちど ひらいてね' };
    if(cfg.relaxed)return evaluateRelaxed(target,input);
    if (!input || input.length < 2 || measuredLength(input) < 1) return { pass: false, msg: 'すこし せんを かいてみよう' };
    const start = input[0], end = input[input.length - 1];
    const a = target[0], b = target[target.length - 1];
    if (distance(start, b) + distance(end, a) + 2 < distance(start, a) + distance(end, b))
      return { pass: false, msg: 'ここから、こちらむきに かいてみよう' };
    if (distance(start, a) > cfg.startTol) return { pass: false, msg: 'はじめの しるしから かいてみよう' };
    if (distance(end, b) > cfg.startTol) return { pass: false, msg: 'もうすこし さきまで かいてみよう' };
    const ratio = measuredLength(input) / Math.max(1, length(target));
    if (ratio > cfg.maxRatio) return { pass: false, msg: 'ひとふでで、ゆっくり かいてみよう' };
    if (ratio < 0.55) return { pass: false, msg: 'せんの かたちを おもいだしてみよう' };
    const user = resample(input), model = resample(target);
    const nearTarget = envelope(target,cfg.dev), nearInput = envelope(input,cfg.dev);
    if (user.filter(nearTarget).length / user.length < cfg.validRatio)
      return { pass: false, msg: 'せんの かたちを たしかめてみよう' };
    if (model.filter(nearInput).length / model.length < cfg.minCoverage)
      return { pass: false, msg: 'せんの つづきを かいてみよう' };
    return { pass: true, msg: 'かけたね' };
  }
  const directionSensitive=char=>!!char&&'ぁぃぅぇぉゃゅょっゎゕゖァィゥェォャュョッヮヵヶー、。'.includes(char);
  function placeGlyphLines(char,lines,direction){
    if(char==='ー')return lines.map(line=>line.map(p=>direction==='vertical'?{...p,x:460-p.y,y:p.x}:{...p}));
    if(char==='、'||char==='。'){
      const points=lines.flat(),xs=points.map(p=>p.x),ys=points.map(p=>p.y);
      if(!points.length)return lines;
      const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys),scale=Math.min(1,460*.18/Math.max(maxX-minX,maxY-minY,1)),margin=460*.10;
      const x=direction==='vertical'?460-margin-maxX*scale:margin-minX*scale,y=direction==='vertical'?margin-minY*scale:460-margin-maxY*scale;
      return lines.map(line=>line.map(p=>({...p,x:p.x*scale+x,y:p.y*scale+y})));
    }
    const t=kanaPlacement(char,lines,direction);
    return lines.map(line=>line.map(p=>({...p,x:p.x*t.scale+t.x,y:p.y*t.scale+t.y})));
  }
  function kanaPlacement(char,lines,direction){
    if(!'ぁぃぅぇぉゃゅょっゎゕゖァィゥェォャュョッヮヵヶ'.includes(char)||!char)return {scale:1,x:0,y:0};
    let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
    for(const line of lines)for(const p of line){minX=Math.min(minX,p.x);minY=Math.min(minY,p.y);maxX=Math.max(maxX,p.x);maxY=Math.max(maxY,p.y);}
    if(!Number.isFinite(minX))return {scale:1,x:0,y:0};
    const scale=Math.min(1,460*.46/Math.max(maxX-minX,maxY-minY,1)),margin=460*.08;
    return direction==='vertical'?{scale,x:460-margin-maxX*scale,y:margin-minY*scale}:{scale,x:margin-minX*scale,y:460-margin-maxY*scale};
  }
  function pack(strokes, width, height) {
    return strokes.map(stroke => stroke.map(p => ({ x: p.x / width, y: p.y / height, t: Math.round(p.t || 0) })));
  }
  function unpack(strokes, width, height) {
    return strokes.map(stroke => stroke.map(p => ({ x: p.x * width, y: p.y * height, t: p.t || 0 })));
  }
  root.MonjiCore = { distance, length, measuredLength, resample, evaluate, kanaPlacement, placeGlyphLines, directionSensitive, pack, unpack };
  if (typeof module !== 'undefined') module.exports = root.MonjiCore;
})(globalThis);
