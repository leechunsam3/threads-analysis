// The upper panel is one scene. The background and foil highlights use the same three palettes.
function mountIntro() {
  const surface = document.getElementById("art");
  const canvas = document.getElementById("scene");
  const overlay = document.getElementById("stars");
  const ctx = overlay.getContext("2d");
  const gl = canvas.getContext("webgl2", {alpha:false,antialias:true,powerPreference:"low-power"});
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const tau = 2 * Math.PI;
  const clamp = (n, min=0, max=1) => Math.max(min, Math.min(n,max));
  const colors = {
    ChatGPT: [[1,.244,.09],[.92,.125,.49],[.29,.18,1]],
    Claude: [[1,.51,.025],[1,.105,.075],[.63,.05,.48]],
    Gemini: [[.12,.99,.85],[.03,.37,1],[.63,.14,1]]
  };
  const palette = colors.ChatGPT.map(c=>c.slice());
  let target = colors.ChatGPT;
  const touch = {x:0,y:0,aimX:0,aimY:0,yaw:0,speed:0};
  let width, height, density, center, size;
  let start = performance.now(), last = 0, burst = -5000, nextFrame = 0;
  let visible = true, tracking, turn = 0, turnOrigin = 0, spinStart = -5000;
  let background, objects;
  const stars = Array.from({length:78}, (_,i)=>({
    x: (i*.61803398875 + .039) % 1,
    y: .136 + .81 * (Math.sin(i*117.61)*.5+.5),
    seed:i*1.285, radius:.35+.8*(i%7)/7
  }));
  const sparkles = [[-.67,-.25,9],[.44,-.45,5],[.74,.1,8],[-.51,.32,6],[.48,.44,3]];

  function program(vertex,fragment,uniformNames) {
    const id = gl.createProgram();
    for (const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(id,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(id);
    if (!gl.getProgramParameter(id,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(id));
    const locations = {};
    for (const key of uniformNames) locations[key] = gl.getUniformLocation(id,key);
    return {id,...locations};
  }

  function aurora() {
    const shader = program(`#version 300 es
      out vec2 uv;
      void main(){
        vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
        uv = vec2(p.x,1.-p.y);
        gl_Position = vec4(2.*p-1.,.98,1.);
      }`,`#version 300 es
      precision highp float;
      in vec2 uv;
      uniform vec3 warm, rose, violet;
      uniform float time, flash, entry;
      uniform vec2 cursor;
      out vec4 outColor;
      float noise(vec2 p){
        vec3 q = fract(p.xyx * vec3(.1031,.11369,.13787));
        q += dot(q,q.yzx + 19.19);
        return fract((q.x+q.y)*q.z);
      }
      float band(float d, float width) {return exp(-abs(d)/width);}
      void main() {
        vec2 p = uv + cursor*vec2(.027,.054);
        float x=p.x, y=p.y;
        float t=time*.57;
        float bend = sin(5.7*x+.49*sin(t)+.1)*.128;
        float sway = .058*sin(8.0*x-t*.85) + (1.-entry)*.20;
        float crest=.51-bend+sway+.19*(x-.45);
        float d=y-crest;
        float e=y-.54+.188*sin(x*5.4+2.4+t*.48)-.11*cos(2.45*x+t*.63);
        float f=y-.53+.23*cos(4.7*x+.34*sin(t)+.6);
        vec3 base = vec3(.055,.051,.078);
        vec3 red = mix(warm,rose,smoothstep(.1,.6,x));
        vec3 sky = mix(rose,violet,smoothstep(.29,.86,x));
        vec3 color=base + vec3(.024,.015,.045);
        color += .43*violet*band(e,.166) + .2*rose*band(f,.29);
        color += (.65+.2*flash)*sky*band(d,.21);
        float warp = (.1+.08*sin(x*5.+t))*sin(x*4.6+t*.6);
        float light = d + .04*sin(6.*x+sin(t));
        color += 1.17*red*band(light,.079+.04*sin(5.8*x+t*.7));
        color += vec3(1.,.76,.55)*band(light,.026)*.83;
        color += .83*violet*band(e,.06);
        color += .43*vec3(.51,.75,1.)*band(e,.017);
        float phase = (d+.013*sin(17.*x+t))*95.0/(1.3+sin(5.1*x+t*.26));
        float fiber = pow(.5+.5*cos(phase),7.);
        color += .35*fiber*band(light-.02,.13)*mix(warm,vec3(.98,.84,1.),x);
        float line = e+.14*sin(4.*x+t*.53)+warp;
        color += .29*vec3(1.,.82,.96)*band(line,.0016);
        color += .17*vec3(1.,.71,.87)*band(line-.016,.0014);
        color += .38*violet*band(line,.09);
        color += .17*rose*band(f,.14);
        color += (.23+flash*.36)*vec3(1.,.76,.64)*band(light+flash*.12,.14);
        float mask = smoothstep(.02,.38,uv.y)*(1.-smoothstep(.59,1.0,uv.y));
        vec2 island=(uv-vec2(.5,.55))*vec2(1.8,1.18);
        color *= .61+.31*smoothstep(.09,.54,length(island));
        color = mix(base,color,mask);
        color += (noise(gl_FragCoord.xy)-.5)*(.049+.071*mask)*(1.-smoothstep(.82,.99,uv.y));
        outColor = vec4(color,1.);
      }`,["warm","rose","violet","time","flash","entry","cursor"]);
    return (time,flash,entry) => {
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(shader.id);
      gl.uniform3fv(shader.warm,palette[0]);
      gl.uniform3fv(shader.rose,palette[1]);
      gl.uniform3fv(shader.violet,palette[2]);
      gl.uniform1f(shader.time,time);
      gl.uniform1f(shader.flash,flash);
      gl.uniform1f(shader.entry,entry);
      gl.uniform2f(shader.cursor,touch.x,touch.y);
      gl.drawArrays(gl.TRIANGLES,0,3);
    };
  }

  // Mesh coordinates use screen-oriented Y. Each object has a separate surface material.
  function geometry() {
    const vertices=[], indices=[], parts={};
    let begin = 0;
    function finish(name) {
      parts[name]={offset:begin*2,count:indices.length-begin};
      begin=indices.length;
    }
    function ring(count, param, join) {
      const base=vertices.length/6;
      for (let i=0;i<count;i++) {
        const [position,normal] = param(i*tau/count);
        vertices.push(...position,...normal);
        if(join) {
          const a=base+i, b=base+(i+1)%count;
          indices.push(a-count,a,b,b,a-count,b-count);
        }
      }
    }
    function ellipsoid(origin,rx,ry,rz) {
      for(let i=0;i<=28;i++) {
        const angle=(i/28-.5)*Math.PI;
        ring(48,theta=>{
          const x=Math.cos(angle)*Math.cos(theta),y=Math.cos(angle)*Math.sin(theta),z=Math.sin(angle);
          return [[origin[0]+rx*x,origin[1]+ry*y,origin[2]+rz*z],[x/rx,y/ry,z/rz]];
        },i>0);
      }
    }
    // Centerline of the Threads curl, recessed at the crossing.
    const curves = [
      [89,33,-1], [83,13,0,70,5,2,50,5,3], [23,5,4,11,22,3,11,50,0],
      [11,79,-3,24,95,-5,50,95,-3], [71,95,-1,85,83,0,85,69,0],
      [85,54,0,72,47,-8,54,47,-8], [43,47,-8,35,52,-4,35,60,-2],
      [35,68,0,41,72,4,50,72,5], [62,72,6,68,64,8,68,49,8],
      [68,35,8,62,28,5,51,28,4], [43,28,4,38,31,4,35,36,5]
    ];
    const points=[];
    for(let i=1;i<curves.length;i++) {
      const a=curves[i-1].slice(-3), b=curves[i];
      for(let j=i===1?0:1;j<=34;j++) {
        const t=j/34, u=1-t;
        points.push(a.map((p,k)=>p*u*u*u+3*b[k]*t*u*u+3*b[k+3]*t*t*u+b[k+6]*t*t*t-(k===2?0:50)));
      }
    }
    const cordRadius=6.35;
    points.forEach((point,i)=>{
      const prev=points[Math.max(i-1,0)],next=points[Math.min(i+1,points.length-1)];
      const d=next.map((p,k)=>p-prev[k]);
      const len=Math.hypot(...d),[x,y,z]=d.map(n=>n/len),r=Math.hypot(x,y);
      ring(40,angle=>{
        const c=Math.cos(angle),s=Math.sin(angle);
        const n=[(-y*c-x*z*s)/r,(x*c-y*z*s)/r,r*s];
        return [point.map((p,k)=>p+cordRadius*n[k]),n];
      },i>0);
    });
    ellipsoid(points[0],cordRadius,cordRadius,cordRadius);
    ellipsoid(points.at(-1),cordRadius,cordRadius,cordRadius);
    finish("logo");

    // An inflated heart from two lobes and a rounded point.
    function heart(u,v) {
      const a=Math.sin(u), b=Math.cos(u);
      const contour=Math.cos(v)**5;
      const x=15.8*a*(1-contour)+15.7*a*a*a*contour;
      const y=-13*b+contour*(4.4*Math.cos(2*u)+1.5*Math.cos(3*u)+.9*Math.cos(4*u)-1.7);
      const puff=Math.cos(v);
      return [x*puff, y*puff, 9.2*Math.sin(v)];
    }
    for(let j=0;j<=40;j++) {
      const v=Math.PI*(j/40-.5);
      ring(92,u=>{
        const pos=heart(u,v);
        const du=heart(u+.018,v).map((p,i)=>p-heart(u-.018,v)[i]);
        const dv=heart(u,v+.018).map((p,i)=>p-heart(u,v-.018)[i]);
        const [a,b,c]=du,[d,e,f]=dv;
        const normal=[b*f-c*e,c*d-a*f,a*e-b*d];
        if (Math.abs(Math.cos(v))<.001) return [pos,[0,0,Math.sign(v)]];
        const length=Math.hypot(...normal);
        return [pos,normal.map(n=>n/(length||1))];
      }, j>0);
    }
    finish("heart");
    ellipsoid([0,0,0],17,14,7.8);
    for(let j=0;j<=16;j++) {
      const t=j/16;
      ring(28,a=>{
        const radius=5.6*(1-t);
        return [[-5-7*t+Math.cos(a)*radius,9+7*t,Math.sin(a)*radius*.72],
                [Math.cos(a),.64+.84*Math.cos(a),Math.sin(a)*1.4]];
      },j>0);
    }
    finish("comment");
    for(const offset of [-7,0,7]) ellipsoid([offset,0,offset?7.3:8.05],1.91,1.91,1.42);
    finish("dots");
    return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices),parts};
  }

  function createObjects() {
    const shader=program(`#version 300 es
      precision highp float;
      layout(location=0) in vec3 point;
      layout(location=1) in vec3 normal;
      uniform vec3 angles;
      uniform vec2 pivot, unit;
      out vec3 n, position;
      vec3 rotate3(vec3 p) {
        vec3 c=cos(angles),s=sin(angles);
        p.xz=mat2(c.y,-s.y,s.y,c.y)*p.xz;
        p.yz=mat2(c.x,s.x,-s.x,c.x)*p.yz;
        p.xy=mat2(c.z,s.z,-s.z,c.z)*p.xy;
        return p;
      }
      void main() {
        n = rotate3(normal);
        position = rotate3(point);
        float w = 1.-position.z/380.;
        gl_Position=vec4(pivot*w + position.xy*unit,-position.z/90.,w);
      }`,`#version 300 es
      precision highp float;
      in vec3 n,position;
      uniform vec3 warm,rose,violet;
      uniform float material,time,shine;
      out vec4 frag;
      float strip(float d,float radius,float edge) {
        return 1.-smoothstep(radius,radius+edge,abs(d));
      }
      void main() {
        vec3 N=normalize(n);
        vec3 V=normalize(vec3(0.,0.,380.)-position);
        vec3 R=reflect(-V,N);
        float fresnel = pow(1.-clamp(dot(N,V),0.,1.),2.6);
        vec3 ivory=vec3(1.,.965,.94);
        vec3 col;
        float h=.36*R.x-.84*R.y+.31*R.z+.14*sin(.065*position.x+.04*position.y+R.x*2.+time*.5);
        if (material<.5) {
          vec3 dark=vec3(.053,.021,.16);
          vec3 steel=mix(violet,vec3(.45,.61,.99),.63);
          col=mix(dark,steel,smoothstep(-1.05,-.76,h));
          col=mix(col,mix(rose,vec3(.91,.56,1.),.5),smoothstep(-.83,-.64,h));
          col=mix(col,ivory,strip(h+.57,.032,.12));
          col=mix(col,vec3(.1,.045,.27),smoothstep(-.56,-.27,h));
          col+=mix(warm,rose,.45)*strip(h+.25,.011,.09)*.9;
          col=mix(col,steel,smoothstep(-.23,-.03,h));
          col=mix(col,vec3(.86,.79,.98),smoothstep(-.03,.28,h));
          col=mix(col,ivory,strip(h-.28,.1,.2));
          col=mix(col,mix(steel,rose,.24),smoothstep(.32,.86,h));
          col=mix(col,vec3(1.,.8,.66),strip(h-1.,.06,.22)*.85);
          col+=vec3(.38,.75,.99)*strip(h+.096,.017,.091)*.87;
          col+=vec3(1.,.65,.56)*strip(h-.56,.023,.14)*.68;
          col+=.59*strip(h+.86,.005,.043);
          col+=.55*strip(h-.79,.007,.046);
          float joint=length((position.xy-vec2(15.,-5.))/vec2(10.,13.));
          col*=1.-.59*(1.-smoothstep(-9.,3.,position.z))*(1.-smoothstep(.33,1.53,joint));
          col=mix(col,vec3(.97,.91,1.),fresnel*.79);
          col=col*vec3(.92,.90,.97)+.62*strip(position.x+.72*position.y-shine,1.,14.);
        } else if (material<2.5) {
          vec3 tint = material<1.5 ? mix(warm,rose,.28) : mix(violet,vec3(.5,.5,1.),.53);
          vec3 lit = material<1.5 ? vec3(1.,.53,.53) : vec3(.63,.86,1.);
          float diffuse=clamp(dot(N,normalize(vec3(-.45,-.7,1.))),0.,1.);
          col=mix(.24*tint,tint,.14+.78*diffuse);
          col+=lit*.33*pow(diffuse,4.);
          col+=lit*.44*strip(h+.59,.028,.22);
          col+=lit*.21*strip(h-.39,.12,.21);
          col+=.55*pow(max(0.,dot(R,normalize(vec3(.66,-.65,.61)))),13.);
          col+=fresnel*ivory*.81;
        } else {
          col=ivory*.81+.25*max(0.,dot(N,V));
        }
        col+=.98*pow(max(0.,dot(R,normalize(vec3(-.43,-.7,.58)))),20.);
        col+=.8*pow(max(0.,dot(R,normalize(vec3(.85,.31,-.69)))),13.);
        frag=vec4(col,1.);
      }`,["angles","pivot","unit","material","time","shine","warm","rose","violet"]);
    const mesh=geometry();
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,mesh.vertices,gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.indices,gl.STATIC_DRAW);
    for(const index of [0,1]) {
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(index,3,gl.FLOAT,false,24,index*12);
    }
    function draw(name,material,dx,dy,scale,angles) {
      gl.uniform3fv(shader.angles,angles);
      gl.uniform2f(shader.pivot,dx*size*2/width,1-(center+dy*size)*2/height);
      gl.uniform2f(shader.unit,scale*size/width/50,-scale*size/height/50);
      gl.uniform1f(shader.material,material);
      const part=mesh.parts[name];
      gl.drawElements(gl.TRIANGLES,part.count,gl.UNSIGNED_SHORT,part.offset);
    }
    return function paint(time,phase,lift,scale,angles,shine,energy) {
      gl.enable(gl.DEPTH_TEST);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(shader.id);
      gl.uniform1f(shader.time,time);
      gl.uniform1f(shader.shine,shine);
      gl.uniform3fv(shader.warm,palette[0]);
      gl.uniform3fv(shader.rose,palette[1]);
      gl.uniform3fv(shader.violet,palette[2]);
      draw("logo",0,.035*touch.x,lift,scale,angles);
      const kick=Math.sin(phase*Math.PI);
      const bounce=Math.sin(time*1.29);
      draw("heart",1,.684+.036*bounce-.048*touch.x+kick*.09,-.215+.044*Math.sin(time*1.75)-.055*touch.y,
        (.81+energy*.13)*phase,[-.24,.28*Math.cos(time)+touch.x*.42,.26+.19*bounce+.75*kick]);
      const x=-.71+.025*Math.cos(time)-.055*touch.x-.1*kick;
      const y=.115+.04*Math.cos(time*1.84)-.04*touch.y;
      const chatAngles=[-.1+.3*touch.y,-.27+.25*bounce-.38*touch.x,-.22+.13*Math.sin(time*1.2)-.58*kick];
      draw("comment",2,x,y,.84*phase,chatAngles);
      draw("dots",3,x,y,.84*phase,chatAngles);
    };
  }

  function flare(x,y,r,opacity) {
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(.22);
    ctx.globalAlpha=clamp(opacity);
    const glow=ctx.createRadialGradient(0,0,0,0,0,2.7*r);
    glow.addColorStop(0,"#fffafaac");
    glow.addColorStop(.28,"#fff0e633");
    glow.addColorStop(1,"#fff0e600");
    ctx.fillStyle=glow;
    ctx.fillRect(-3*r,-3*r,6*r,6*r);
    ctx.beginPath();
    ctx.moveTo(0,-r*1.26);
    for(let j=0;j<4;j++) {
      ctx.quadraticCurveTo(r*.08,-r*.08,r*1.26,0);
      ctx.rotate(Math.PI/2);
    }
    ctx.fillStyle="#fff";
    ctx.fill();
    ctx.restore();
  }
  function paintLight(time,phase,energy,lift) {
    ctx.clearRect(0,0,width,height);
    ctx.fillStyle="white";
    for (const star of stars) {
      const x=star.x*width+Math.cos(star.seed+time*.8)*4;
      const y=star.y*height+6*Math.sin(star.seed+time*.65);
      if (Math.hypot(x-width/2,y-center)<size*.51) continue;
      ctx.globalAlpha=.17+.46*(.5+.5*Math.sin(time*1.4+star.seed));
      ctx.beginPath();
      ctx.arc(x,y,star.radius,0,tau);
      ctx.fill();
    }
    ctx.globalAlpha=1;
    for (const [i,[x,y,r]] of sparkles.entries()) {
      const wiggle=Math.cos(1.8*time+i*3);
      flare(width*.5+size*(x-.048*touch.x),center+size*(y+.027*wiggle-.04*touch.y),
        (r+2*wiggle)*size/176*phase,.82+.25*wiggle);
    }
    flare(width*.5+size*(-.34+.035*touch.x),center+size*(-.264+lift),
      size*(.045+.039*energy),.58+.39*Math.cos(time*2));
    if (energy>.001) {
      const progress=1-energy;
      for (let i=0;i<34;i++) {
        const a=i*2.4+progress*.32;
        const d=size*(.34+progress*(.41+(i%5)*.087));
        const x=width*.5+Math.cos(a)*d,y=center+Math.sin(a)*d*.8;
        flare(x,y,(1+i%5)*energy,energy);
      }
    }
  }
  function resize() {
    const rect=surface.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    width=rect.width;
    height=rect.height;
    density=Math.min(window.devicePixelRatio||1,2);
    for (const layer of [canvas,overlay]) {
      layer.width=Math.round(width*density);
      layer.height=Math.round(height*density);
    }
    const inset=parseFloat(getComputedStyle(document.querySelector(".mast")).top)||0;
    size=Math.min(width*.46,(height-inset)*.638);
    center=(height+inset)*.5+21;
    ctx.setTransform(density,0,0,density,0,0);
    if(gl) gl.viewport(0,0,canvas.width,canvas.height);
    wake();
  }
  function wake() {
    if (!nextFrame && visible && !document.hidden) nextFrame=requestAnimationFrame(tick);
  }
  function tick(now) {
    nextFrame=0;
    if(!visible || document.hidden || !width) return;
    const still=reduced.matches;
    const elapsed=Math.max(0,now-start);
    const sinceBurst=Math.max(0,now-burst);
    const playing = elapsed<2100 || sinceBurst<1450 || tracking ||
      Math.abs(touch.x-touch.aimX)+Math.abs(touch.y-touch.aimY)>.004;
    if (!still && !playing && now-last<31) return wake();
    const dt=clamp((now-last)/1000,.002,.08);
    last=now;
    const time=still?1.1:elapsed/1000;
    const phase=still?1:1-(1-clamp(elapsed/1170))**4;
    const energy=still?0:1-clamp(sinceBurst/920);
    const amount=still?1:1-Math.exp(-dt*8);
    for(let i=0;i<3;i++) for(let j=0;j<3;j++) palette[i][j]+=(target[i][j]-palette[i][j])*amount;
    touch.x+=(touch.aimX-touch.x)*amount;
    touch.y+=(touch.aimY-touch.y)*amount;
    const spin = clamp((now-spinStart)/940);
    const spinEase = 1 - (1-spin)**4 * (1+4*spin);
    turn = turnOrigin + (tau-turnOrigin)*spinEase;
    if(!tracking) {
      touch.yaw+=touch.speed*dt;
      touch.speed*=Math.exp(-dt*7);
      touch.yaw*=Math.exp(-dt*4.5);
    }
    const lift=.026*Math.sin(time*1.65)+.02*touch.y+(1-phase)*.29;
    const scale=.984+.14*Math.sin(phase*Math.PI)-.45*(1-phase)+.078*energy;
    const angles=[
      -.12+.14*Math.sin(time*1.1)-.37*touch.y,
      .21+.17*Math.cos(time*1.38)+touch.x*.38+touch.yaw+turn-2.15*(1-phase),
      -.21+.081*Math.cos(time*1.4)+.13*touch.x+.56*(1-phase)
    ];
    const shine=still?118:clamp((elapsed-610)/1020)*240-120;
    if (objects) {
      background(time,energy,phase);
      objects(time,phase,lift,scale,angles,shine,energy);
    } else if (!still) {
      const tilt = 3*touch.x+touch.yaw*2+Math.sin(turn)*4;
      surface.querySelector(".art-fallback").style.transform =
        "scale("+(1.07+energy*.09)+") rotate("+tilt+"deg)";
    }
    paintLight(time,phase,energy,lift);
    if (!still) wake();
  }
  function burstLight() {
    if (!reduced.matches) {
      burst=performance.now();
      spinStart=burst;
      turnOrigin=turn%tau;
    }
    wake();
  }
  let dragged=false;
  function point(event) {
    const rect=surface.getBoundingClientRect();
    touch.aimX=clamp((event.clientX-rect.left)/width*2-1,-1,1);
    touch.aimY=clamp((event.clientY-rect.top)/height*2-1,-1,1);
  }
  surface.addEventListener("pointerdown",event=>{
    if(!event.isPrimary || reduced.matches || event.button!==0)return;
    tracking={x:event.clientX,last:event.clientX,time:event.timeStamp};
    surface.setPointerCapture(event.pointerId);
    dragged=false;
    touch.speed=0;
    point(event);
  });
  surface.addEventListener("pointermove",event=>{
    if(!event.isPrimary || reduced.matches)return;
    point(event);
    if (!tracking) return;
    const delta=event.clientX-tracking.last;
    if (Math.abs(event.clientX-tracking.x)>5) dragged=true;
    touch.yaw+=delta/size*3.8;
    touch.speed=clamp(delta/Math.max(6,event.timeStamp-tracking.time)*18,-14,14);
    tracking.last=event.clientX;
    tracking.time=event.timeStamp;
  });
  function release() {
    tracking=null;
    touch.aimX=touch.aimY=0;
  }
  surface.addEventListener("lostpointercapture",release);
  surface.addEventListener("pointercancel",release);
  surface.addEventListener("pointerleave",()=>{if(!tracking)release()});
  surface.addEventListener("click",event=>{
    if(!dragged || !event.detail) burstLight();
    dragged=false;
  });
  function setup() {
    try {
      if(!gl) return;
      background=aurora();
      objects=createObjects();
      surface.classList.add("rendered");
    } catch (error) {
      console.warn("3D 로고를 표시할 수 없어 기본 심볼을 사용합니다.",error);
    }
  }
  canvas.addEventListener("webglcontextlost",event=>{
    event.preventDefault();
    objects=null;
    surface.classList.remove("rendered");
  });
  canvas.addEventListener("webglcontextrestored",()=>{setup();resize()});
  reduced.addEventListener("change",()=>{
    turnOrigin=touch.yaw=touch.speed=0;
    spinStart=-5000;
    surface.querySelector(".art-fallback").style.transform="";
    release();
    wake();
  });
  document.addEventListener("visibilitychange",wake);
  new ResizeObserver(resize).observe(surface);
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    if(visible) wake();
  }).observe(surface);
  setup();
  resize();
  return {
    choose(name) { target=colors[name]; burstLight(); },
    flash() {burst=performance.now();wake();}
  };
}
