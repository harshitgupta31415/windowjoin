// A closed 3D braid made of machined fins. Positions and normals share
// a moving orthonormal frame along the trefoil, including the bevels.
const canvas = document.querySelector("#sculpture")
const gl = canvas.getContext("webgl2", {alpha:true, antialias:true})
if (gl) init(gl)
else canvas.classList.add("fallback")

function init(gl) {
  const vertex = `#version 300 es
  layout(location=0) in vec3 pos;
  layout(location=1) in vec3 normal;
  layout(location=2) in float index;
  uniform vec3 angle;
  uniform float aspect;
  out vec3 N;
  out vec3 P;
  out float row;
  mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
  vec3 rotate(vec3 v){
    v.yz = turn(angle.x)*v.yz;
    v.xz = turn(angle.y)*v.xz;
    v.xy = turn(angle.z)*v.xy;
    return v;
  }
  void main(){
    N=rotate(normal);
    P=rotate(pos);
    row=index;
    float d=8.4-P.z;
    gl_Position=vec4(P.x*2.08/max(1.,aspect), P.y*2.08*min(1.,aspect), d-2., d);
  }`
  const fragment = `#version 300 es
  precision highp float;
  in vec3 N;
  in vec3 P;
  in float row;
  uniform float time;
  out vec4 color;
  float sat(float x){return clamp(x,0.,1.);}
  void main(){
    vec3 n=normalize(N), eye=normalize(vec3(0.,0.,8.4)-P);
    vec3 r=reflect(-eye,n);
    float edge=pow(1.-abs(dot(n,eye)),2.);
    float shade=sat(dot(n,normalize(vec3(-.4,.86,.6))));
    float band=exp(-abs(r.y-.54)*9.)+.6*exp(-abs(r.x+.76)*16.);
    float hot=pow(sat(dot(r,normalize(vec3(.32,.8,.6)))),14.);
    float flash=pow(.5+.5*cos(6.283*row-time*.98),42.);
    vec3 red=vec3(.19,.002,.012)+vec3(.78,.022,.028)*shade;
    red+=vec3(.76,.036,.04)*(edge+.36*flash);
    red+=vec3(1.,.23,.21)*band+vec3(.86,.68,.64)*hot;
    red*=.51+.49*smoothstep(-1.9,1.2,P.z);
    color=vec4(red,1.);
  }`
  const program = gl.createProgram()
  for (const [kind, src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const shader = gl.createShader(kind)
    gl.shaderSource(shader,src)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program,shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const tau = Math.PI*2, sin=Math.sin, cos=Math.cos
  const center = t => [(2+.72*cos(3*t))*cos(2*t), (2+.72*cos(3*t))*sin(2*t), 1.06*sin(3*t)]
  const mix = (a,b,f=1,g=1) => a.map((x,i)=>x*f+b[i]*g)
  const unit = v => v.map(x=>x/Math.hypot(...v))
  const cross = ([a,b,c],[x,y,z]) => [b*z-c*y,c*x-a*z,a*y-b*x]
  const vertices=[], indices=[], fins=172, sides=48
  for (let i=0;i<fins;i++) {
    const t=i*tau/fins, p=center(t)
    const tangent = unit(mix(center(t+.001),center(t-.001),1,-1))
    const u=unit(cross(tangent,[0,0,1])), v=cross(tangent,u)
    const base=vertices.length/7
    const profile=[[.28,-.039,-1,0],[.645,-.039,-1,0],[.683,-.02,-.56,.76],
                   [.683,.02,.56,.76],[.645,.039,1,0],[.28,.039,1,0],[.28,-.039,0,-1]]
    for (let j=0;j<profile.length;j++) {
      const [rad, offset, axial, lateral]=profile[j]
      for (let k=0;k<sides;k++) {
        const a=tau*k/sides, r=mix(u,v,cos(a),sin(a))
        const point=mix(p,mix(tangent,r,offset,rad))
        vertices.push(...point,...mix(tangent,r,axial,lateral),i/fins)
        if (j) {
          const m=base+(j-1)*sides, x=m+k,y=m+(k+1)%sides
          indices.push(x,y,x+sides,y,y+sides,x+sides)
        }
      }
    }
  }
  function buffer(target, data) {
    gl.bindBuffer(target, gl.createBuffer())
    gl.bufferData(target, data, gl.STATIC_DRAW)
  }
  buffer(gl.ARRAY_BUFFER, new Float32Array(vertices))
  buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices))
  for(let i=0;i<3;i++) {
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i,i===2?1:3,gl.FLOAT,false,28,12*i)
  }
  gl.enable(gl.DEPTH_TEST)
  const uniform = name => gl.getUniformLocation(program,name)
  const angle=uniform("angle"), aspect=uniform("aspect"), phase=uniform("time")
  const motion = matchMedia("(prefers-reduced-motion: reduce)")
  let playing=!motion.matches, visible=true, t=0, last=0, x=0, y=0, dx=0, dy=0, frame
  function draw(now) {
    frame=0
    if (!visible) return
    if (playing) t+=Math.min(.04,(now-last)*.001)
    last=now
    x+=(dx-x)*.055
    y+=(dy-y)*.055
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.uniform3f(angle,-.26+sin(t*.27)*.29+y,.21+.38*sin(t*.32)+x,.55+t*.095)
    gl.uniform1f(phase,t)
    gl.uniform1f(aspect,canvas.width/canvas.height)
    gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0)
    if(playing) schedule()
  }
  function schedule(){if(!frame) frame=requestAnimationFrame(draw)}
  new ResizeObserver(()=>{
    const ratio=Math.min(1.65,devicePixelRatio)
    canvas.width=Math.round(canvas.clientWidth*ratio)
    canvas.height=Math.round(canvas.clientHeight*ratio)
    gl.viewport(0,0,canvas.width,canvas.height)
    schedule()
  }).observe(canvas)
  new IntersectionObserver(([e])=>{visible=e.isIntersecting; schedule()}).observe(canvas)
  canvas.onpointermove = e => {dx=(e.offsetX/canvas.clientWidth-.5)*.9;dy=(e.offsetY/canvas.clientHeight-.5)*.7}
  canvas.onpointerleave = () => {dx=dy=0}
  const toggle=document.querySelector("#motion")
  toggle.hidden=false
  function update(value){
    playing=value
    toggle.textContent=playing?"Ⅱ  Pause motion":"▶  Play motion"
    schedule()
  }
  toggle.onclick=()=>update(!playing)
  motion.onchange=()=>update(!motion.matches)
  update(playing)
}
