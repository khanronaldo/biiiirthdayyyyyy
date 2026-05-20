import { useState, useEffect, useRef, useCallback } from "react";

/* ============================
   AUDIO SYNTHESIZER
   ============================ */
class AudioSynth {
  constructor() { this.ctx = null; this.muted = true; }
  getCtx() {
    if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (this.ctx.state === "suspended") this.ctx.resume();
    return this.ctx;
  }
  playTone(freq, type = "sine", duration = 0.4, vol = 0.12) {
    if (this.muted) return;
    try {
      const ctx = this.getCtx();
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.type = type; osc.frequency.setValueAtTime(freq, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.7, ctx.currentTime + duration);
      gain.gain.setValueAtTime(vol, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.start(ctx.currentTime); osc.stop(ctx.currentTime + duration);
    } catch {}
  }
  playNote(n) { const f=[261.63,293.66,329.63,349.23,392,440,493.88,523.25,587.33,659.25,698.46,783.99]; this.playTone(f[Math.abs(n)%f.length],"sine",0.5,0.1); }
  playBloom() { this.playTone(528,"sine",0.7,0.08); setTimeout(()=>this.playTone(659,"sine",0.5,0.07),120); }
  playRipple() { this.playTone(800,"sine",0.25,0.06); setTimeout(()=>this.playTone(1000,"sine",0.2,0.05),80); }
  playShatter() { [440,550,660,880,1100].forEach((f,i)=>setTimeout(()=>this.playTone(f,"triangle",0.3,0.08),i*40)); }
  setMute(m) { this.muted = m; }
}
const synth = new AudioSynth();

/* ============================
   THREE.JS 3D AURA
   ============================ */
function ThreeDAura({ active }) {
  const mountRef = useRef(null);
  const animRef = useRef(null);
  useEffect(() => {
    if (!active || !mountRef.current) return;
    const el = mountRef.current;
    let running = true;
    const loadThree = async () => {
      try {
        const THREE = await import("https://esm.sh/three");
        const { OrbitControls } = await import("https://esm.sh/three/addons/controls/OrbitControls.js");
        const { EffectComposer } = await import("https://esm.sh/three/addons/postprocessing/EffectComposer.js");
        const { RenderPass } = await import("https://esm.sh/three/addons/postprocessing/RenderPass.js");
        const { UnrealBloomPass } = await import("https://esm.sh/three/addons/postprocessing/UnrealBloomPass.js");
        if (!running) return;
        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x050a1a);
        const camera = new THREE.PerspectiveCamera(45, el.clientWidth / el.clientHeight, 0.1, 1000);
        camera.position.set(3, 2, 5);
        const renderer = new THREE.WebGLRenderer({ antialias: true });
        renderer.setSize(el.clientWidth, el.clientHeight);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        el.appendChild(renderer.domElement);
        const composer = new EffectComposer(renderer);
        composer.addPass(new RenderPass(scene, camera));
        composer.addPass(new UnrealBloomPass(new THREE.Vector2(el.clientWidth, el.clientHeight), 1.0, 0.3, 0.85));
        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true; controls.dampingFactor = 0.05;
        controls.autoRotate = true; controls.autoRotateSpeed = 1.2;
        scene.add(new THREE.AmbientLight(0x221a2e));
        const ml = new THREE.DirectionalLight(0xffffff, 1.2); ml.position.set(2,3,4); scene.add(ml);
        const colorLight = new THREE.PointLight(0xff69da, 0.8); colorLight.position.set(1,1,2); scene.add(colorLight);
        const sg = new THREE.BufferGeometry(), sp = new Float32Array(2400);
        for(let i=0;i<800;i++){sp[3*i]=200*(Math.random()-.5);sp[3*i+1]=100*(Math.random()-.5);sp[3*i+2]=80*(Math.random()-.5)-40;}
        sg.setAttribute("position", new THREE.BufferAttribute(sp,3));
        const stars = new THREE.Points(sg, new THREE.PointsMaterial({color:0xaab8ff,size:0.08,transparent:true,opacity:0.6}));
        scene.add(stars);
        const geoIco = new THREE.IcosahedronGeometry(1.1,0);
        const coreMesh = new THREE.Mesh(geoIco, new THREE.MeshStandardMaterial({color:0x9b3de0,emissive:0x3d1180,roughness:0.28,metalness:0.75,transparent:true,opacity:0.92}));
        scene.add(coreMesh);
        const wireframeIco = new THREE.Mesh(geoIco, new THREE.MeshBasicMaterial({color:0xd89eff,wireframe:true,transparent:true,opacity:0.25}));
        wireframeIco.scale.setScalar(1.08); scene.add(wireframeIco);
        let time = 0;
        const animate = () => {
          if (!running) return;
          animRef.current = requestAnimationFrame(animate);
          time += 0.012;
          coreMesh.rotation.y = 0.25*time; coreMesh.rotation.x = 0.2*Math.sin(0.37*time);
          wireframeIco.rotation.copy(coreMesh.rotation);
          colorLight.color.setHSL(0.8+0.1*Math.sin(time),1,0.6);
          stars.rotation.y += 5e-4;
          controls.update(); composer.render();
        };
        animate();
      } catch(e) { console.warn("Three.js failed:", e); }
    };
    loadThree();
    return () => { running = false; if(animRef.current) cancelAnimationFrame(animRef.current); };
  }, [active]);
  return <div ref={mountRef} style={{position:"absolute",inset:0,zIndex:0,opacity:active?1:0,transition:"opacity 1.5s"}} />;
}

/* ============================
   RIPPLE EFFECT
   ============================ */
function useRipples() {
  const [ripples, setRipples] = useState([]);
  const counterRef = useRef(0);
  const addRipple = useCallback((x, y) => {
    const id = counterRef.current++;
    setRipples(r => [...r, { id, x, y }]);
    setTimeout(() => setRipples(r => r.filter(rr => rr.id !== id)), 1400);
    synth.playRipple();
  }, []);
  return [ripples, addRipple];
}

/* ============================
   FIREWORKS CANVAS
   ============================ */
function FireworksCanvas({ active }) {
  const canvasRef = useRef(null);
  const animRef = useRef(null);
  const bulletsRef = useRef([]);
  const particlesRef = useRef([]);
  const hueRef = useRef(300);
  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current; if(!canvas) return;
    const ctx = canvas.getContext("2d");
    const resize = () => { canvas.width = canvas.offsetWidth; canvas.height = canvas.offsetHeight; };
    resize(); window.addEventListener("resize", resize);
    const rnd = (a,b) => Math.random()*(b-a)+a;
    const dist = (ax,ay,bx,by) => Math.hypot(ax-bx,ay-by);
    const explode = (x,y) => {
      for(let i=0;i<36;i++) particlesRef.current.push({x,y,coords:[[x,y],[x,y],[x,y],[x,y],[x,y]],angle:rnd(0,Math.PI*2),speed:rnd(1.5,8),friction:0.94,gravity:0.28,hue:rnd(hueRef.current-25,hueRef.current+25),bright:rnd(60,85),alpha:1,decay:rnd(0.012,0.024)});
    };
    let timerTick=0;
    const loop = () => {
      animRef.current = requestAnimationFrame(loop);
      hueRef.current = (hueRef.current+0.6)%360;
      ctx.globalCompositeOperation="destination-out"; ctx.fillStyle="rgba(5,5,20,0.18)"; ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.globalCompositeOperation="lighter";
      timerTick++;
      if(timerTick%28===0) {
        const tx=rnd(canvas.width*0.2,canvas.width*0.8),ty=rnd(canvas.height*0.1,canvas.height*0.5),sx=canvas.width/2;
        const ang=Math.atan2(ty-canvas.height,tx-sx);
        bulletsRef.current.push({x:sx,y:canvas.height,sx,sy:canvas.height,tx,ty,dtarget:dist(sx,canvas.height,tx,ty),dtraveled:0,coords:[[sx,canvas.height],[sx,canvas.height],[sx,canvas.height]],angle:ang,speed:2,accel:1.04,bright:rnd(65,80)});
      }
      const bullets=bulletsRef.current;
      for(let i=bullets.length-1;i>=0;i--) {
        const b=bullets[i]; b.coords.pop(); b.coords.unshift([b.x,b.y]); b.speed*=b.accel;
        const vx=Math.cos(b.angle)*b.speed,vy=Math.sin(b.angle)*b.speed;
        b.dtraveled=dist(b.sx,b.sy,b.x+vx,b.y+vy);
        if(b.dtraveled>=b.dtarget){explode(b.tx,b.ty);bullets.splice(i,1);}
        else{b.x+=vx;b.y+=vy;ctx.beginPath();ctx.moveTo(b.coords[b.coords.length-1][0],b.coords[b.coords.length-1][1]);ctx.lineTo(b.x,b.y);ctx.strokeStyle=`hsl(${hueRef.current},100%,${b.bright}%)`;ctx.lineWidth=2;ctx.stroke();}
      }
      const particles=particlesRef.current;
      for(let i=particles.length-1;i>=0;i--) {
        const p=particles[i]; p.coords.pop(); p.coords.unshift([p.x,p.y]); p.speed*=p.friction;
        p.x+=Math.cos(p.angle)*p.speed; p.y+=Math.sin(p.angle)*p.speed+p.gravity; p.alpha-=p.decay;
        if(p.alpha<=p.decay){particles.splice(i,1);continue;}
        ctx.beginPath();ctx.moveTo(p.coords[p.coords.length-1][0],p.coords[p.coords.length-1][1]);ctx.lineTo(p.x,p.y);ctx.strokeStyle=`hsla(${p.hue},100%,${p.bright}%,${p.alpha})`;ctx.lineWidth=1.8;ctx.stroke();
      }
    };
    loop();
    return () => { window.removeEventListener("resize",resize); if(animRef.current) cancelAnimationFrame(animRef.current); };
  }, [active]);
  const handleClick = useCallback((e) => {
    if(!active||!canvasRef.current) return;
    const rect=canvasRef.current.getBoundingClientRect();
    const tx=e.clientX-rect.left,ty=e.clientY-rect.top,sx=rect.width/2;
    for(let i=0;i<3;i++) setTimeout(()=>{
      bulletsRef.current.push({x:sx,y:rect.height,sx,sy:rect.height,tx:tx+(Math.random()-.5)*60,ty:ty+(Math.random()-.5)*40,dtarget:Math.hypot(sx-tx,rect.height-ty),dtraveled:0,coords:[[sx,rect.height],[sx,rect.height],[sx,rect.height]],angle:Math.atan2(ty-rect.height,tx-sx),speed:2,accel:1.04,bright:75});
    },i*100);
    synth.playNote(7);
  }, [active]);
  return <canvas ref={canvasRef} onClick={handleClick} style={{position:"absolute",inset:0,width:"100%",height:"100%",cursor:"crosshair",display:active?"block":"none",zIndex:5}} />;
}

/* ============================
   STEP: ENTRY
   ============================ */
function StepEntry({ onEnter }) {
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const [shattered, setShattered] = useState(false);
  const [loadMsg, setLoadMsg] = useState(0);
  const [particles, setParticles] = useState([]);
  const intervalRef = useRef(null);
  const doneRef = useRef(false);
  const msgs = ["Weaving a celestial tapestry...","Tuning ambient frequencies...","Crafting starlight for Alishba...","Tap & hold to step inside ✨"];
  useEffect(() => { const t = setInterval(()=>setLoadMsg(m=>Math.min(m+1,msgs.length-1)),2500); return ()=>clearInterval(t); }, []);
  const startHold = (e) => {
    e.preventDefault(); if(shattered||doneRef.current) return; setHolding(true); synth.playNote(4);
    intervalRef.current = setInterval(()=>{
      setProgress(p=>{
        if(p>=100){clearInterval(intervalRef.current);if(!doneRef.current){doneRef.current=true;triggerShatter();}return 100;}
        if(Math.floor(p)%12===0) synth.playNote(Math.floor(p/10)+3);
        return p+1.5;
      });
    },20);
  };
  const stopHold = () => {
    if(doneRef.current) return;
    setHolding(false); clearInterval(intervalRef.current);
    intervalRef.current = setInterval(()=>setProgress(p=>{if(p<=0){clearInterval(intervalRef.current);return 0;}return p-3;}),15);
  };
  const triggerShatter = () => {
    setShattered(true); synth.playShatter();
    const colors=["#fce4ec","#e6e6fa","#f1f8e9","#fff9c4","#ffd6ff"];
    const pts=Array.from({length:42}).map((_,i)=>{const angle=(i/42)*Math.PI*2+(Math.random()*0.3-.15),spd=3+Math.random()*9;return{id:i,x:0,y:0,vx:Math.cos(angle)*spd,vy:Math.sin(angle)*spd,size:4+Math.random()*8,color:colors[i%colors.length]};});
    setParticles(pts); let frame; let local=[...pts];
    const update=()=>{
      local=local.map(p=>({...p,x:p.x+p.vx,y:p.y+p.vy,vy:p.vy+0.1,size:Math.max(0,p.size-0.09)})).filter(p=>p.size>0);
      setParticles([...local]);
      if(local.length>0) frame=requestAnimationFrame(update); else setTimeout(onEnter,200);
    };
    frame=requestAnimationFrame(update);
  };
  return (
    <div style={{position:"fixed",inset:0,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",background:"#080518",overflow:"hidden",zIndex:50}}>
      <ThreeDAura active={true} />
      <div style={{position:"absolute",inset:0,background:"radial-gradient(ellipse at 30% 40%, rgba(120,60,200,0.15), transparent 60%), radial-gradient(ellipse at 70% 60%, rgba(255,100,200,0.1), transparent 60%)",pointerEvents:"none",zIndex:1}} />
      {!shattered ? (
        <div style={{position:"relative",zIndex:10,display:"flex",flexDirection:"column",alignItems:"center",textAlign:"center",padding:"0 24px",maxWidth:440}}>
          <div key={loadMsg} style={{fontSize:11,letterSpacing:"0.22em",color:"rgba(220,180,255,0.75)",textTransform:"uppercase",marginBottom:32,fontFamily:"'Outfit',sans-serif",fontWeight:500,animation:"fadeSlideUp 0.6s ease"}}>{msgs[loadMsg]}</div>
          <div style={{position:"relative",width:240,height:240,display:"flex",alignItems:"center",justifyContent:"center",marginBottom:32}}>
            <svg style={{position:"absolute",width:280,height:280,transform:"rotate(-90deg)"}}>
              <circle cx="140" cy="140" r="130" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="2" />
              <circle cx="140" cy="140" r="130" fill="none" stroke="rgba(200,120,255,0.8)" strokeWidth="3" strokeLinecap="round"
                strokeDasharray={`${2*Math.PI*130}`}
                strokeDashoffset={`${2*Math.PI*130*(1-progress/100)}`}
                style={{transition:"stroke-dashoffset 0.05s linear",filter:"drop-shadow(0 0 6px rgba(200,120,255,0.8))"}} />
            </svg>
            <div
              onMouseDown={startHold} onMouseUp={stopHold} onMouseLeave={stopHold}
              onTouchStart={startHold} onTouchEnd={stopHold}
              style={{width:168,height:168,borderRadius:"50%",background:"rgba(255,255,255,0.05)",backdropFilter:"blur(20px)",border:"1px solid rgba(255,255,255,0.2)",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",cursor:"pointer",userSelect:"none",touchAction:"none",WebkitUserSelect:"none",
                boxShadow:holding?`0 0 ${30+progress/2}px ${8+progress/5}px rgba(200,120,255,0.5)`:"0 0 20px rgba(200,120,255,0.2)",
                transform:holding?`scale(${1.1+Math.sin(progress*0.04)*0.03})`:"scale(1)",
                transition:holding?"none":"all 0.4s ease"}}>
              <div style={{fontSize:22,marginBottom:4,animation:"spin 8s linear infinite",color:"#d89eff"}}>✦</div>
              <div style={{fontFamily:"'Outfit',sans-serif",fontSize:10,letterSpacing:"0.2em",textTransform:"uppercase",color:"rgba(200,160,255,0.9)",fontWeight:600}}>{holding?"Entering...":"Tap & Hold"}</div>
              <div style={{fontFamily:"'Inter',sans-serif",fontSize:9,color:"rgba(180,140,220,0.6)",marginTop:3}}>{holding?`${Math.round(progress)}%`:"to step inside"}</div>
            </div>
          </div>
        </div>
      ) : (
        <div style={{position:"absolute",inset:0,pointerEvents:"none",zIndex:10}}>
          {particles.map(p=><div key={p.id} style={{position:"absolute",left:`calc(50% + ${p.x}px)`,top:`calc(50% + ${p.y}px)`,width:p.size,height:p.size,borderRadius:"50%",background:p.color,boxShadow:`0 0 ${p.size*2}px ${p.color}`,transform:"translate(-50%,-50%)"}} />)}
        </div>
      )}
      <style>{`@keyframes spin{to{transform:rotate(360deg)}} @keyframes fadeSlideUp{from{opacity:0;transform:translateY(6px);filter:blur(4px)}to{opacity:1;transform:translateY(0);filter:blur(0)}}`}</style>
    </div>
  );
}

/* ============================
   STEP: ZEN GARDEN — Three Beautiful Animated Flowers
   ============================ */
function AnimatedFlower({ type, planted, onPlant }) {
  const configs = {
    kindness:  { petals:["#ff85a1","#ff6b8a","#ffa7bc","#ff8fab","#ffb3c6"], center:"#fff0f5", stem:"#4caf50", label:"Kindness", emoji:"🌸" },
    joy:       { petals:["#ffe066","#ffd700","#fff176","#ffec6e","#fff59d"], center:"#fffde7", stem:"#66bb6a", label:"Joy",      emoji:"☀️" },
    brilliance:{ petals:["#ce93d8","#9575cd","#b39ddb","#d1c4e9","#e1bee7"], center:"#f3e5f5", stem:"#7e57c2", label:"Brilliance",emoji:"💎" },
  };
  const c = configs[type];
  return (
    <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:8}}>
      <div style={{position:"relative",width:110,height:180,cursor:planted?"default":"pointer"}} onClick={()=>!planted&&onPlant()}>
        <svg width="110" height="180" viewBox="0 0 110 180" style={{overflow:"visible"}}>
          {/* Stem grows upward when planted */}
          <line x1="55" y1="168" x2="55" y2={planted?78:148} stroke={c.stem} strokeWidth="5" strokeLinecap="round" style={{transition:"all 1.2s cubic-bezier(0.34,1.56,0.64,1)"}}/>
          {/* Leaves appear when planted */}
          {planted && <>
            <ellipse cx="40" cy="128" rx="17" ry="7" fill={c.stem} opacity="0.85" transform="rotate(-35 40 128)" style={{animation:"leaf-sway 2.5s ease-in-out infinite"}}/>
            <ellipse cx="70" cy="110" rx="17" ry="7" fill={c.stem} opacity="0.85" transform="rotate(35 70 110)" style={{animation:"leaf-sway 3s ease-in-out infinite reverse"}}/>
          </>}
          {/* 5 outer petals */}
          {planted && [0,72,144,216,288].map((angle,i)=>{
            const rad=(angle-90)*Math.PI/180;
            const cx=55+28*Math.cos(rad), cy=75+28*Math.sin(rad);
            return <ellipse key={i} cx={cx} cy={cy} rx="14" ry="23" fill={c.petals[i]} transform={`rotate(${angle} ${cx} ${cy})`}
              style={{animation:`petal-bloom 0.6s ${i*0.09}s both ease-out`,filter:`drop-shadow(0 2px 5px ${c.petals[i]}aa)`}}/>;
          })}
          {/* 5 inner petals */}
          {planted && [36,108,180,252,324].map((angle,i)=>{
            const rad=(angle-90)*Math.PI/180;
            const cx=55+15*Math.cos(rad), cy=75+15*Math.sin(rad);
            return <ellipse key={`p${i}`} cx={cx} cy={cy} rx="9" ry="16" fill={c.petals[(i+1)%5]} opacity="0.75" transform={`rotate(${angle} ${cx} ${cy})`}
              style={{animation:`petal-bloom 0.5s ${0.28+i*0.08}s both ease-out`}}/>;
          })}
          {/* Center circle */}
          {planted && <circle cx="55" cy="75" r="16" fill={c.center} stroke={c.petals[0]} strokeWidth="2.5" style={{animation:"petal-bloom 0.4s 0.48s both ease-out"}}/>}
          {planted && <circle cx="55" cy="75" r="7.5" fill={c.petals[0]} opacity="0.65" style={{animation:"petal-bloom 0.3s 0.58s both ease-out"}}/>}
          {/* Center dots */}
          {planted && [0,1,2,3,4,5].map((i)=>{
            const a=i*60*Math.PI/180;
            return <circle key={i} cx={55+4.8*Math.cos(a)} cy={75+4.8*Math.sin(a)} r="1.8" fill={c.petals[2]} opacity="0.85" style={{animation:`petal-bloom 0.3s ${0.62+i*0.03}s both`}}/>;
          })}
          {/* Glow halo when planted */}
          {planted && <circle cx="55" cy="75" r="44" fill="none" stroke={c.petals[0]} strokeWidth="0.8" opacity="0.25" style={{animation:"petal-bloom 0.6s 0.7s both"}}/>}
          {/* Bud state */}
          {!planted && <>
            <ellipse cx="55" cy="140" rx="7" ry="11" fill={c.petals[0]} opacity="0.6" style={{animation:"bud-pulse 2s ease-in-out infinite"}}/>
            <ellipse cx="55" cy="138" rx="5" ry="7" fill={c.petals[1]} opacity="0.4"/>
            <line x1="55" y1="130" x2="55" y2="148" stroke={c.stem} strokeWidth="4" strokeLinecap="round"/>
            <text x="55" y="166" textAnchor="middle" fontSize="8" fill="rgba(200,180,240,0.55)" fontFamily="Outfit" letterSpacing="1">tap to bloom</text>
          </>}
        </svg>
      </div>
      <button onClick={()=>!planted&&onPlant()} disabled={planted}
        style={{padding:"8px 22px",borderRadius:999,border:`1.5px solid ${c.petals[0]}`,background:planted?`${c.center}cc`:"transparent",color:planted?"rgba(60,20,80,0.85)":"rgba(220,200,255,0.9)",fontFamily:"'Outfit',sans-serif",fontSize:12,fontWeight:600,cursor:planted?"not-allowed":"pointer",transition:"all 0.3s",opacity:planted?0.75:1,boxShadow:planted?`0 0 14px ${c.petals[0]}55`:"none"}}>
        {planted ? `${c.emoji} Bloomed ✓` : `${c.emoji} ${c.label}`}
      </button>
    </div>
  );
}

function StepZenGarden({ onComplete }) {
  const [planted, setPlanted] = useState({});
  const [quote, setQuote] = useState(null);
  const quotes = {
    kindness:  "Good things grow wherever you walk, Alishba. Your gentleness leaves a permanent footprint of trust and warmth.",
    joy:       "Your spark has this rare capacity to quiet a stormy room. You carry sunlight in your perspective always.",
    brilliance:"Like crystal branches reflecting moonlight, your thoughts illuminate what others cannot see.",
  };
  const plant = (id) => {
    if(planted[id]) return;
    setPlanted(p=>({...p,[id]:true}));
    setQuote(quotes[id]);
    synth.playBloom();
  };
  const allPlanted = Object.keys(planted).length >= 3;
  return (
    <div style={{minHeight:"100vh",width:"100%",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:"40px 20px",background:"linear-gradient(135deg,#0a0520 0%,#0f0a2a 50%,#0a1520 100%)"}}>
      {/* Ambient glow orbs */}
      <div style={{position:"fixed",inset:0,pointerEvents:"none",overflow:"hidden"}}>
        <div style={{position:"absolute",top:"20%",left:"10%",width:300,height:300,borderRadius:"50%",background:"radial-gradient(circle,rgba(100,50,200,0.08),transparent 70%)"}}/>
        <div style={{position:"absolute",bottom:"15%",right:"8%",width:350,height:350,borderRadius:"50%",background:"radial-gradient(circle,rgba(200,80,180,0.07),transparent 70%)"}}/>
      </div>
      <div style={{maxWidth:720,width:"100%",position:"relative",zIndex:1}}>
        <div style={{textAlign:"center",marginBottom:40}}>
          <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:"clamp(22px,5vw,36px)",color:"rgba(220,200,255,0.95)",fontStyle:"italic",marginBottom:8}}>Alishba's Zen Terrarium</div>
          <div style={{fontFamily:"'Inter',sans-serif",fontSize:13,color:"rgba(180,160,220,0.6)"}}>Bloom each flower to see what grows in her orbit</div>
        </div>
        <div style={{display:"flex",justifyContent:"center",alignItems:"flex-end",gap:44,flexWrap:"wrap",marginBottom:36}}>
          {["kindness","joy","brilliance"].map(id=>(
            <AnimatedFlower key={id} type={id} planted={!!planted[id]} onPlant={()=>plant(id)} />
          ))}
        </div>
        {quote && (
          <div style={{maxWidth:500,margin:"0 auto 24px",textAlign:"center",padding:"22px 30px",background:"rgba(255,255,255,0.04)",border:"1px solid rgba(200,160,255,0.18)",borderRadius:22,animation:"fadeSlideUp 0.6s ease",backdropFilter:"blur(12px)"}}>
            <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:17,color:"rgba(230,210,255,0.92)",fontStyle:"italic",lineHeight:1.75}}>"{quote}"</div>
          </div>
        )}
        {allPlanted && (
          <div style={{display:"flex",justifyContent:"center",marginTop:8}}>
            <button onClick={()=>{synth.playRipple();onComplete();}}
              style={{padding:"12px 34px",borderRadius:999,background:"rgba(160,100,255,0.15)",border:"1px solid rgba(160,100,255,0.42)",color:"rgba(220,190,255,0.92)",fontFamily:"'Outfit',sans-serif",fontSize:12,fontWeight:600,letterSpacing:"0.15em",textTransform:"uppercase",cursor:"pointer",transition:"all 0.3s",boxShadow:"0 0 20px rgba(160,100,255,0.2)"}}>
              Connect the Stars →
            </button>
          </div>
        )}
      </div>
      <style>{`
        @keyframes fadeSlideUp{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}
        @keyframes petal-bloom{from{opacity:0;transform:scale(0)}to{opacity:1;transform:scale(1)}}
        @keyframes bud-pulse{0%,100%{transform:scaleY(1)}50%{transform:scaleY(1.15)}}
        @keyframes leaf-sway{0%,100%{transform:rotate(-35deg)}50%{transform:rotate(-28deg)}}
      `}</style>
    </div>
  );
}

/* ============================
   STEP: CONSTELLATION — Butterfly Star Map (FIXED)
   ============================ */
function StepConstellation({ onComplete }) {
  const [connected, setConnected] = useState([]);
  const [showButterfly, setShowButterfly] = useState(false);
  const containerRef = useRef(null);
  const [ripples, setRipples] = useState([]);
  const rippleCounter = useRef(0);

  const stars = [
    {id:0,  x:50, y:35, label:"Soul"},
    {id:1,  x:50, y:50, label:"Alishba"},
    {id:2,  x:50, y:64, label:"Heart"},
    {id:3,  x:30, y:24, label:"Grace"},
    {id:4,  x:16, y:32, label:"Love"},
    {id:5,  x:22, y:46, label:"Warmth"},
    {id:6,  x:70, y:24, label:"Wisdom"},
    {id:7,  x:84, y:32, label:"Light"},
    {id:8,  x:78, y:46, label:"Courage"},
    {id:9,  x:26, y:60, label:"Peace"},
    {id:10, x:18, y:72, label:"Joy"},
    {id:11, x:74, y:60, label:"Dream"},
    {id:12, x:82, y:72, label:"Hope"},
  ];

  const connections = [
    [0,1],[1,2],
    [0,3],[3,4],[4,5],[5,1],
    [0,6],[6,7],[7,8],[8,1],
    [1,9],[9,10],[10,2],
    [1,11],[11,12],[12,2],
    [3,6],
  ];

  const handleStarClick = (e, id) => {
    e.stopPropagation();
    if(containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const rid = rippleCounter.current++;
      setRipples(r=>[...r,{id:rid,x:e.clientX-rect.left,y:e.clientY-rect.top}]);
      setTimeout(()=>setRipples(r=>r.filter(rr=>rr.id!==rid)),1200);
    }
    if(!connected.includes(id)) {
      const nc=[...connected,id];
      setConnected(nc);
      synth.playNote(id+2);
      if(nc.length===stars.length) {
        setTimeout(()=>{setShowButterfly(true);synth.playBloom();},400);
      }
    }
  };

  const allConnected = connected.length === stars.length;

  /* Butterfly path data using % coords mapped to a 420x380 viewBox */
  const W=420, H=380;
  const pct=(x,y)=>`${x/100*W},${y/100*H}`;

  return (
    <div style={{minHeight:"100vh",width:"100%",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",background:"linear-gradient(160deg,#020114,#0d0828,#120420)",padding:"32px 20px",overflow:"hidden"}}>
      <div style={{textAlign:"center",marginBottom:24}}>
        <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:"clamp(20px,4vw,32px)",color:"rgba(220,200,255,0.9)",fontStyle:"italic",marginBottom:8}}>Alishba's Constellation</div>
        <div style={{fontFamily:"'Inter',sans-serif",fontSize:12,color:"rgba(160,140,200,0.6)",letterSpacing:"0.08em"}}>Tap each star to draw the butterfly of her universe</div>
      </div>

      <div ref={containerRef} style={{position:"relative",width:"min(420px,90vw)",height:"min(380px,82vw)"}}>
        {/* Star field bg */}
        {Array.from({length:55}).map((_,i)=>(
          <div key={i} style={{position:"absolute",width:1+Math.random()*1.5,height:1+Math.random()*1.5,borderRadius:"50%",background:"white",opacity:0.1+Math.random()*0.25,left:`${Math.random()*100}%`,top:`${Math.random()*100}%`,pointerEvents:"none"}} />
        ))}

        {/* SVG: lines + butterfly fill */}
        <svg style={{position:"absolute",inset:0,width:"100%",height:"100%",overflow:"visible"}} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet">
          <defs>
            <radialGradient id="bfill1" cx="30%" cy="30%"><stop offset="0%" stopColor="#e040fb" stopOpacity="0.55"/><stop offset="100%" stopColor="#7c4dff" stopOpacity="0.12"/></radialGradient>
            <radialGradient id="bfill2" cx="70%" cy="30%"><stop offset="0%" stopColor="#40c4ff" stopOpacity="0.55"/><stop offset="100%" stopColor="#e040fb" stopOpacity="0.12"/></radialGradient>
            <radialGradient id="bfill3" cx="30%" cy="70%"><stop offset="0%" stopColor="#ff80ab" stopOpacity="0.55"/><stop offset="100%" stopColor="#ea80fc" stopOpacity="0.12"/></radialGradient>
            <radialGradient id="bfill4" cx="70%" cy="70%"><stop offset="0%" stopColor="#ffe082" stopOpacity="0.55"/><stop offset="100%" stopColor="#ff80ab" stopOpacity="0.12"/></radialGradient>
          </defs>

          {/* Connection lines */}
          {connections.map(([a,b],i)=>{
            const sa=stars[a],sb=stars[b];
            const active=connected.includes(a)&&connected.includes(b);
            return <line key={i}
              x1={sa.x/100*W} y1={sa.y/100*H} x2={sb.x/100*W} y2={sb.y/100*H}
              stroke={active?"rgba(220,170,255,0.92)":"rgba(200,150,255,0.07)"}
              strokeWidth={active?2.2:0.8}
              style={{transition:"all 0.45s ease",filter:active?"drop-shadow(0 0 5px rgba(200,140,255,1))":"none"}}
            />;
          })}

          {/* Butterfly wing fills — appear only when all stars connected */}
          {showButterfly && <>
            {/* Upper left wing */}
            <path
              d={`M${pct(50,35)} Q${pct(25,8)} ${pct(10,26)} Q${pct(16,46)} ${pct(38,50)} Q${pct(45,50)} ${pct(50,50)} Z`}
              fill="url(#bfill1)" stroke="rgba(220,140,255,0.75)" strokeWidth="1.5"
              style={{animation:"bf-wing-in 1.1s ease forwards",filter:"drop-shadow(0 0 12px rgba(180,80,255,0.6))"}}/>
            {/* Upper right wing */}
            <path
              d={`M${pct(50,35)} Q${pct(75,8)} ${pct(90,26)} Q${pct(84,46)} ${pct(62,50)} Q${pct(55,50)} ${pct(50,50)} Z`}
              fill="url(#bfill2)" stroke="rgba(130,210,255,0.75)" strokeWidth="1.5"
              style={{animation:"bf-wing-in 1.1s 0.1s ease forwards",filter:"drop-shadow(0 0 12px rgba(80,180,255,0.6))"}}/>
            {/* Lower left wing */}
            <path
              d={`M${pct(50,50)} Q${pct(26,57)} ${pct(16,72)} Q${pct(34,70)} ${pct(44,62)} Q${pct(48,57)} ${pct(50,64)} Z`}
              fill="url(#bfill3)" stroke="rgba(255,160,210,0.75)" strokeWidth="1.5"
              style={{animation:"bf-wing-in 1.1s 0.2s ease forwards",filter:"drop-shadow(0 0 12px rgba(255,100,180,0.6))"}}/>
            {/* Lower right wing */}
            <path
              d={`M${pct(50,50)} Q${pct(74,57)} ${pct(84,72)} Q${pct(66,70)} ${pct(56,62)} Q${pct(52,57)} ${pct(50,64)} Z`}
              fill="url(#bfill4)" stroke="rgba(255,220,120,0.75)" strokeWidth="1.5"
              style={{animation:"bf-wing-in 1.1s 0.3s ease forwards",filter:"drop-shadow(0 0 12px rgba(255,190,60,0.6))"}}/>
            {/* Wing shimmer dots */}
            {[[22,38],[78,38],[28,62],[72,62],[50,22]].map(([x,y],i)=>(
              <circle key={i} cx={x/100*W} cy={y/100*H} r="4" fill="rgba(255,255,255,0.25)" stroke="rgba(255,255,255,0.5)" strokeWidth="0.8"
                style={{animation:`petal-bloom 0.4s ${0.8+i*0.12}s both`}}/>
            ))}
          </>}
        </svg>

        {/* Clickable star dots */}
        {stars.map(s=>(
          <div key={s.id}
            onClick={(e)=>handleStarClick(e,s.id)}
            style={{position:"absolute",left:`${s.x}%`,top:`${s.y}%`,transform:"translate(-50%,-50%)",display:"flex",flexDirection:"column",alignItems:"center",gap:3,cursor:"pointer",zIndex:10}}>
            <div style={{
              width:connected.includes(s.id)?20:12,height:connected.includes(s.id)?20:12,
              borderRadius:"50%",
              background:connected.includes(s.id)?"rgba(240,200,255,1)":"rgba(200,170,255,0.38)",
              boxShadow:connected.includes(s.id)?"0 0 16px rgba(210,160,255,0.95),0 0 32px rgba(200,140,255,0.45)":"0 0 5px rgba(200,150,255,0.3)",
              transition:"all 0.4s cubic-bezier(0.34,1.56,0.64,1)",
              border:"1.5px solid rgba(255,255,255,0.55)"}} />
            {connected.includes(s.id)&&(
              <div style={{fontFamily:"'Outfit',sans-serif",fontSize:8,color:"rgba(230,210,255,0.92)",letterSpacing:"0.06em",textTransform:"uppercase",whiteSpace:"nowrap",textShadow:"0 0 6px rgba(200,150,255,0.9)"}}>{s.label}</div>
            )}
          </div>
        ))}

        {/* Ripple effects */}
        {ripples.map(r=>(
          <div key={r.id} style={{position:"absolute",left:r.x,top:r.y,width:50,height:50,borderRadius:"50%",border:"1.5px solid rgba(200,150,255,0.6)",transform:"translate(-50%,-50%) scale(0)",animation:"ripple-expand 1s ease-out forwards",pointerEvents:"none",zIndex:20}} />
        ))}
      </div>

      <div style={{marginTop:20,textAlign:"center"}}>
        <div style={{fontFamily:"'Outfit',sans-serif",fontSize:11,color:"rgba(200,170,255,0.55)",letterSpacing:"0.1em",marginBottom:showButterfly?20:0}}>
          {connected.length}/{stars.length} stars connected
        </div>

        {/* Full butterfly SVG reveal */}
        {showButterfly && (
          <div style={{animation:"fadeSlideUp 1s ease",display:"flex",flexDirection:"column",alignItems:"center",gap:10}}>
            <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:19,color:"rgba(220,200,255,0.92)",fontStyle:"italic"}}>The Butterfly of Alishba ✨</div>
            <svg width="180" height="145" viewBox="0 0 180 145" style={{animation:"butterfly-flutter 2.2s ease-in-out infinite alternate",filter:"drop-shadow(0 0 18px rgba(180,100,255,0.5))"}}>
              <defs>
                <radialGradient id="bw1" cx="30%" cy="30%"><stop offset="0%" stopColor="#e040fb"/><stop offset="100%" stopColor="#7c4dff"/></radialGradient>
                <radialGradient id="bw2" cx="70%" cy="30%"><stop offset="0%" stopColor="#40c4ff"/><stop offset="100%" stopColor="#e040fb"/></radialGradient>
                <radialGradient id="bw3" cx="30%" cy="70%"><stop offset="0%" stopColor="#ff80ab"/><stop offset="100%" stopColor="#ea80fc"/></radialGradient>
                <radialGradient id="bw4" cx="70%" cy="70%"><stop offset="0%" stopColor="#ffcc02"/><stop offset="100%" stopColor="#ff80ab"/></radialGradient>
              </defs>
              {/* Wings */}
              <path d="M90 65 Q52 16 8 28 Q28 62 64 68 Z" fill="url(#bw1)" opacity="0.92"/>
              <path d="M90 65 Q128 16 172 28 Q152 62 116 68 Z" fill="url(#bw2)" opacity="0.92"/>
              <path d="M90 70 Q46 82 18 112 Q50 106 78 88 Z" fill="url(#bw3)" opacity="0.82"/>
              <path d="M90 70 Q134 82 162 112 Q130 106 102 88 Z" fill="url(#bw4)" opacity="0.82"/>
              {/* Body */}
              <ellipse cx="90" cy="68" rx="5.5" ry="26" fill="#9c27b0"/>
              <ellipse cx="90" cy="44" rx="4" ry="6" fill="#ba68c8"/>
              {/* Antennae */}
              <path d="M87 40 Q74 22 68 14" stroke="#ce93d8" strokeWidth="1.5" fill="none" strokeLinecap="round"/>
              <path d="M93 40 Q106 22 112 14" stroke="#ce93d8" strokeWidth="1.5" fill="none" strokeLinecap="round"/>
              <circle cx="68" cy="14" r="3.5" fill="#f48fb1"/>
              <circle cx="112" cy="14" r="3.5" fill="#f48fb1"/>
              {/* Wing eye spots */}
              <circle cx="42" cy="46" r="8" fill="rgba(255,255,255,0.18)" stroke="rgba(255,255,255,0.5)" strokeWidth="1.2"/>
              <circle cx="42" cy="46" r="4" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.3)" strokeWidth="0.8"/>
              <circle cx="138" cy="46" r="8" fill="rgba(255,255,255,0.18)" stroke="rgba(255,255,255,0.5)" strokeWidth="1.2"/>
              <circle cx="138" cy="46" r="4" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.3)" strokeWidth="0.8"/>
              <circle cx="35" cy="90" r="5.5" fill="rgba(255,255,255,0.16)" stroke="rgba(255,255,255,0.35)" strokeWidth="1"/>
              <circle cx="145" cy="90" r="5.5" fill="rgba(255,255,255,0.16)" stroke="rgba(255,255,255,0.35)" strokeWidth="1"/>
            </svg>
          </div>
        )}
      </div>

      {allConnected && (
        <div style={{marginTop:22,display:"flex",justifyContent:"center"}}>
          <button onClick={()=>{synth.playRipple();onComplete();}}
            style={{padding:"12px 34px",borderRadius:999,background:"rgba(160,100,255,0.15)",border:"1px solid rgba(160,100,255,0.42)",color:"rgba(220,190,255,0.92)",fontFamily:"'Outfit',sans-serif",fontSize:12,fontWeight:600,letterSpacing:"0.15em",textTransform:"uppercase",cursor:"pointer"}}>
            Explore Memory Orbs →
          </button>
        </div>
      )}
      <style>{`
        @keyframes ripple-expand{to{transform:translate(-50%,-50%) scale(9);opacity:0}}
        @keyframes fadeSlideUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:translateY(0)}}
        @keyframes bf-wing-in{from{opacity:0;transform:scale(0.6)}to{opacity:1;transform:scale(1)}}
        @keyframes butterfly-flutter{from{transform:scaleX(1) scaleY(1)}to{transform:scaleX(0.88) scaleY(1.06)}}
        @keyframes petal-bloom{from{opacity:0;transform:scale(0)}to{opacity:1;transform:scale(1)}}
      `}</style>
    </div>
  );
}

/* ============================
   STEP: MEMORY ORBS — Cute Beautiful Glass Orbs
   ============================ */
function StepMemoryOrbs({ onComplete }) {
  const [revealed, setRevealed] = useState({});
  const [activeOrb, setActiveOrb] = useState(null);
  const orbs = [
    {id:0,emoji:"🌸",color:"#fce4ec",glow:"#f48fb1",shine:"#fff0f5",icon:"✿",title:"Her Smile",text:"A smile that arrives a little late but lingers long after everything else has moved on.",grad:"linear-gradient(135deg,#fce4ec,#f8bbd0)"},
    {id:1,emoji:"💜",color:"#ede7f6",glow:"#9c27b0",shine:"#f3e5f5",icon:"♡",title:"Her Mind",text:"Sharp where others are dull, gentle where others are sharp. A rare and beautiful intelligence.",grad:"linear-gradient(135deg,#ede7f6,#d1c4e9)"},
    {id:2,emoji:"🌊",color:"#e0f7fa",glow:"#26c6da",shine:"#b2ebf2",icon:"≋",title:"Her Heart",text:"The kind of person who makes you feel less alone simply by being nearby. Quietly extraordinary.",grad:"linear-gradient(135deg,#e0f7fa,#b2ebf2)"},
    {id:3,emoji:"🦋",color:"#f3e5f5",glow:"#ab47bc",shine:"#e1bee7",icon:"❋",title:"Her Courage",text:"She walks softly but leaves deep footprints. That is what genuine courage looks like.",grad:"linear-gradient(135deg,#f3e5f5,#e1bee7)"},
    {id:4,emoji:"✨",color:"#fffde7",glow:"#ffd600",shine:"#fff9c4",icon:"★",title:"Her Light",text:"Even on the cloudiest days, she is the warmth you did not know you were searching for.",grad:"linear-gradient(135deg,#fffde7,#fff9c4)"},
    {id:5,emoji:"🌿",color:"#e8f5e9",glow:"#66bb6a",shine:"#c8e6c9",icon:"❀",title:"Her Spirit",text:"Some people light a candle against the dark. Alishba simply IS the light.",grad:"linear-gradient(135deg,#e8f5e9,#c8e6c9)"},
  ];
  const revealedCount = Object.keys(revealed).length;

  const handleReveal = (id) => {
    if(revealed[id]) { setActiveOrb(activeOrb===id?null:id); return; }
    setRevealed(r=>({...r,[id]:true}));
    setActiveOrb(id);
    synth.playNote(id+4);
  };

  return (
    <div style={{minHeight:"100vh",width:"100%",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",background:"linear-gradient(135deg,#080520,#100828,#051520)",padding:"32px 20px"}}>
      {/* Ambient */}
      <div style={{position:"fixed",inset:0,pointerEvents:"none"}}>
        {Array.from({length:30}).map((_,i)=>(
          <div key={i} style={{position:"absolute",width:1+Math.random()*2,height:1+Math.random()*2,borderRadius:"50%",background:"white",opacity:0.06+Math.random()*0.18,left:`${Math.random()*100}%`,top:`${Math.random()*100}%`,animation:`twinkle-orb ${2+Math.random()*3}s ease-in-out infinite ${Math.random()*3}s alternate`}}/>
        ))}
      </div>

      <div style={{textAlign:"center",marginBottom:32,position:"relative",zIndex:1}}>
        <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:"clamp(22px,4vw,34px)",color:"rgba(220,200,255,0.92)",fontStyle:"italic",marginBottom:8}}>Memory Orbs</div>
        <div style={{fontFamily:"'Inter',sans-serif",fontSize:12,color:"rgba(160,140,200,0.6)"}}>Touch each glowing orb — they hold the truth about Alishba ✨</div>
      </div>

      <div style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:20,maxWidth:500,width:"100%",position:"relative",zIndex:1}}>
        {orbs.map(o=>(
          <div key={o.id} style={{display:"flex",flexDirection:"column",alignItems:"center",gap:8}}>
            <div onClick={()=>handleReveal(o.id)}
              style={{
                position:"relative",
                width:"100%",
                paddingBottom:"100%",
                borderRadius:"50%",
                cursor:"pointer",
                background: revealed[o.id]
                  ? `radial-gradient(circle at 28% 26%, white 0%, ${o.shine} 20%, ${o.color} 60%, rgba(0,0,0,0.04) 100%)`
                  : `radial-gradient(circle at 28% 26%, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.07) 55%, rgba(0,0,0,0.28) 100%)`,
                border: `2px solid ${revealed[o.id]?o.glow+"88":"rgba(255,255,255,0.12)"}`,
                boxShadow: revealed[o.id]
                  ? `0 0 26px ${o.glow}66, 0 0 52px ${o.glow}22, inset 0 2px 10px rgba(255,255,255,0.5), inset 0 -3px 12px rgba(0,0,0,0.06)`
                  : `0 8px 28px rgba(0,0,0,0.55), inset 0 1px 6px rgba(255,255,255,0.12), inset 0 -2px 8px rgba(0,0,0,0.28)`,
                transform: revealed[o.id] ? "scale(1.08)" : "scale(1)",
                transition:"all 0.55s cubic-bezier(0.34,1.56,0.64,1)",
              }}>
              {/* Specular highlights */}
              <div style={{position:"absolute",top:"10%",left:"16%",width:"26%",height:"14%",borderRadius:"50%",background:"rgba(255,255,255,0.65)",transform:"rotate(-32deg)",pointerEvents:"none"}}/>
              <div style={{position:"absolute",top:"22%",left:"28%",width:"11%",height:"7%",borderRadius:"50%",background:"rgba(255,255,255,0.38)",pointerEvents:"none"}}/>
              {/* Content inside */}
              <div style={{position:"absolute",inset:0,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:10,textAlign:"center",borderRadius:"50%",overflow:"hidden"}}>
                {revealed[o.id] ? (
                  <>
                    <div style={{fontSize:22,marginBottom:2,animation:"orb-pop 0.5s ease"}}>{o.emoji}</div>
                    <div style={{fontFamily:"'Outfit',sans-serif",fontSize:8,fontWeight:700,color:"rgba(20,0,40,0.88)",letterSpacing:"0.04em",marginBottom:2,lineHeight:1.2}}>{o.title}</div>
                    <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:8.5,color:"rgba(20,0,40,0.7)",lineHeight:1.38,fontStyle:"italic"}}>{o.text}</div>
                  </>
                ) : (
                  <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:5}}>
                    <div style={{fontSize:22,color:"rgba(200,180,255,0.5)",animation:`orb-glow-pulse 2.2s ${o.id*0.38}s ease-in-out infinite`}}>{o.icon}</div>
                    <div style={{fontSize:8,color:"rgba(200,180,255,0.38)",fontFamily:"'Outfit',sans-serif",letterSpacing:"0.06em"}}>tap</div>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div style={{marginTop:18,fontFamily:"'Outfit',sans-serif",fontSize:11,color:"rgba(200,170,255,0.45)",letterSpacing:"0.1em",position:"relative",zIndex:1}}>
        {revealedCount}/{orbs.length} revealed
      </div>

      {revealedCount >= 4 && (
        <div style={{marginTop:28,display:"flex",justifyContent:"center",animation:"fadeSlideUp 0.6s ease",position:"relative",zIndex:1}}>
          <button onClick={()=>{synth.playRipple();onComplete();}}
            style={{padding:"12px 34px",borderRadius:999,background:"rgba(160,100,255,0.15)",border:"1px solid rgba(160,100,255,0.42)",color:"rgba(220,190,255,0.92)",fontFamily:"'Outfit',sans-serif",fontSize:12,fontWeight:600,letterSpacing:"0.15em",textTransform:"uppercase",cursor:"pointer"}}>
            Continue to the Gift →
          </button>
        </div>
      )}
      <style>{`
        @keyframes orb-pop{from{opacity:0;transform:scale(0.4)}to{opacity:1;transform:scale(1)}}
        @keyframes orb-glow-pulse{0%,100%{opacity:0.28;transform:scale(1)}50%{opacity:0.7;transform:scale(1.22)}}
        @keyframes fadeSlideUp{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}
        @keyframes twinkle-orb{from{opacity:0.04}to{opacity:0.22}}
      `}</style>
    </div>
  );
}

/* ============================
   STEP: BEACH GIFT — Perfect Dark Starry Night
   ============================ */
function StepBeachGift({ onComplete }) {
  const [giftOpen, setGiftOpen] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);
  const [showContinue, setShowContinue] = useState(false);
  const open = () => {
    if(giftOpen) return;
    setGiftOpen(true); synth.playShatter();
    setTimeout(()=>{setShowFireworks(true);synth.playBloom();},800);
    setTimeout(()=>setShowContinue(true),4500);
  };
  return (
    <div style={{position:"relative",minHeight:"100vh",width:"100%",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",background:"linear-gradient(180deg,#010310 0%,#030215 45%,#050820 100%)",overflow:"hidden",padding:"32px 20px"}}>
      <FireworksCanvas active={showFireworks} />
      {/* Twinkling stars */}
      <div style={{position:"absolute",inset:0,pointerEvents:"none",zIndex:1}}>
        {Array.from({length:120}).map((_,i)=>(
          <div key={i} style={{position:"absolute",width:1+Math.random()*2.2,height:1+Math.random()*2.2,borderRadius:"50%",background:"white",opacity:0.1+Math.random()*0.58,left:`${Math.random()*100}%`,top:`${Math.random()*78}%`,animation:`twinkle-b ${2+Math.random()*3}s ease-in-out infinite ${Math.random()*4}s alternate`}} />
        ))}
      </div>
      {/* Moon */}
      <div style={{position:"absolute",top:"7%",right:"11%",width:62,height:62,borderRadius:"50%",background:"radial-gradient(circle at 35% 35%,#fffde7,#fff9c4)",boxShadow:"0 0 32px rgba(255,249,196,0.42), 0 0 80px rgba(255,249,196,0.12)",animation:"moon-glow-b 4s ease-in-out infinite",zIndex:3}} />
      <div style={{position:"absolute",top:"5%",right:"9%",width:92,height:92,borderRadius:"50%",background:"radial-gradient(circle,rgba(255,249,196,0.08),transparent 70%)",zIndex:2}} />
      {/* Ocean */}
      <div style={{position:"absolute",bottom:0,left:0,right:0,height:145,zIndex:2,overflow:"hidden"}}>
        <div style={{position:"absolute",bottom:72,left:0,right:0,height:78,background:"linear-gradient(to bottom,rgba(8,16,60,0.88),rgba(3,6,20,1))",borderRadius:"55% 55% 0 0 / 18% 18% 0 0"}} />
        <div style={{position:"absolute",bottom:0,left:0,right:0,height:74,background:"#03060f"}} />
        <div style={{position:"absolute",top:14,left:0,right:0,height:1,background:"linear-gradient(to right,transparent,rgba(255,230,120,0.13),transparent)"}} />
        <div style={{position:"absolute",bottom:72,right:"13%",width:3,height:66,background:"linear-gradient(to bottom,rgba(255,249,196,0.48),transparent)",borderRadius:4}} />
      </div>

      {!giftOpen ? (
        <div style={{position:"relative",zIndex:10,display:"flex",flexDirection:"column",alignItems:"center",gap:24}}>
          <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:"clamp(18px,4vw,30px)",color:"rgba(255,215,245,0.92)",fontStyle:"italic",textAlign:"center",textShadow:"0 0 28px rgba(255,150,210,0.35)"}}>A Special Gift Awaits You</div>
          <div onClick={open} style={{cursor:"pointer",position:"relative",width:170,height:165,filter:"drop-shadow(0 14px 38px rgba(233,30,99,0.48))"}}>
            {/* Gift box body */}
            <div style={{position:"absolute",bottom:0,left:8,right:8,height:118,background:"linear-gradient(135deg,#e91e63,#c2185b,#ad1457)",border:"1.5px solid #880e4f",borderRadius:"0 0 12px 12px",overflow:"hidden"}}>
              <div style={{position:"absolute",left:"50%",transform:"translateX(-50%)",width:28,height:"100%",background:"rgba(255,200,60,0.78)"}} />
              <div style={{position:"absolute",inset:0,background:"linear-gradient(to bottom right,rgba(255,255,255,0.08),transparent)"}} />
            </div>
            {/* Lid */}
            <div style={{position:"absolute",top:0,left:4,right:4,height:48,background:"linear-gradient(135deg,#c2185b,#e91e63,#f06292)",border:"1.5px solid #880e4f",borderRadius:"12px 12px 0 0",overflow:"hidden"}}>
              <div style={{position:"absolute",left:"50%",transform:"translateX(-50%)",width:28,height:"100%",background:"rgba(255,200,60,0.78)"}} />
              <div style={{position:"absolute",inset:0,background:"linear-gradient(to bottom right,rgba(255,255,255,0.12),transparent)"}} />
            </div>
            {/* Bow */}
            <div style={{position:"absolute",top:-16,left:"50%",transform:"translateX(-50%)",zIndex:10,display:"flex",alignItems:"center",gap:3}}>
              <div style={{width:32,height:26,borderRadius:"50% 50% 0 50%",border:"5px solid #e91e63",transform:"rotate(30deg)",background:"rgba(233,30,99,0.22)"}} />
              <div style={{width:11,height:11,borderRadius:"50%",background:"#e91e63",border:"1.5px solid #c2185b"}} />
              <div style={{width:32,height:26,borderRadius:"50% 50% 50% 0",border:"5px solid #e91e63",transform:"rotate(-30deg)",background:"rgba(233,30,99,0.22)"}} />
            </div>
            <div style={{position:"absolute",top:-38,left:"50%",transform:"translateX(-50%)",fontFamily:"'Cormorant Garamond',serif",fontSize:12,color:"rgba(255,200,225,0.88)",fontStyle:"italic",whiteSpace:"nowrap",animation:"bounce-float-b 1.6s ease-in-out infinite"}}>✨ Tap to open ✨</div>
          </div>
        </div>
      ) : (
        <div style={{position:"relative",zIndex:10,display:"flex",flexDirection:"column",alignItems:"center",gap:16,textAlign:"center"}}>
          <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:"clamp(28px,7vw,54px)",fontStyle:"italic",color:"white",lineHeight:1.15,textShadow:"0 0 45px rgba(255,150,230,0.6)",animation:"fadeSlideUp-b 1s ease"}}>
            <div style={{fontSize:"0.5em",letterSpacing:"0.24em",color:"rgba(255,200,240,0.88)",marginBottom:8}}>Happy Birthday</div>
            <div>Alishba Nadeem</div>
          </div>
          <div style={{fontFamily:"'Inter',sans-serif",fontSize:11,color:"rgba(200,170,255,0.65)",letterSpacing:"0.14em",textTransform:"uppercase",marginTop:10}}>Click anywhere in the sky to launch fireworks!</div>
        </div>
      )}

      {showContinue && (
        <div style={{position:"absolute",bottom:160,zIndex:20,display:"flex",justifyContent:"center",width:"100%",animation:"fadeSlideUp-b 0.8s ease"}}>
          <button onClick={()=>{synth.playRipple();onComplete();}}
            style={{padding:"13px 38px",borderRadius:999,background:"linear-gradient(135deg,#e91e63,#c2185b)",border:"none",color:"white",fontFamily:"'Outfit',sans-serif",fontSize:12,fontWeight:700,letterSpacing:"0.16em",textTransform:"uppercase",cursor:"pointer",boxShadow:"0 0 32px rgba(233,30,99,0.55)"}}>
            Savor the Cake →
          </button>
        </div>
      )}
      <style>{`
        @keyframes twinkle-b{from{opacity:0.06}to{opacity:0.68}}
        @keyframes moon-glow-b{0%,100%{box-shadow:0 0 24px rgba(255,249,196,0.38),0 0 80px rgba(255,249,196,0.09)}50%{box-shadow:0 0 44px rgba(255,249,196,0.54),0 0 110px rgba(255,249,196,0.14)}}
        @keyframes bounce-float-b{0%,100%{transform:translateX(-50%) translateY(0)}50%{transform:translateX(-50%) translateY(-7px)}}
        @keyframes fadeSlideUp-b{from{opacity:0;transform:translateY(22px)}to{opacity:1;transform:translateY(0)}}
      `}</style>
    </div>
  );
}

/* ============================
   STEP: BIRTHDAY CAKE — Dark Theme, Perfect Hold-to-Wish
   ============================ */
function StepCake({ onComplete }) {
  const [candleLit, setCandleLit] = useState(false);
  const [wishProgress, setWishProgress] = useState(0);
  const [wishing, setWishing] = useState(false);
  const [done, setDone] = useState(false);
  const intervalRef = useRef(null);
  const activeRef = useRef(false);
  const wishDoneRef = useRef(false);

  const light = () => { if(candleLit) return; setCandleLit(true); synth.playNote(8); synth.playBloom(); };

  const startWish = (e) => {
    e.preventDefault(); e.stopPropagation();
    if(!candleLit || wishDoneRef.current) return;
    if(activeRef.current) return;
    activeRef.current = true;
    setWishing(true);
    clearInterval(intervalRef.current);
    intervalRef.current = setInterval(()=>{
      setWishProgress(p=>{
        if(p >= 100){
          clearInterval(intervalRef.current);
          if(!wishDoneRef.current){
            wishDoneRef.current = true;
            activeRef.current = false;
            setDone(true);
            setWishing(false);
            synth.playBloom();
          }
          return 100;
        }
        if(Math.round(p)%15===0) synth.playNote(Math.floor(p/10)+3);
        return p + 1.6;
      });
    }, 28);
  };

  const stopWish = (e) => {
    if(e) { e.preventDefault(); e.stopPropagation(); }
    if(!activeRef.current) return;
    activeRef.current = false;
    setWishing(false);
    clearInterval(intervalRef.current);
    intervalRef.current = setInterval(()=>{
      setWishProgress(p=>{
        if(p <= 0){ clearInterval(intervalRef.current); return 0; }
        return p - 3.5;
      });
    }, 16);
  };

  return (
    <div style={{minHeight:"100vh",width:"100%",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",background:"linear-gradient(135deg,#080520,#0f0828,#08051e)",padding:"32px 20px",position:"relative",overflow:"hidden"}}>
      {/* Background sparkles */}
      <div style={{position:"absolute",inset:0,pointerEvents:"none",overflow:"hidden"}}>
        {Array.from({length:32}).map((_,i)=>(
          <div key={i} style={{position:"absolute",width:3+Math.random()*5,height:3+Math.random()*5,borderRadius:"50%",background:["#fce4ec","#e6e6fa","#fff9c4","#f3e5f5"][i%4],opacity:0.1+Math.random()*0.18,left:`${Math.random()*100}%`,top:`${Math.random()*100}%`,animation:`sparkle-cake ${5+Math.random()*6}s ease-in-out infinite ${Math.random()*5}s alternate`}} />
        ))}
      </div>

      <div style={{textAlign:"center",marginBottom:22,position:"relative",zIndex:5}}>
        <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:"clamp(20px,4vw,34px)",color:"rgba(220,200,255,0.95)",fontStyle:"italic",marginBottom:8}}>Alishba's Birthday Cake</div>
        <div style={{fontFamily:"'Inter',sans-serif",fontSize:12,color:"rgba(180,160,220,0.62)"}}>
          {!candleLit ? "Tap the candle to light it 🕯️" : !done ? "Hold the button below to make your wish" : "Your wish has been released ✨"}
        </div>
      </div>

      {/* Cake SVG — beautifully detailed */}
      <div onClick={light} style={{animation:"cake-float 3.5s ease-in-out infinite",cursor:candleLit?"default":"pointer",marginBottom:26,position:"relative",zIndex:5,filter:`drop-shadow(0 14px 40px rgba(180,80,255,${candleLit?0.55:0.3}))`}}>
        <svg width="260" height="225" viewBox="0 0 260 225">
          {/* === PLATE === */}
          <ellipse cx="130" cy="205" rx="118" ry="14" fill="#1e0a38" stroke="#4a1070" strokeWidth="1.8"/>
          <ellipse cx="130" cy="202" rx="108" ry="8.5" fill="rgba(255,255,255,0.03)"/>

          {/* === BOTTOM TIER === */}
          <ellipse cx="130" cy="192" rx="105" ry="21" fill="#3a0d5e"/>
          <rect x="25" y="135" width="210" height="58" fill="#4e0d82" rx="7"/>
          {/* Bottom tier pattern */}
          <rect x="25" y="135" width="210" height="58" fill="none" stroke="rgba(180,100,255,0.12)" strokeWidth="1" rx="7"/>
          {[45,75,105,135,165,195,220].map((x,i)=><ellipse key={i} cx={x} cy={136} rx={10} ry={13} fill="rgba(255,255,255,0.14)"/>)}
          {/* Bottom tier decoration dots */}
          {["#f48fb1","#ce93d8","#9575cd","#7c4dff","#ba68c8","#f48fb1","#ce93d8"].map((c,i)=>(
            <g key={i}>
              <circle cx={40+i*32} cy={176} r="6" fill={c} stroke="rgba(255,255,255,0.22)" strokeWidth="1.2"/>
              <circle cx={40+i*32} cy={176} r="2.5" fill="rgba(255,255,255,0.45)"/>
            </g>
          ))}
          <ellipse cx="130" cy="135" rx="105" ry="21" fill="#6a1aaa"/>

          {/* === MIDDLE TIER === */}
          <ellipse cx="130" cy="133" rx="88" ry="18" fill="#7b1fa2"/>
          <rect x="42" y="82" width="176" height="53" fill="#9c27b0" rx="6"/>
          {[58,88,118,148,178,202].map((x,i)=><ellipse key={i} cx={x} cy={83} rx={9} ry={11} fill="rgba(255,255,255,0.15)"/>)}
          {/* Middle tier stars */}
          {[68,108,130,152,192].map((x,i)=>(
            <text key={i} x={x} y={114} fontSize="11" fill="rgba(255,255,255,0.32)" textAnchor="middle">✦</text>
          ))}
          <ellipse cx="130" cy="82" rx="88" ry="18" fill="#ab47bc"/>

          {/* === TOP TIER === */}
          <ellipse cx="130" cy="80" rx="70" ry="15" fill="#ab47bc"/>
          <rect x="60" y="38" width="140" height="44" fill="#ce93d8" rx="6"/>
          {/* Top tier shimmer */}
          <rect x="60" y="38" width="140" height="10" fill="rgba(255,255,255,0.09)" rx="6"/>
          {[72,100,130,160,188].map((x,i)=><ellipse key={i} cx={x} cy={39} rx={8} ry={10} fill="rgba(255,255,255,0.2)"/>)}
          <ellipse cx="130" cy="38" rx="70" ry="15" fill="#e1bee7"/>
          {/* Top decorative swirls */}
          <path d="M78 60 Q95 55 112 62" stroke="rgba(255,255,255,0.35)" strokeWidth="1.5" fill="none" strokeLinecap="round"/>
          <path d="M148 60 Q165 55 182 62" stroke="rgba(255,255,255,0.35)" strokeWidth="1.5" fill="none" strokeLinecap="round"/>

          {/* === CANDLE === */}
          <rect x="124" y="8" width="12" height="32" fill="#ff80ab" rx="4"/>
          <rect x="126" y="8" width="4" height="32" fill="#ff4081" opacity="0.45"/>
          {/* Candle stripes */}
          {[14,20,26,32].map((y,i)=><line key={i} x1="124" y1={y} x2="136" y2={y} stroke="rgba(255,255,255,0.2)" strokeWidth="1"/>)}
          {/* Wick */}
          <line x1="130" y1="8" x2="130" y2="3" stroke="#4a148c" strokeWidth="1.8"/>

          {/* === FLAME === */}
          {candleLit && <>
            {/* Outer glow */}
            <ellipse cx="130" cy="-8" rx="14" ry="20" fill="rgba(255,180,0,0.18)" style={{animation:"flame-outer 0.55s ease-in-out infinite"}}/>
            {/* Main flame */}
            <ellipse cx="130" cy="-6" rx="8" ry="14" fill="#ffb300" opacity="0.95" style={{animation:"flame-flicker 0.38s ease-in-out infinite"}}/>
            {/* Inner flame */}
            <ellipse cx="130" cy="-5" rx="5" ry="9" fill="#ff6f00" style={{animation:"flame-flicker 0.38s 0.1s ease-in-out infinite reverse"}}/>
            {/* Core */}
            <ellipse cx="130" cy="-4" rx="2.5" ry="5" fill="#fffde7"/>
            {/* Glow ring */}
            <circle cx="130" cy="-6" r="18" fill="none" stroke="rgba(255,180,0,0.12)" strokeWidth="6" style={{animation:"flame-outer 0.55s ease-in-out infinite"}}/>
          </>}

          {!candleLit && <text x="130" y="220" textAnchor="middle" fontSize="10" fill="rgba(200,150,255,0.5)" fontFamily="Outfit">tap candle to light ↑</text>}
        </svg>
      </div>

      {/* Wish particles */}
      {done && Array.from({length:28}).map((_,i)=>(
        <div key={i} style={{position:"absolute",left:`${8+Math.random()*84}%`,top:`${14+Math.random()*48}%`,width:7+Math.random()*14,height:7+Math.random()*14,borderRadius:"50%",background:["#fce4ec","#e6e6fa","#f3e5f5","#fff9c4","#d1c4e9"][i%5],animation:`wish-float ${1.2+Math.random()*2}s ease-out ${Math.random()*0.7}s forwards`,pointerEvents:"none",zIndex:15,boxShadow:`0 0 ${6+Math.random()*8}px currentColor`}} />
      ))}

      {/* Controls */}
      <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:18,width:"100%",maxWidth:400,position:"relative",zIndex:5}}>
        {candleLit && !done && (
          <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:14,width:"100%"}}>
            <div
              onMouseDown={startWish}
              onMouseUp={stopWish}
              onMouseLeave={stopWish}
              onTouchStart={startWish}
              onTouchEnd={stopWish}
              onTouchCancel={stopWish}
              style={{
                padding:"16px 44px",
                borderRadius:999,
                background: wishing ? "rgba(190,120,255,0.26)" : "rgba(160,100,255,0.1)",
                border: `2.5px solid ${wishing ? "rgba(215,165,255,0.85)" : "rgba(160,100,255,0.38)"}`,
                color:"rgba(230,210,255,0.96)",
                fontFamily:"'Outfit',sans-serif",
                fontSize:15,
                fontWeight:600,
                letterSpacing:"0.07em",
                cursor:"pointer",
                userSelect:"none",
                WebkitUserSelect:"none",
                touchAction:"none",
                transition:"background 0.25s, border 0.25s, box-shadow 0.25s",
                textAlign:"center",
                boxShadow: wishing ? "0 0 30px rgba(190,120,255,0.6), 0 0 60px rgba(180,100,255,0.25)" : "none",
                minWidth:240,
                position:"relative",
                overflow:"hidden"
              }}>
              {/* Fill progress bar inside button */}
              <div style={{position:"absolute",left:0,top:0,height:"100%",width:`${wishProgress}%`,background:"rgba(200,150,255,0.18)",transition:"width 0.07s linear",borderRadius:999}}/>
              <span style={{position:"relative",zIndex:1}}>
                {wishing ? `✨ Wishing... ${Math.round(wishProgress)}%` : "Hold to Make a Wish ✨"}
              </span>
            </div>
            {wishProgress > 0 && (
              <div style={{width:"80%",height:6,background:"rgba(200,180,220,0.16)",borderRadius:999,overflow:"hidden"}}>
                <div style={{width:`${wishProgress}%`,height:"100%",background:"linear-gradient(90deg,#9c27b0,#e040fb,#ff80ab)",transition:"width 0.07s linear",boxShadow:"0 0 14px rgba(220,110,255,0.8)",borderRadius:999}} />
              </div>
            )}
          </div>
        )}

        {done && (
          <div style={{textAlign:"center",animation:"fadeSlideUp-cake 0.8s ease",maxWidth:420}}>
            <div style={{fontSize:28,marginBottom:14}}>🌟</div>
            <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:18,color:"rgba(235,215,255,0.92)",fontStyle:"italic",lineHeight:1.78,marginBottom:24}}>
              "Your heart has a silent gravity. It gathers beautiful minds, keeps quiet promises, and reflects the stars so gracefully."
            </div>
            <button onClick={()=>{synth.playRipple();onComplete();}}
              style={{padding:"12px 34px",borderRadius:999,background:"rgba(160,100,255,0.15)",border:"1px solid rgba(200,150,255,0.4)",color:"rgba(225,205,255,0.92)",fontFamily:"'Outfit',sans-serif",fontSize:12,fontWeight:600,letterSpacing:"0.15em",textTransform:"uppercase",cursor:"pointer"}}>
              Continue →
            </button>
          </div>
        )}
      </div>

      <style>{`
        @keyframes flame-flicker{0%,100%{transform:scaleY(1) scaleX(1) translateY(0)}25%{transform:scaleY(1.14) scaleX(0.86) translateY(-1px)}75%{transform:scaleY(0.92) scaleX(1.08) translateY(1px)}}
        @keyframes flame-outer{0%,100%{opacity:0.6;transform:scale(1)}50%{opacity:1;transform:scale(1.12)}}
        @keyframes cake-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}
        @keyframes wish-float{0%{opacity:1;transform:translateY(0) scale(1)}100%{opacity:0;transform:translateY(-130px) scale(0.2)}}
        @keyframes sparkle-cake{0%{transform:translateY(0) rotate(0)}100%{transform:translateY(-30px) rotate(180deg)}}
        @keyframes fadeSlideUp-cake{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:translateY(0)}}
      `}</style>
    </div>
  );
}

/* ============================
   STEP: CINEMATIC SCROLL — 3D Cute Cartoon Cards
   ============================ */
function CartoonGirl({ color, flip }) {
  return (
    <svg width="72" height="108" viewBox="0 0 72 108" style={{transform:flip?"scaleX(-1)":"none",flexShrink:0}}>
      <ellipse cx="36" cy="74" rx="20" ry="26" fill={color}/>
      <ellipse cx="36" cy="92" rx="23" ry="11" fill={color} opacity="0.62"/>
      <circle cx="36" cy="36" r="22" fill="#f9dcc4"/>
      <ellipse cx="36" cy="20" rx="22" ry="12" fill="#4a148c"/>
      <ellipse cx="36" cy="25" rx="22" ry="8.5" fill="#6a1b9a"/>
      <ellipse cx="14" cy="36" rx="7" ry="12" fill="#4a148c"/>
      <ellipse cx="58" cy="36" rx="7" ry="12" fill="#4a148c"/>
      <circle cx="13" cy="36" r="6.5" fill="#f9dcc4" stroke="#e0a87b" strokeWidth="1.2"/>
      <circle cx="59" cy="36" r="6.5" fill="#f9dcc4" stroke="#e0a87b" strokeWidth="1.2"/>
      <circle cx="27" cy="36" r="5.5" fill="white"/><circle cx="45" cy="36" r="5.5" fill="white"/>
      <circle cx="28" cy="37" r="3.2" fill="#1a237e"/><circle cx="46" cy="37" r="3.2" fill="#1a237e"/>
      <circle cx="29.5" cy="35.5" r="1.3" fill="white"/><circle cx="47.5" cy="35.5" r="1.3" fill="white"/>
      <circle cx="20" cy="43" r="5.5" fill="#f48fb1" opacity="0.52"/>
      <circle cx="52" cy="43" r="5.5" fill="#f48fb1" opacity="0.52"/>
      <path d="M28 47 Q36 52 44 47" stroke="#c2185b" strokeWidth="1.6" fill="none" strokeLinecap="round"/>
      <path d={flip?"M20 63 Q8 69 10 84":"M52 63 Q64 69 62 84"} stroke={color} strokeWidth="9.5" fill="none" strokeLinecap="round"/>
      <path d={flip?"M52 63 Q64 69 62 84":"M20 63 Q8 69 10 84"} stroke={color} strokeWidth="9.5" fill="none" strokeLinecap="round"/>
      <rect x="22" y="97" width="11" height="12" fill={color} rx="5.5"/>
      <rect x="39" y="97" width="11" height="12" fill={color} rx="5.5"/>
    </svg>
  );
}

function FloatingCard3D({ text, tag, index, visible }) {
  const pairs = [["#f48fb1","#ce93d8"],["#ce93d8","#9575cd"],["#80cbc4","#ce93d8"]];
  return (
    <div style={{display:"flex",alignItems:"flex-end",justifyContent:"center",opacity:visible?1:0,transform:visible?"translateY(0) scale(1)":"translateY(44px) scale(0.9)",filter:visible?"blur(0)":"blur(10px)",transition:"all 1.35s cubic-bezier(0.16,1,0.3,1)"}}>
      <div style={{animation:`char-sway-s 2.8s ${index*0.22}s ease-in-out infinite alternate`,transformOrigin:"bottom center",marginRight:-8,zIndex:2}}>
        <CartoonGirl color={pairs[index%3][0]} flip={false}/>
      </div>
      <div style={{position:"relative",background:"linear-gradient(148deg,rgba(255,255,255,0.12),rgba(255,255,255,0.04))",backdropFilter:"blur(26px)",border:"1px solid rgba(255,255,255,0.19)",borderRadius:24,padding:"24px 22px",maxWidth:290,textAlign:"center",boxShadow:"0 28px 70px rgba(0,0,0,0.48),0 0 0 1px rgba(255,255,255,0.05),inset 0 1px 0 rgba(255,255,255,0.16)",transform:"perspective(750px) rotateY(-2.5deg)",zIndex:5,marginBottom:24}}>
        <div style={{position:"absolute",top:0,left:0,right:0,height:"44%",borderRadius:"24px 24px 0 0",background:"linear-gradient(to bottom,rgba(255,255,255,0.08),transparent)",pointerEvents:"none"}}/>
        <div style={{fontFamily:"'Outfit',sans-serif",fontSize:9,letterSpacing:"0.26em",color:"rgba(200,180,255,0.82)",textTransform:"uppercase",marginBottom:11,background:"rgba(160,100,255,0.16)",padding:"4px 13px",borderRadius:999,display:"inline-block",border:"1px solid rgba(200,150,255,0.22)"}}>{tag}</div>
        <p style={{fontFamily:"'Cormorant Garamond',serif",fontSize:"clamp(13px,2.4vw,18px)",color:"rgba(242,235,255,0.97)",fontStyle:"italic",fontWeight:300,lineHeight:1.7,margin:0}}>"{text}"</p>
        <div style={{position:"absolute",top:8,left:8,fontSize:9,color:"rgba(200,170,255,0.3)"}}>✦</div>
        <div style={{position:"absolute",top:8,right:8,fontSize:9,color:"rgba(200,170,255,0.3)"}}>✦</div>
        <div style={{position:"absolute",bottom:8,left:8,fontSize:9,color:"rgba(200,170,255,0.3)"}}>✦</div>
        <div style={{position:"absolute",bottom:8,right:8,fontSize:9,color:"rgba(200,170,255,0.3)"}}>✦</div>
      </div>
      <div style={{animation:`char-sway-s 2.8s ${0.65+index*0.22}s ease-in-out infinite alternate`,transformOrigin:"bottom center",marginLeft:-8,zIndex:2}}>
        <CartoonGirl color={pairs[index%3][1]} flip={true}/>
      </div>
    </div>
  );
}

function StepScroll({ onComplete }) {
  const [visible, setVisible] = useState({});
  const refs = useRef([]);
  const sequences = [
    {tag:"Resonance",   text:"Some people just have an energy that makes the world a little lighter."},
    {tag:"Sincerity",   text:"You are one of those rare people, Alishba Nadeem."},
    {tag:"Inspiration", text:"Never lose that quiet, brilliant spark — the world needs it."},
  ];
  useEffect(() => {
    const obs = new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting)setVisible(v=>({...v,[e.target.dataset.idx]:true}))}),{threshold:0.22});
    refs.current.forEach(r=>r&&obs.observe(r));
    return ()=>obs.disconnect();
  }, []);
  return (
    <div style={{width:"100%",background:"linear-gradient(to bottom,#080520,#0f0828,#0a051e)",minHeight:"220vh",position:"relative"}}>
      <div style={{position:"fixed",top:0,left:0,right:0,bottom:0,pointerEvents:"none",overflow:"hidden",zIndex:0}}>
        <div style={{position:"absolute",top:"20%",left:"8%",width:320,height:320,borderRadius:"50%",background:"radial-gradient(ellipse,rgba(100,50,200,0.07),transparent 70%)"}}/>
        <div style={{position:"absolute",bottom:"20%",right:"8%",width:360,height:360,borderRadius:"50%",background:"radial-gradient(ellipse,rgba(180,60,160,0.07),transparent 70%)"}}/>
        {Array.from({length:38}).map((_,i)=>(
          <div key={i} style={{position:"absolute",width:1.5,height:1.5,borderRadius:"50%",background:"rgba(200,180,255,0.42)",left:`${Math.random()*100}%`,top:`${Math.random()*100}%`,animation:`twinkle-sc ${3+Math.random()*4}s ease-in-out infinite ${Math.random()*4}s alternate`}}/>
        ))}
      </div>
      <div style={{display:"flex",flexDirection:"column",alignItems:"center",maxWidth:720,margin:"0 auto",padding:"18vh 20px",gap:"58vh",position:"relative",zIndex:1}}>
        {sequences.map((s,i)=>(
          <div key={i} ref={el=>refs.current[i]=el} data-idx={i} style={{width:"100%",display:"flex",flexDirection:"column",alignItems:"center"}}>
            <FloatingCard3D text={s.text} tag={s.tag} index={i} visible={!!visible[i]}/>
          </div>
        ))}
        <div ref={el=>refs.current[3]=el} data-idx={3}
          style={{display:"flex",flexDirection:"column",alignItems:"center",gap:16,opacity:visible[3]?1:0,transform:visible[3]?"translateY(0)":"translateY(34px)",transition:"all 1.2s ease"}}>
          <div style={{fontSize:30,animation:"spin-sc 4s linear infinite",color:"rgba(200,170,255,0.85)"}}>✦</div>
          <div style={{fontFamily:"'Outfit',sans-serif",fontSize:17,color:"rgba(225,205,255,0.92)",fontWeight:500,letterSpacing:"0.05em"}}>The Sunrise Awaits</div>
          <button onClick={()=>{synth.playRipple();onComplete();}}
            style={{padding:"13px 38px",borderRadius:999,background:"linear-gradient(135deg,rgba(160,100,255,0.2),rgba(200,80,180,0.2))",border:"1px solid rgba(200,150,255,0.4)",color:"rgba(225,205,255,0.92)",fontFamily:"'Outfit',sans-serif",fontSize:12,fontWeight:600,letterSpacing:"0.15em",textTransform:"uppercase",cursor:"pointer",marginTop:10}}>
            Shed Final Light →
          </button>
        </div>
      </div>
      <style>{`
        @keyframes spin-sc{to{transform:rotate(360deg)}}
        @keyframes char-sway-s{from{transform:rotate(-5.5deg)}to{transform:rotate(5.5deg)}}
        @keyframes twinkle-sc{from{opacity:0.08}to{opacity:0.52}}
      `}</style>
    </div>
  );
}

/* ============================
   POWERPUFF GIRLS — Exact from provided code
   ============================ */
function PowerPuffGirlsScene() {
  return (
    <div style={{display:"flex",gap:"28px",justifyContent:"center",alignItems:"flex-end",padding:"16px 0 6px"}}>
      <style>{`
        @keyframes ppf{from{transform:translateY(0)}to{transform:translateY(18px)}}
        .pp-trail{position:absolute;bottom:-6px;left:50%;transform:translateX(-50%);border-radius:50%;filter:blur(8px);animation:trail-pulse 1.5s ease-in-out infinite alternate}
        @keyframes trail-pulse{from{transform:translateX(-50%) scaleY(0.5)}to{transform:translateX(-50%) scaleY(1.25)}}
        .ppg-bubbles{animation:ppf 1.8s 0.1s ease-in-out infinite alternate}
        .ppg-blossom{animation:ppf 1.8s 0.35s ease-in-out infinite alternate}
        .ppg-buttercup{animation:ppf 1.8s 0.55s ease-in-out infinite alternate}
      `}</style>

      {/* ===== BUBBLES (blue, yellow pigtails) ===== */}
      <div className="ppg-bubbles" style={{position:"relative",display:"flex",flexDirection:"column",alignItems:"center",width:82}}>
        <div style={{position:"absolute",top:16,left:-12,zIndex:8,width:22,height:22,borderRadius:"50%",background:"#fcdb04",border:"2.5px solid #000",boxShadow:"2px 2px 0 #000"}}/>
        <div style={{position:"absolute",top:16,right:-12,zIndex:8,width:22,height:22,borderRadius:"50%",background:"#fcdb04",border:"2.5px solid #000",boxShadow:"-2px 2px 0 #000"}}/>
        <div style={{position:"absolute",top:12,left:-6,zIndex:9,width:9,height:9,borderRadius:"50%",background:"#4fb8e8",border:"2px solid #000"}}/>
        <div style={{position:"absolute",top:12,right:-6,zIndex:9,width:9,height:9,borderRadius:"50%",background:"#4fb8e8",border:"2px solid #000"}}/>
        <div style={{width:82,height:68,border:"3px solid #000",borderRadius:"50%",overflow:"hidden",background:"#f4cfb4",position:"relative",zIndex:5,boxShadow:"0 4px 0 rgba(0,0,0,0.35)"}}>
          <div style={{position:"absolute",top:0,left:0,width:"100%",height:"44%",background:"radial-gradient(ellipse 88px 62px at 22% -12%,#fcdb04 50%,transparent 51%),radial-gradient(ellipse 88px 62px at 78% -12%,#fcdb04 50%,transparent 51%)"}}/>
          <div style={{position:"absolute",top:"44%",left:"8%",width:"84%",display:"flex",justifyContent:"space-between"}}>
            {[0,1].map(i=>(
              <div key={i} style={{width:28,height:28,border:"2.5px solid #000",borderRadius:"50%",background:"#fff",overflow:"hidden",position:"relative"}}>
                <div style={{width:"92%",height:"88%",borderRadius:"50%",background:"#53a7e7",position:"absolute",top:"5%",left:i===0?"-6%":"6%"}}/>
                <div style={{width:"52%",height:"50%",borderRadius:"50%",background:"#000",position:"absolute",top:"20%",left:"20%"}}/>
                <div style={{width:"18%",height:"18%",borderRadius:"50%",background:"#fff",position:"absolute",top:"14%",left:"56%"}}/>
              </div>
            ))}
          </div>
          <div style={{position:"absolute",bottom:"14%",left:"50%",transform:"translateX(-50%)",width:13,height:8,border:"2px solid #000",borderRadius:"50%",borderTop:"none",borderLeft:"none",borderRight:"none"}}/>
        </div>
        <div style={{width:32,height:24,clipPath:"polygon(8% 0,92% 0,100% 100%,0 100%)",background:"linear-gradient(to bottom,#53a7e7 0 27%,#000 27% 72%,#53a7e7 72% 100%)",border:"2px solid #000",marginTop:-2,position:"relative",zIndex:4}}/>
        <div style={{position:"absolute",top:70,left:-16,width:32,height:12,background:"#f4cfb4",border:"2px solid #000",borderRadius:20,transform:"rotate(12deg)",zIndex:4}}/>
        <div style={{position:"absolute",top:70,right:-16,width:32,height:12,background:"#f4cfb4",border:"2px solid #000",borderRadius:20,transform:"rotate(-12deg)",zIndex:4}}/>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:3,width:34,marginTop:-1}}>
          {[0,1].map(i=>(
            <div key={i} style={{width:14,height:22,border:"2.5px solid #000",background:"#fff",borderRadius:"50% 50% 50% 50% / 50% 50% 40% 40%",position:"relative",top:-2}}>
              <div style={{position:"absolute",bottom:0,left:"50%",transform:"translateX(-50%)",width:"130%",height:"40%",background:"#000",borderRadius:"0 0 50% 50%",marginLeft:"-15%"}}/>
            </div>
          ))}
        </div>
        <div className="pp-trail" style={{width:60,height:18,background:"#53a7e7",opacity:0.4}}/>
      </div>

      {/* ===== BLOSSOM (pink, red bow, long orange hair) ===== */}
      <div className="ppg-blossom" style={{position:"relative",display:"flex",flexDirection:"column",alignItems:"center",width:82}}>
        <div style={{position:"absolute",top:-8,left:"50%",transform:"translateX(-50%)",zIndex:9,display:"flex",alignItems:"center"}}>
          <div style={{width:28,height:62,borderRadius:"50% 50% 50% 50% / 60% 60% 40% 40%",background:"#c50001",border:"2px solid #000",transform:"rotate(-14deg)",transformOrigin:"right center"}}/>
          <div style={{width:14,height:18,borderRadius:"42%",background:"#c50001",border:"2px solid #000",zIndex:5,margin:"0 2px"}}/>
          <div style={{width:28,height:62,borderRadius:"50% 50% 50% 50% / 60% 60% 40% 40%",background:"#c50001",border:"2px solid #000",transform:"rotate(14deg) scaleX(-1)",transformOrigin:"left center"}}/>
        </div>
        <div style={{position:"absolute",top:58,zIndex:2,width:"54%",height:36,background:"#f66718",borderRadius:"0 0 50% 50%",filter:"drop-shadow(0 3px 0 #000) drop-shadow(0 -1px 0 #000)"}}/>
        <div style={{width:82,height:68,border:"3px solid #000",borderRadius:"50%",overflow:"hidden",background:"#f4cfb4",position:"relative",zIndex:5,boxShadow:"0 4px 0 rgba(0,0,0,0.35)"}}>
          <div style={{position:"absolute",top:0,left:0,width:"100%",height:"65%",background:"#f66718",clipPath:"polygon(0% 100%,0% 0%,100% 0%,100% 100%,85% 100%,75% 60%,75% 100%,60% 100%,50% 45%,40% 100%,25% 100%,25% 60%,15% 100%)"}}/>
          <div style={{position:"absolute",top:"44%",left:"8%",width:"84%",display:"flex",justifyContent:"space-between"}}>
            {[0,1].map(i=>(
              <div key={i} style={{width:28,height:28,border:"2.5px solid #000",borderRadius:"50%",background:"#fff",overflow:"hidden",position:"relative"}}>
                <div style={{width:"92%",height:"88%",borderRadius:"50%",background:"#ec64ae",position:"absolute",top:"5%",left:i===0?"-6%":"6%"}}/>
                <div style={{width:"52%",height:"50%",borderRadius:"50%",background:"#000",position:"absolute",top:"20%",left:"20%"}}/>
                <div style={{width:"18%",height:"18%",borderRadius:"50%",background:"#fff",position:"absolute",top:"14%",left:"56%"}}/>
              </div>
            ))}
          </div>
          <div style={{position:"absolute",bottom:"14%",left:"50%",transform:"translateX(-50%)",width:13,height:8,border:"2px solid #000",borderRadius:"50%",borderTop:"none",borderLeft:"none",borderRight:"none"}}/>
        </div>
        <div style={{width:32,height:24,clipPath:"polygon(8% 0,92% 0,100% 100%,0 100%)",background:"linear-gradient(to bottom,#ec64ae 0 27%,#000 27% 72%,#ec64ae 72% 100%)",border:"2px solid #000",marginTop:-2,position:"relative",zIndex:4}}/>
        <div style={{position:"absolute",top:70,left:-14,width:30,height:12,background:"#f4cfb4",border:"2px solid #000",borderRadius:20,transform:"rotate(-22deg)",zIndex:4}}/>
        <div style={{position:"absolute",top:58,right:-16,width:30,height:12,background:"#f4cfb4",border:"2px solid #000",borderRadius:20,transform:"rotate(-70deg)",zIndex:4}}/>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:3,width:34,marginTop:-1}}>
          {[0,1].map(i=>(
            <div key={i} style={{width:14,height:22,border:"2.5px solid #000",background:"#fff",borderRadius:"50% 50% 50% 50% / 50% 50% 40% 40%",position:"relative",top:-2}}>
              <div style={{position:"absolute",bottom:0,left:"50%",transform:"translateX(-50%)",width:"130%",height:"40%",background:"#000",borderRadius:"0 0 50% 50%",marginLeft:"-15%"}}/>
            </div>
          ))}
        </div>
        <div className="pp-trail" style={{width:60,height:18,background:"#ec64ae",opacity:0.4}}/>
      </div>

      {/* ===== BUTTERCUP (green, short black hair) ===== */}
      <div className="ppg-buttercup" style={{position:"relative",display:"flex",flexDirection:"column",alignItems:"center",width:82}}>
        <div style={{position:"absolute",top:8,left:"50%",transform:"translateX(-50%)",zIndex:8,width:108,display:"flex",justifyContent:"space-between"}}>
          <div style={{width:33,height:21,background:"#000",borderRadius:"0 0 50% 50%",transform:"rotate(12deg)",border:"1.5px solid #333"}}/>
          <div style={{width:33,height:21,background:"#000",borderRadius:"0 0 50% 50%",transform:"rotate(-12deg) scaleX(-1)",border:"1.5px solid #333"}}/>
        </div>
        <div style={{position:"absolute",top:6,right:14,zIndex:9,width:10,height:14,background:"#000",clipPath:"polygon(20% 100%,10% 30%,38% 42%,48% 8%,90% 100%)",transform:"rotate(10deg)"}}/>
        <div style={{width:82,height:68,border:"3px solid #000",borderRadius:"50%",overflow:"hidden",background:"#f4cfb4",position:"relative",zIndex:5,boxShadow:"0 4px 0 rgba(0,0,0,0.35)"}}>
          <div style={{position:"absolute",top:0,left:0,width:"100%",height:"65%",background:"#000",clipPath:"polygon(0 0,100% 0,100% 100%,53% 100%,50% 45%,47% 100%,0 100%)"}}/>
          <div style={{position:"absolute",top:"44%",left:"8%",width:"84%",display:"flex",justifyContent:"space-between"}}>
            {[0,1].map(i=>(
              <div key={i} style={{position:"relative",width:28,height:28}}>
                <div style={{width:28,height:28,border:"2.5px solid #000",borderRadius:"50%",background:"#fff",overflow:"hidden",position:"relative"}}>
                  <div style={{width:"92%",height:"88%",borderRadius:"50%",background:"#63c253",position:"absolute",top:"5%",left:i===0?"-6%":"6%"}}/>
                  <div style={{width:"52%",height:"50%",borderRadius:"50%",background:"#000",position:"absolute",top:"20%",left:"20%"}}/>
                  <div style={{width:"18%",height:"18%",borderRadius:"50%",background:"#fff",position:"absolute",top:"14%",left:"56%"}}/>
                </div>
                <div style={{position:"absolute",top:0,left:0,width:"100%",height:"48%",background:"#f4cfb4",borderBottom:"2px solid #000",borderRadius:i===0?"50% 0 0 0":"0 50% 0 0",transform:i===0?"rotate(18deg)":"rotate(-18deg)",zIndex:5,transformOrigin:i===0?"right bottom":"left bottom"}}/>
              </div>
            ))}
          </div>
          <div style={{position:"absolute",bottom:"14%",left:"50%",transform:"translateX(-50%)",width:11,height:7,border:"2px solid #000",borderRadius:"50%",borderTop:"none",borderLeft:"none",borderRight:"none"}}/>
        </div>
        <div style={{width:32,height:24,clipPath:"polygon(8% 0,92% 0,100% 100%,0 100%)",background:"linear-gradient(to bottom,#63c253 0 27%,#000 27% 72%,#63c253 72% 100%)",border:"2px solid #000",marginTop:-2,position:"relative",zIndex:4}}/>
        <div style={{position:"absolute",top:65,left:-20,width:34,height:12,background:"#f4cfb4",border:"2px solid #000",borderRadius:20,transform:"rotate(35deg)",zIndex:4}}/>
        <div style={{position:"absolute",top:65,right:-20,width:34,height:12,background:"#f4cfb4",border:"2px solid #000",borderRadius:20,transform:"rotate(-35deg)",zIndex:4}}/>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:3,width:34,marginTop:-1}}>
          {[0,1].map(i=>(
            <div key={i} style={{width:14,height:22,border:"2.5px solid #000",background:"#fff",borderRadius:"50% 50% 50% 50% / 50% 50% 40% 40%",position:"relative",top:-2}}>
              <div style={{position:"absolute",bottom:0,left:"50%",transform:"translateX(-50%)",width:"130%",height:"40%",background:"#000",borderRadius:"0 0 50% 50%",marginLeft:"-15%"}}/>
            </div>
          ))}
        </div>
        <div className="pp-trail" style={{width:60,height:18,background:"#63c253",opacity:0.4}}/>
      </div>
    </div>
  );
}

/* ============================
   KAWAII BUNNY
   ============================ */
function KawaiiAnimal() {
  return (
    <div style={{position:"relative",width:110,height:122,flexShrink:0}}>
      <style>{`
        @keyframes kawaii-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
        @keyframes ear-wiggle-l{0%,100%{transform:rotate(-8deg)}50%{transform:rotate(3deg)}}
        @keyframes ear-wiggle-r{0%,100%{transform:rotate(8deg)}50%{transform:rotate(-3deg)}}
        .kw{animation:kawaii-float 3.2s ease-in-out infinite}
      `}</style>
      <div className="kw">
        <svg width="110" height="122" viewBox="0 0 110 122">
          <ellipse cx="55" cy="90" rx="30" ry="31" fill="#fff" stroke="#e8b4d0" strokeWidth="2.2"/>
          <ellipse cx="55" cy="97" rx="17" ry="19" fill="#ffe8f2" stroke="#e8b4d0" strokeWidth="1.2"/>
          <path d="M55 96 C53 93.5,49,93.5,49,97 C49,100,55,104,55,104 C55,104,61,100,61,97 C61,93.5,57,93.5,55,96Z" fill="#f48fb1" opacity="0.55"/>
          <ellipse cx="27" cy="85" rx="11" ry="8" fill="#fff" stroke="#e8b4d0" strokeWidth="2" transform="rotate(-22 27 85)"/>
          <ellipse cx="83" cy="85" rx="11" ry="8" fill="#fff" stroke="#e8b4d0" strokeWidth="2" transform="rotate(22 83 85)"/>
          <ellipse cx="42" cy="113" rx="11" ry="12" fill="#fff" stroke="#e8b4d0" strokeWidth="2"/>
          <ellipse cx="68" cy="113" rx="11" ry="12" fill="#fff" stroke="#e8b4d0" strokeWidth="2"/>
          <circle cx="55" cy="52" r="30" fill="#fff" stroke="#e8b4d0" strokeWidth="2.2"/>
          <ellipse cx="33" cy="26" rx="11" ry="16" fill="#fff" stroke="#e8b4d0" strokeWidth="2" style={{animation:"ear-wiggle-l 2.2s ease-in-out infinite",transformOrigin:"33px 38px"}}/>
          <ellipse cx="33" cy="26" rx="6.5" ry="11" fill="#ffc0d8"/>
          <ellipse cx="77" cy="26" rx="11" ry="16" fill="#fff" stroke="#e8b4d0" strokeWidth="2" style={{animation:"ear-wiggle-r 2.2s 0.4s ease-in-out infinite",transformOrigin:"77px 38px"}}/>
          <ellipse cx="77" cy="26" rx="6.5" ry="11" fill="#ffc0d8"/>
          <circle cx="43" cy="52" r="8.5" fill="white" stroke="#e8b4d0" strokeWidth="1.2"/>
          <circle cx="67" cy="52" r="8.5" fill="white" stroke="#e8b4d0" strokeWidth="1.2"/>
          <circle cx="44" cy="53" r="5.5" fill="#1a1a2e"/><circle cx="68" cy="53" r="5.5" fill="#1a1a2e"/>
          <circle cx="46" cy="50.5" r="2.2" fill="white"/><circle cx="70" cy="50.5" r="2.2" fill="white"/>
          <ellipse cx="34" cy="60" rx="8.5" ry="5.5" fill="#f48fb1" opacity="0.5"/>
          <ellipse cx="76" cy="60" rx="8.5" ry="5.5" fill="#f48fb1" opacity="0.5"/>
          <ellipse cx="55" cy="59" rx="4" ry="2.5" fill="#e8b4d0"/>
          <path d="M49 64 Q55 69.5 61 64" stroke="#e8b4d0" strokeWidth="1.8" fill="none" strokeLinecap="round"/>
          <line x1="28" y1="58" x2="44" y2="60" stroke="#e8b4d0" strokeWidth="1" opacity="0.6"/>
          <line x1="28" y1="62" x2="44" y2="62" stroke="#e8b4d0" strokeWidth="1" opacity="0.6"/>
          <line x1="66" y1="60" x2="82" y2="58" stroke="#e8b4d0" strokeWidth="1" opacity="0.6"/>
          <line x1="66" y1="62" x2="82" y2="62" stroke="#e8b4d0" strokeWidth="1" opacity="0.6"/>
          <text x="8" y="38" fontSize="9" fill="#ffd700" opacity="0.65">✦</text>
          <text x="92" y="36" fontSize="9" fill="#ffd700" opacity="0.65">✦</text>
          <text x="50" y="14" fontSize="7" fill="#f48fb1" opacity="0.55">✦</text>
        </svg>
      </div>
    </div>
  );
}

/* ============================
   STEP: CLOSURE — with working ripples
   ============================ */
function StepClosure({ onRestart }) {
  const [ripples, addRipple] = useRipples();
  const handleTap = useCallback((e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    addRipple(e.clientX - rect.left, e.clientY - rect.top);
  }, [addRipple]);

  return (
    <div onClick={handleTap} style={{position:"fixed",inset:0,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",background:"linear-gradient(160deg,#0a0520,#120430,#060318)",overflow:"hidden",cursor:"crosshair",userSelect:"none",zIndex:50}}>
      {/* Ambient radial glows */}
      <div style={{position:"absolute",top:"10%",left:"5%",width:400,height:400,borderRadius:"50%",background:"radial-gradient(ellipse,rgba(120,60,200,0.1),transparent 70%)",pointerEvents:"none"}}/>
      <div style={{position:"absolute",bottom:"10%",right:"5%",width:450,height:450,borderRadius:"50%",background:"radial-gradient(ellipse,rgba(200,60,180,0.08),transparent 70%)",pointerEvents:"none"}}/>
      {/* Twinkling stars */}
      {Array.from({length:55}).map((_,i)=>(
        <div key={i} style={{position:"absolute",width:1+Math.random()*2.2,height:1+Math.random()*2.2,borderRadius:"50%",background:"white",opacity:0.08+Math.random()*0.42,left:`${Math.random()*100}%`,top:`${Math.random()*100}%`,pointerEvents:"none",animation:`twinkle-cl ${2+Math.random()*3.5}s ease-in-out infinite ${Math.random()*3}s alternate`}}/>
      ))}

      {/* Working Ripples */}
      {ripples.map(r=>(
        <div key={r.id} style={{
          position:"absolute",
          left:r.x, top:r.y,
          width:60, height:60,
          borderRadius:"50%",
          border:"2px solid rgba(200,150,255,0.65)",
          background:"rgba(255,255,255,0.025)",
          backdropFilter:"blur(3px)",
          transform:"translate(-50%,-50%) scale(0)",
          animation:"ripple-cl 1.2s cubic-bezier(0.1,0.8,0.25,1) forwards",
          pointerEvents:"none",
          zIndex:20
        }}/>
      ))}

      {/* PowerPuff Girls */}
      <PowerPuffGirlsScene />

      <div style={{position:"relative",zIndex:10,textAlign:"center",maxWidth:540,padding:"0 24px"}}>
        <div style={{fontFamily:"'Outfit',sans-serif",fontSize:11,letterSpacing:"0.36em",color:"rgba(200,150,255,0.72)",textTransform:"uppercase",marginBottom:14,animation:"fadeSlideUp-cl 1s 0.4s both"}}>
          Happy Birthday
        </div>
        <h1 style={{fontFamily:"'Cormorant Garamond',serif",fontSize:"clamp(34px,8vw,64px)",color:"rgba(228,210,255,0.97)",fontStyle:"italic",fontWeight:500,lineHeight:1.08,marginBottom:22,letterSpacing:"-0.01em",animation:"fadeSlideUp-cl 1.4s 0.7s both",filter:"drop-shadow(0 2px 32px rgba(200,150,255,0.25))"}}>
          Alishba Nadeem
        </h1>
        <p style={{fontFamily:"'Inter',sans-serif",fontSize:"clamp(13px,2.5vw,15px)",lineHeight:1.88,color:"rgba(200,180,255,0.72)",maxWidth:460,margin:"0 auto 28px",animation:"fadeSlideUp-cl 1.2s 1.1s both"}}>
          Wishing you a year as beautiful, calming, and rare as your presence.<br/>
          May every path ahead be lit by the same peace you offer so generously to others.
        </p>
        <div style={{display:"flex",justifyContent:"center",marginBottom:18}}>
          <KawaiiAnimal/>
        </div>
        <div style={{fontFamily:"'Outfit',sans-serif",fontSize:10,letterSpacing:"0.16em",color:"rgba(200,150,255,0.38)",textTransform:"uppercase",marginBottom:28,animation:"blink-cl 3s ease-in-out infinite"}}>
          Tap anywhere to ripple ✦
        </div>
        <button onClick={e=>{e.stopPropagation();synth.playBloom();onRestart();}}
          style={{padding:"11px 30px",borderRadius:999,background:"rgba(160,100,255,0.1)",border:"1px solid rgba(200,150,255,0.3)",color:"rgba(225,205,255,0.9)",fontFamily:"'Outfit',sans-serif",fontSize:11,fontWeight:600,letterSpacing:"0.15em",textTransform:"uppercase",cursor:"pointer",transition:"all 0.3s"}}>
          Begin Anew ↩
        </button>
      </div>

      <div style={{position:"absolute",bottom:18,fontFamily:"'Outfit',sans-serif",fontSize:9,letterSpacing:"0.22em",color:"rgba(200,150,255,0.2)",textTransform:"uppercase"}}>
        Crafted with Care ✦
      </div>

      <style>{`
        @keyframes ripple-cl{to{transform:translate(-50%,-50%) scale(10);opacity:0}}
        @keyframes fadeSlideUp-cl{from{opacity:0;transform:translateY(18px);filter:blur(6px)}to{opacity:1;transform:translateY(0);filter:blur(0)}}
        @keyframes blink-cl{0%,100%{opacity:0.25}50%{opacity:0.65}}
        @keyframes twinkle-cl{from{opacity:0.06}to{opacity:0.52}}
      `}</style>
    </div>
  );
}

/* ============================
   MAIN APP
   ============================ */
export default function App() {
  const [step, setStep] = useState("entry");
  const [unlocked, setUnlocked] = useState(["entry"]);
  const [muted, setMuted] = useState(true);

  const next = (s) => {
    if(!unlocked.includes(s)) setUnlocked(u=>[...u,s]);
    setStep(s);
    window.scrollTo({top:0,behavior:"smooth"});
  };
  const jumpTo = (s) => {
    if(unlocked.includes(s)){
      setStep(s);
      synth.playRipple();
      window.scrollTo({top:0,behavior:"smooth"});
    }
  };
  const toggleMute = () => {
    const nm = !muted;
    setMuted(nm);
    synth.setMute(nm);
    if(!nm) synth.playNote(6);
  };

  const progressSteps = ["terrarium","constellation","orbs","beach","cake","scroll"];

  return (
    <div style={{minHeight:"100vh",width:"100%",fontFamily:"'Inter',sans-serif",background:"#080518",color:"#fff",overflowX:"hidden"}}>
      <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;1,300;1,400;1,500&family=Outfit:wght@300;400;500;600;700&family=Inter:wght@300;400;500&display=swap" rel="stylesheet"/>

      {/* Header nav — hidden on entry and closure */}
      {step!=="entry" && step!=="closure" && (
        <header style={{position:"fixed",top:0,left:0,right:0,zIndex:100,display:"flex",alignItems:"center",justifyContent:"space-between",padding:"12px 20px",background:"rgba(8,5,24,0.9)",backdropFilter:"blur(22px)",borderBottom:"1px solid rgba(255,255,255,0.05)"}}>
          <div style={{display:"flex",alignItems:"center",gap:8}}>
            <span style={{fontSize:14,color:"rgba(200,160,255,0.8)",animation:"pulse-spin-app 3s ease-in-out infinite"}}>✦</span>
            <span style={{fontFamily:"'Outfit',sans-serif",fontSize:11,letterSpacing:"0.2em",textTransform:"uppercase",color:"rgba(200,160,255,0.82)",fontWeight:600}}>Alishba Nadeem</span>
          </div>
          <div style={{display:"flex",gap:8,alignItems:"center"}}>
            {progressSteps.map(s=>{
              const isActive=step===s, isUnlocked=unlocked.includes(s);
              return (
                <div key={s} onClick={()=>jumpTo(s)}
                  style={{width:8,height:8,borderRadius:"50%",background:isActive?"rgba(200,150,255,1)":isUnlocked?"rgba(200,150,255,0.45)":"rgba(255,255,255,0.1)",boxShadow:isActive?"0 0 12px rgba(200,150,255,0.85)":"none",cursor:isUnlocked?"pointer":"default",transition:"all 0.3s"}}
                />
              );
            })}
            <button onClick={toggleMute}
              style={{marginLeft:8,width:32,height:32,borderRadius:"50%",background:"rgba(255,255,255,0.06)",border:"1px solid rgba(255,255,255,0.12)",color:"rgba(200,160,255,0.8)",cursor:"pointer",fontSize:14,display:"flex",alignItems:"center",justifyContent:"center",transition:"all 0.3s"}}>
              {muted?"🔇":"🔊"}
            </button>
          </div>
        </header>
      )}

      {/* Steps */}
      {step==="entry"       && <StepEntry      onEnter={()=>next("terrarium")} />}
      {step==="terrarium"   && <StepZenGarden  onComplete={()=>next("constellation")} />}
      {step==="constellation"&&<StepConstellation onComplete={()=>next("orbs")} />}
      {step==="orbs"        && <StepMemoryOrbs onComplete={()=>next("beach")} />}
      {step==="beach"       && <StepBeachGift  onComplete={()=>next("cake")} />}
      {step==="cake"        && <StepCake       onComplete={()=>next("scroll")} />}
      {step==="scroll"      && <StepScroll     onComplete={()=>next("closure")} />}
      {step==="closure"     && <StepClosure    onRestart={()=>{setStep("entry");setUnlocked(["entry"]);}} />}

      <style>{`
        *{box-sizing:border-box;}
        @keyframes pulse-spin-app{0%,100%{transform:scale(1) rotate(0deg)}50%{transform:scale(1.2) rotate(180deg)}}
      `}</style>
    </div>
  );
}