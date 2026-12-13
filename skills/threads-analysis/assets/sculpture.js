// The curve, light positions and material are local to this report.
function sculpture() {
  const cover = document.querySelector(".cover");
  const stage = cover.querySelector(".stage");
  const scene = stage.querySelector(".sculpt");
  const replay = cover.querySelector("#replay");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const timeline = {start:0, frame:0, visible:true, printing:false};
  const pointer = {x:0, y:0, targetX:0, targetY:0};
  const duration = 3250;
  const clamp = x => Math.max(0, Math.min(1, x));
  const ease = x => 1 - Math.pow(1 - clamp(x), 3);
  const smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const tau = 2 * Math.PI;

  // Control points follow the stroke from the outside to the inner curl.
  // The two passes at the crossing occupy different depth planes.
  const path = [
    [89,33,-1],
    [83,13,0, 70,5,2, 50,5,3],
    [23,5,4, 11,22,3, 11,50,0],
    [11,79,-3, 24,95,-5, 50,95,-3],
    [71,95,-1, 85,83,0, 85,69,0],
    [85,54,0, 72,47,-8, 54,47,-8],
    [43,47,-8, 35,52,-4, 35,60,-2],
    [35,68,0, 41,72,4, 50,72,5],
    [62,72,6, 68,64,8, 68,49,8],
    [68,35,8, 62,28,5, 51,28,4],
    [43,28,4, 38,31,4, 35,36,5]
  ];
  const samples = [];
  let totalLength = 0;
  function difference(a,b) { return a.map((v,i) => v-b[i]); }
  for (let i=1; i<path.length; i++) {
    const a = path[i-1].slice(-3);
    const b = path[i];
    for (let j=i===1?0:1; j<=52; j++) {
      const t=j/52, u=1-t;
      const point=a.map((v,k) =>
        v*u*u*u + 3*b[k]*t*u*u + 3*b[k+3]*t*t*u + b[k+6]*t*t*t - (k===2 ? 0 : 50));
      if (samples.length) totalLength += Math.hypot(...difference(point,samples.at(-1).point));
      samples.push({point,distance:totalLength});
    }
  }
  for (const [index,sample] of samples.entries()) {
    const next = samples[Math.min(samples.length-1,index+1)];
    const prev = samples[Math.max(0,index-1)];
    const direction = difference(next.point,prev.point);
    const length = Math.hypot(...direction);
    sample.tangent=direction.map(v=>v/length);
  }
  function atDistance(distance) {
    let i=1;
    while (i<samples.length-1 && samples[i].distance<distance) i++;
    const a=samples[i-1], b=samples[i];
    const t=clamp((distance-a.distance)/(b.distance-a.distance));
    return a.point.map((v,k)=>v+(b.point[k]-v)*t);
  }

  // A swept round cord, with a spherical tip at the current arclength.
  // Reflections move in world space as the user turns the sculpture.
  function metal(canvas) {
    const gl = canvas.getContext("webgl2", {
      antialias:true, alpha:true, preserveDrawingBuffer:true, powerPreference:"low-power"
    });
    if (!gl) return null;
    const vertex = `#version 300 es
      precision highp float;
      layout(location=0) in vec3 center;
      layout(location=1) in vec3 normal;
      layout(location=2) in float distanceAlong;
      uniform vec3 angles, tip;
      uniform float travel, zoom;
      out vec3 n, position;
      out float along;
      vec3 turn(vec3 p) {
        vec3 c=cos(angles), s=sin(angles);
        p.xz=mat2(c.y,-s.y,s.y,c.y)*p.xz;
        p.yz=mat2(c.x,s.x,-s.x,c.x)*p.yz;
        p.xy=mat2(c.z,s.z,-s.z,c.z)*p.xy;
        return p;
      }
      void main(){
        vec3 base=center;
        along=distanceAlong;
        if(distanceAlong < -1.5){base=tip;along=travel;}
        else if(distanceAlong < 0.0){along=0.0;}
        n=turn(normal);
        position=turn(base)+5.8*n;
        float perspective=1.0-position.z/390.0;
        gl_Position=vec4(position.xy*vec2(1.,-1.)*zoom/58., -position.z/116., perspective);
      }`;
    const fragment = `#version 300 es
      precision highp float;
      in vec3 n, position;
      in float along;
      uniform float travel, sweep, lightShift, drawing;
      out vec4 color;
      float stripe(float p,float radius,float feather){
        return 1.0-smoothstep(radius,radius+feather,abs(p));
      }
      void main(){
        if(along>travel+.005) discard;
        vec3 N=normalize(n);
        vec3 V=normalize(vec3(0.,0.,390.)-position);
        vec3 R=reflect(-V,N);
        float rim=pow(1.0-max(0.,dot(N,V)),2.5);
        float h=.54*R.x-.75*R.y+.28*R.z+lightShift;
        h+=.09*sin(position.y*.102+R.x*2.)+.1*sin(position.x*.06+R.z);
        vec3 ink=vec3(.065,.051,.33);
        vec3 blue=vec3(.15,.25,.93);
        vec3 lilac=vec3(.62,.62,1.);
        vec3 pearl=vec3(.99,.99,1.);
        vec3 col=mix(ink,blue,smoothstep(-.98,-.34,h));
        col=mix(col,lilac,smoothstep(-.87,-.51,h));
        col=mix(col,pearl,stripe(h+.44,.05,.16));
        col=mix(col,ink,smoothstep(-.4,-.1,h));
        col=mix(col,vec3(.39,.77,1.),smoothstep(-.08,.13,h));
        col=mix(col,pearl,smoothstep(.06,.35,h));
        col=mix(col,vec3(.46,.41,.93),smoothstep(.31,.93,h));
        col=mix(col,vec3(.77,.52,1.),stripe(h-.96,.05,.24));
        col=mix(col,vec3(.94,.76,1.),stripe(h+.85,.04,.12));
        col+=.32*vec3(.89,.96,1.)*stripe(h-.68,.04,.16);
        col+=.41*vec3(.52,.83,1.)*stripe(h+.18,.012,.052);
        col+=.42*vec3(.97,.73,.98)*stripe(h+.66,.016,.075);
        col+=.65*pow(max(0.,dot(R,normalize(vec3(-.48,-.58,.72)))),12.);
        col+=.48*vec3(1.,.51,.64)*pow(max(0.,dot(R,normalize(vec3(.7,.27,.59)))),9.);
        col+=.38*vec3(.5,.95,1.)*pow(max(0.,dot(R,normalize(vec3(-1.,-.05,-.28)))),5.);
        col=col*vec3(.89,.87,.98)+vec3(.018,.01,.018);
        col=mix(col,vec3(.84,.88,1.),rim*.84);
        // Occlusion on the recessed part of the crossing.
        float joint=length((position.xy-vec2(16.,-4.))/vec2(10.,14.));
        col*=1.-.54*(1.-smoothstep(-8.,2.,position.z))*(1.-smoothstep(.5,1.8,joint));
        float lead=exp(-abs(along-travel)*.085)*drawing;
        col=mix(col,vec3(.98,1.,1.),lead);
        float band=position.x+.53*position.y-sweep;
        col+=stripe(band,1.5,22.)*vec3(.46,.43,.61);
        color=vec4(col,1.);
      }`;
    const program=gl.createProgram();
    for (const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) return null;
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) return null;
    gl.useProgram(program);
    const uniform={};
    for(const name of ["angles","tip","travel","zoom","sweep","lightShift","drawing"]) {
      uniform[name]=gl.getUniformLocation(program,name);
    }
    const vertices=[],indices=[];
    const sides=36;
    function ring(point,distance,normal,join) {
      const base=vertices.length/7;
      for(let j=0;j<sides;j++){
        const a=tau*j/sides;
        vertices.push(...point,...normal(Math.cos(a),Math.sin(a)),distance);
        if(join){
          const here=base+j,next=base+(j+1)%sides;
          indices.push(here-sides,here,next,here-sides,next,next-sides);
        }
      }
    }
    for(const {point,distance,tangent:[x,y,z]} of samples){
      const d=Math.hypot(x,y);
      ring(point,distance,(c,s)=>[(-y*c-x*z*s)/d,(x*c-y*z*s)/d,d*s],distance>0);
    }
    const tubeCount=indices.length;
    for(const tag of [-1,-2]){
      for(let j=0;j<=20;j++){
        const angle=Math.PI*(j/20-.5);
        const r=Math.cos(angle);
        ring(samples[0].point,tag,(c,s)=>[r*c,r*s,Math.sin(angle)],j>0);
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
    for(const [location,size,offset] of [[0,3,0],[1,3,12],[2,1,24]]) {
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location,size,gl.FLOAT,false,28,offset);
    }
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0,0,0,0);
    gl.viewport(0,0,canvas.width,canvas.height);
    return state=>{
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform3fv(uniform.angles,state.angles);
      gl.uniform3fv(uniform.tip,state.tip);
      for(const key of ["travel","zoom","sweep","lightShift","drawing"]) {
        gl.uniform1f(uniform[key],state[key]);
      }
      gl.drawElements(gl.TRIANGLES,tubeCount,gl.UNSIGNED_SHORT,0);
      gl.drawElements(gl.TRIANGLES,indices.length-tubeCount,gl.UNSIGNED_SHORT,2*tubeCount);
    };
  }

  // Retain the same silhouette and timing on devices without WebGL.
  function drawCanvasCord(canvas) {
    const ctx=canvas.getContext("2d");
    const material=ctx.createLinearGradient(0,0,canvas.width,canvas.height);
    ["#6769fa","#d2f4ff","#ffffff","#a299f4","#e8f6ff","#88dfff"].forEach((color,i)=>
      material.addColorStop(i/5,color));
    return state=>{
      ctx.clearRect(0,0,canvas.width,canvas.height);
      const cord=new Path2D();
      for(const sample of samples){
        if(sample.distance>state.travel)break;
        cord.lineTo(...project(sample.point,state,canvas.width));
      }
      cord.lineTo(...project(state.tip,state,canvas.width));
      ctx.lineCap=ctx.lineJoin="round";
      for(const [color,size] of [["#4540b7",12],[material,11],["#ffffffa0",4]]){
        ctx.strokeStyle=color;
        ctx.lineWidth=canvas.width*state.zoom*size/116;
        ctx.stroke(cord);
      }
    };
  }
  let surface=scene.querySelector("canvas");
  let drawCord=metal(surface);
  function fallback(){
    const replacement=surface.cloneNode(false);
    surface.replaceWith(replacement);
    surface=replacement;
    drawCord=drawCanvasCord(surface);
  }
  if(!drawCord) fallback();
  else surface.addEventListener("webglcontextlost",()=>{ fallback();invalidate(); });

  // Project highlights with the same camera and rotation used for the mesh.
  function project([x,y,z],state,size){
    const [pitch,yaw,roll]=state.angles;
    const c=Math.cos, s=Math.sin;
    [x,z]=[x*c(yaw)+z*s(yaw),z*c(yaw)-x*s(yaw)];
    [y,z]=[y*c(pitch)-z*s(pitch),z*c(pitch)+y*s(pitch)];
    const scale=state.zoom*size/116/(1-z/390);
    return [size/2+scale*(x*c(roll)-y*s(roll)),size/2+scale*(x*s(roll)+y*c(roll))];
  }

  const back=stage.querySelector("#waves").getContext("2d");
  const front=stage.querySelector("#filaments").getContext("2d");
  let width,height,left,top,size;
  function resize(){
    const bounds=stage.getBoundingClientRect();
    const box=scene.getBoundingClientRect();
    width=bounds.width;
    height=bounds.height;
    left=box.left-bounds.left;
    top=box.top-bounds.top;
    size=box.width;
    const density=Math.min(window.devicePixelRatio || 1,2);
    for (const ctx of [back,front]) {
      ctx.canvas.width=Math.round(width*density);
      ctx.canvas.height=Math.round(height*density);
      ctx.setTransform(density,0,0,density,0,0);
    }
  }

  function bloom(ctx,x,y,r,color){
    const halo=ctx.createRadialGradient(x,y,0,x,y,r);
    halo.addColorStop(0,color);
    halo.addColorStop(1,color.slice(0,7)+"00");
    ctx.fillStyle=halo;
    ctx.fillRect(x-r,y-r,2*r,2*r);
  }
  function glint(ctx,x,y,r,alpha){
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(-.18);
    ctx.globalAlpha=alpha;
    bloom(ctx,0,0,r*1.9,"#b7edffdc");
    ctx.fillStyle="#ffffff";
    ctx.beginPath();
    ctx.moveTo(0,-r);
    ctx.quadraticCurveTo(r*.055,-r*.08,r*.82,0);
    ctx.quadraticCurveTo(r*.06,r*.08,0,r);
    ctx.quadraticCurveTo(-r*.055,r*.08,-r*.82,0);
    ctx.quadraticCurveTo(-r*.055,-r*.08,0,-r);
    ctx.fill();
    ctx.restore();
  }

  // These strands are projected ribbons. Adjacent strands share a curve,
  // but each changes its bend as it rolls past the hero.
  function ribbons(time,phase){
    const compact=width<520;
    const wave=Math.sin(phase);
    const swell=height*(.11*wave+.06*pointer.y);
    const lift=height*(1-ease(time/1050))*.8;
    const start=width*(compact ? .4 : .29);
    const end=width*1.1;
    const span=end-start;
    const palette=back.createLinearGradient(start,0,end,0);
    palette.addColorStop(0,"#baa6ff00");
    palette.addColorStop(.2,"#907bff62");
    palette.addColorStop(.39,"#f0beffeb");
    palette.addColorStop(.55,"#a6e4ffeb");
    palette.addColorStop(.75,"#efe3ffbd");
    palette.addColorStop(.95,"#96f8ff");
    palette.addColorStop(1,"#c2ebff65");
    back.save();
    back.globalCompositeOperation="lighter";
    back.strokeStyle=palette;
    for(let j=0;j<72;j++){
      const u=j/71;
      const crest=height*(.49-.28*u)+swell+lift;
      const sag=height*(.39+1.14*u)-swell+lift;
      const bend=span*.04*Math.sin(phase+u*2.2);
      back.beginPath();
      back.moveTo(start,height*(1.21-.14*u)+lift);
      back.bezierCurveTo(start+span*.30+bend,crest,
        start+span*.29,sag,start+span*.53,height*(.36+.47*u)+lift);
      back.bezierCurveTo(start+span*.76, height*(.06+1.18*u)+swell,
        start+span*.91-bend,height*(1.18-.97*u)+lift, end, height*(-.32+.70*u));
      back.globalAlpha=.12+.17*(.5+.5*Math.sin(u*8+phase*1.8))+.27*Math.pow(u,14);
      back.lineWidth=j%18===0?1.1:.6;
      back.stroke();
    }
    back.restore();
  }

  // One bright thread follows a tilted orbit. Its front and rear segments
  // are painted on opposite sides of the cord so it actually wraps around it.
  function orbit(phase,time) {
    const cx=left+size*.50, cy=top+size*.54;
    const moving=1-smooth((time-1550)/1150);
    const tilt=-.35-.085*Math.sin(phase)+pointer.y*.06;
    const arc=(ctx,near)=>{
      ctx.save();
      ctx.translate(cx,cy);
      ctx.rotate(tilt);
      const radius=size*(.91+.055*Math.cos(phase));
      const squash=size*(.235+.038*Math.sin(phase*1.3));
      const gradient=ctx.createLinearGradient(-radius,0,radius,0);
      for(const [stop,color] of [[0,"#b7cbff08"],[.14,"#fcadff98"],[.34,"#fad9ffef"],[.49,"#f4fbff"],[.76,"#90edffcd"],[1,"#75dfff08"]])gradient.addColorStop(stop,color);
      ctx.strokeStyle=gradient;
      const begin=near?0:Math.PI;
      const finish=begin+Math.PI;
      for(let strand=0;strand<13;strand++){
        const u=strand/12;
        ctx.beginPath();
        ctx.ellipse(0,0,radius+u*18,Math.max(.1,squash-u*11),-u*.052,begin,finish);
        ctx.globalAlpha=strand===0 ? .75 : (.38-.24*u);
        ctx.lineWidth=strand===0?1.4:.52;
        ctx.stroke();
      }
      const angle=(time*.0047+Math.PI*1.15)%tau;
      if(moving>0 && angle>=begin && angle<finish){
        for(let i=0;i<20;i++){
          const end=angle-i*.024;
          if(end<begin) break;
          ctx.beginPath();
          ctx.ellipse(0,0,radius,squash,0,Math.max(begin,end-.027),end);
          ctx.lineWidth=2.2;
          ctx.strokeStyle="#fff";
          ctx.globalAlpha=(1-i/20)*moving;
          ctx.stroke();
        }
        glint(ctx,radius*Math.cos(angle),squash*Math.sin(angle),size*.068,moving);
      }
      ctx.restore();
    };
    arc(back,false);
    arc(front,true);
  }
  // The tip sheds a short fan of light along its actual curved path.
  function wake(state){
    if(!state.drawing || !state.travel)return;
    const span=Math.min(state.travel,70);
    back.save();
    back.globalCompositeOperation="lighter";
    for(let i=0;i<28;i++){
      const u=i/28;
      const [x,y]=project(atDistance(state.travel-span*u),state,size);
      const a=u*8+state.travel*.05;
      const r=size*(.035+.112*u);
      const scale=u*(1-u)*state.drawing;
      for(let j=0;j<3;j++){
        const angle=a+j*tau/3;
        const px=left+x+Math.cos(angle)*r,py=top+y+Math.sin(angle)*r;
        back.globalAlpha=scale*(1.6+Math.cos(i*12+j));
        back.fillStyle=j===0?"#fac4ff":"#acfdff";
        back.beginPath();
        back.arc(px,py,size*(i%7===0 ? .007 : .0035),0,tau);
        back.fill();
      }
    }
    back.restore();
  }
  function render(time){
    if (!stage.isConnected || !size || !width || !height) return;
    const settled=smooth((time-1350)/1800);
    const phase=2.35*(1-settled)*Math.sin(time*.0016)+.38+pointer.x*.24;
    const progress=clamp((time-60)/1400);
    const travel=totalLength*(1-(1-progress)**1.45);
    const swing=1-ease(time/1790);
    const state={
      travel, tip:atDistance(travel),
      angles:[-.10+.25*pointer.y-.28*swing,.27+.36*pointer.x-1.34*swing,
        -.21+.11*pointer.x+.68*swing+.06*(1-settled)*Math.sin(time*.0037)],
      zoom:1-.22*swing+.044*Math.sin(smooth((time-650)/1440)*Math.PI),
      sweep:210*smooth((time-1150)/1120)-105,
      lightShift:.18*pointer.x-.14*pointer.y+.11*Math.sin(time*.004)*(1-settled),
      drawing:1-smooth((time-1300)/240)
    };
    back.clearRect(0,0,width,height);
    front.clearRect(0,0,width,height);
    back.globalCompositeOperation="lighter";
    bloom(back,left+size*.68,top+size*.37,size*.77,"#9472f990");
    bloom(back,width*(.42+.67*ease(time/1880)),height*.94,size*1.06,"#3e8dff8c");
    back.globalCompositeOperation="source-over";
    ribbons(time,phase);
    wake(state);
    drawCord(state);
    orbit(phase,time);
    for(const [x,y,r] of [[.9,.12,4],[.49,.81,3],[.96,.73,6],[.61,.26,7],[.54,.55,2.8]]){
      if(x<.71 && (width<700 || (x<.56 && y<.72)))continue;
      glint(front,x*width,y*height,r,.58+.3*Math.sin(x*74+phase*4));
    }
    if(state.drawing>0) {
      const [x,y]=project(state.tip,state,size);
      glint(front,left+x,top+y,size*.094,state.drawing);
    }
    const [gx,gy]=project(samples[75].point,state,size);
    glint(front,left+gx,top+gy,size*(.028+.046*stripePeak(time)),.83);
  }
  function stripePeak(time){return Math.exp(-(((time-1630)/270)**2));}

  // Stop the clock at rest and while hidden. Interactive tilt only requests
  // frames between a pointer change and its damped resting angle.
  function invalidate(){
    if (!timeline.frame && timeline.visible && stage.isConnected && size && !document.hidden) {
      timeline.frame=requestAnimationFrame(tick);
    }
  }
  function tick(now){
    timeline.frame=0;
    const time=reduced.matches||timeline.printing?duration:Math.min(duration,Math.max(0,now-timeline.start));
    const still=timeline.printing || reduced.matches;
    for(const axis of ["x","y"]){
      const target=axis==="x"?pointer.targetX:pointer.targetY;
      pointer[axis]=still?0:pointer[axis]+(target-pointer[axis])*.17;
    }
    render(time);
    if(time<duration||(!still&&Math.hypot(pointer.targetX-pointer.x,pointer.targetY-pointer.y)>.002))invalidate();
  }
  function restart(){
    timeline.start=performance.now();
    replay.hidden=reduced.matches;
    invalidate();
    if(!reduced.matches) animateBreakdown();
  }
  replay.append(icon("replay"));
  replay.addEventListener("click",restart);
  cover.addEventListener("pointermove",event=>{
    if(event.pointerType==="touch"||reduced.matches)return;
    const box=cover.getBoundingClientRect();
    pointer.targetX=(event.clientX-box.left)/box.width-.5;
    pointer.targetY=(event.clientY-box.top)/box.height-.5;
    invalidate();
  });
  cover.addEventListener("pointerleave",()=>{
    pointer.targetX=pointer.targetY=0;
    invalidate();
  });
  addEventListener("beforeprint",()=>{timeline.printing=true;render(duration);});
  addEventListener("afterprint",()=>{timeline.printing=false;invalidate();});
  document.addEventListener("visibilitychange",invalidate);
  reduced.addEventListener("change",restart);
  new ResizeObserver(()=>{resize();invalidate();}).observe(stage);
  new IntersectionObserver(([entry])=>{
    timeline.visible=entry.isIntersecting;
    if (timeline.visible) invalidate();
  }).observe(stage);
  resize();
  scene.classList.add("ready");
  restart();
}
