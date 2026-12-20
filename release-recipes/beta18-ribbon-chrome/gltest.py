import ctypes as C, os, re, pathlib, math
from PIL import Image
os.environ['EGL_PLATFORM']='surfaceless';os.environ['LIBGL_ALWAYS_SOFTWARE']='1'
E=C.CDLL('libEGL.so.1');G=C.CDLL('libGLESv2.so.2');I=C.c_int;U=C.c_uint;P=C.c_void_p;F=C.c_float;S=C.c_char_p
def fn(lib,n,r,*a):
 f=getattr(lib,n);f.restype=r;f.argtypes=a;return f
def e(n,r,*a):return fn(E,n,r,*a)
def g(n,r,*a):return fn(G,'gl'+n,r,*a)
d=e('eglGetDisplay',P,P)(None);a,b=I(),I()
assert e('eglInitialize',U,P,P,P)(d,C.byref(a),C.byref(b)), 'EGL init failed'
assert e('eglBindAPI',U,U)(0x30A0)
cfg=P();count=I();attrs=(I*13)(0x3033,1,0x3040,0x40,0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3038)
assert e('eglChooseConfig',U,P,P,P,I,P)(d,attrs,C.byref(cfg),1,C.byref(count)) and count.value
W,H=480,300
surf=e('eglCreatePbufferSurface',P,P,P,P)(d,cfg,(I*5)(0x3057,W,0x3056,H,0x3038));ctx=e('eglCreateContext',P,P,P,P,P)(d,cfg,None,(I*3)(0x3098,3,0x3038))
assert surf and ctx and e('eglMakeCurrent',U,P,P,P,P)(d,surf,surf,ctx)
print(g('GetString',S,U)(0x1F02),g('GetString',S,U)(0x1F01),flush=True)
src=pathlib.Path(__file__).with_name('ribbon.js').read_text()
def shader(kind,text):
 sh=g('CreateShader',U,U)(kind);s=S(text.encode());g('ShaderSource',None,U,I,P,P)(sh,1,C.byref(s),None);g('CompileShader',None,U)(sh)
 ok=I();g('GetShaderiv',None,U,U,P)(sh,0x8B81,C.byref(ok))
 if not ok.value:
  buf=C.create_string_buffer(4096);g('GetShaderInfoLog',None,U,I,P,P)(sh,4096,None,buf);raise RuntimeError(buf.value)
 return sh
p=g('CreateProgram',U)()
for k,n in [(0x8B31,'vertex'),(0x8B30,'fragment')]:g('AttachShader',None,U,U)(p,shader(k,re.search(r'const '+n+r'=`(.*?)`;',src,re.S).group(1)))
g('LinkProgram',None,U)(p);ok=I();g('GetProgramiv',None,U,U,P)(p,0x8B82,C.byref(ok));assert ok.value
rows,cols=180,32
uv=[v for i in range(rows+1) for j in range(cols+1) for v in (i/rows,j/cols)]
indices=[]
for i in range(rows):
 for j in range(cols):
  a=i*(cols+1)+j;b=a+cols+1;indices.extend((a,b,a+1,a+1,b,b+1))
va=U();g('GenVertexArrays',None,I,P)(1,C.byref(va));g('BindVertexArray',None,U)(va)
buf=(U*2)();g('GenBuffers',None,I,P)(2,buf);verts=(F*len(uv))(*uv);idx=(C.c_ushort*len(indices))(*indices)
g('BindBuffer',None,U,U)(0x8892,buf[0]);g('BufferData',None,U,C.c_ssize_t,P,U)(0x8892,C.sizeof(verts),verts,0x88E4)
loc=g('GetAttribLocation',I,U,S)(p,b'aUV');g('EnableVertexAttribArray',None,U)(loc);g('VertexAttribPointer',None,U,I,U,C.c_ubyte,I,P)(loc,2,0x1406,0,0,None)
g('BindBuffer',None,U,U)(0x8893,buf[1]);g('BufferData',None,U,C.c_ssize_t,P,U)(0x8893,C.sizeof(idx),idx,0x88E4)
g('Enable',None,U)(0x0B71);g('ClearColor',None,F,F,F,F)(0,0,0,1);g('Viewport',None,I,I,I,I)(0,0,W,H);g('UseProgram',None,U)(p)
u=lambda name:g('GetUniformLocation',I,U,S)(p,name.encode())
g('Uniform2f',None,I,F,F)(u('uAspect'),W/H,1)
g('Uniform4f',None,I,F,F,F,F)(u('uMotion'),.43,.36,.4,.23)
g('Uniform1f',None,I,F)(u('uGate'),1)
def color(s):return tuple(int(s[i:i+2],16)/255 for i in (1,3,5))
palettes=[('#2348ed','#38eac6','#b58cff'),('#9b153f','#ff651f','#ffe8a0'),('#5834aa','#799bff','#e7f8ff'),('#00524e','#00ff8f','#cfffe6'),('#4d2a09','#ffa81d','#fff6cb'),('#0d304e','#25b8ff','#daf8ff'),('#450d37','#ff2fbf','#ffdbfb'),('#2c383d','#cae7eb','#ffffff')]
out=Image.new('RGB',(W*2,H*4))
def draw(phase,palette,gate=1):
 g('Uniform1f',None,I,F)(u('uGate'),gate)
 g('Uniform3f',None,I,F,F,F)(u('uPhase'),*phase)
 for name,c in zip(('uBase','uMid','uTip'),palette):g('Uniform3f',None,I,F,F,F)(u(name),*color(c))
 g('Clear',None,U)(0x4000|0x0100)
 if gate:g('DrawElements',None,U,I,U,P)(4,len(indices),0x1403,None)
 g('Finish',None)();assert g('GetError',U)()==0
 image=(C.c_ubyte*(W*H*4))();g('ReadPixels',None,I,I,I,I,U,U,P)(0,0,W,H,0x1908,0x1401,image)
 return Image.frombytes('RGBA',(W,H),bytes(image)).transpose(Image.Transpose.FLIP_TOP_BOTTOM).convert('RGB')
for i,palette in enumerate(palettes):
 im=draw((1.4,2.1,2.67),palette)
 pix=list(im.getdata());lit=sum(max(c)>70 for c in pix);white=sum(min(c)>170 for c in pix);black=sum(max(c)==0 for c in pix)
 print(i,lit,white,black,flush=True);assert lit>2000 and white>100 and black>15000
 out.paste(im,((i%2)*W,(i//2)*H))
out.save(pathlib.Path(__file__).with_name('preview.png'))
assert draw((1.4,2.1,2.67),palettes[0]).tobytes()!=draw((1.8,2.5,2.9),palettes[0]).tobytes()
assert not any(draw((1.4,2.1,2.67),palettes[0],0).tobytes())
print('PASS: GLES3 compiled and linked actual mesh shaders, eight illuminated palettes, black background, moving geometry, silent clear.')
