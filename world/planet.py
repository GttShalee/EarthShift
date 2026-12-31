"""Procedural planet texture. Run from project root; only requires numpy."""
import base64
import zlib
import struct
import numpy as np

rng = np.random.default_rng(127)
h, w = 1024, 2048
lat, lon = np.mgrid[90:-90:1024j, -180:180:2048j].astype('f')
u, v = np.radians(lon), np.radians(lat)
x, y, z = np.sin(u)*np.cos(v), np.sin(v), np.cos(u)*np.cos(v)
field = rng.normal(size=128**3).astype('f')


def noise(scale, offset=0):
    a, b, c = [(axis*scale+offset+900).astype('f') for axis in (x, y, z)]
    i, j, k = [s.astype('i') for s in (a,b,c)]
    t, r, s = [e*e*(3-2*e) for e in (a-i,b-j,c-k)]
    idx = (i*128+j)*128+k

    def plane(n):
        def blend(m):
            return field[m%field.size]*(1-s)+field[(m+1)%field.size]*s
        return blend(n)*(1-r)+blend(n+128)*r
    return plane(idx)*(1-t)+plane(idx+16384)*t


def fbm(f, n, fall=.56):
    return sum(fall**i * noise(f*2**i, 7*i) for i in range(n))


def png(path, array):
    def num(n):
        return struct.pack('>I', n)
    def chunk(tag, data):
        return num(len(data))+tag+data+num(zlib.crc32(tag+data))
    payload=b''.join(b'\0'+line.tobytes() for line in array.clip(0,255).astype('uint8'))
    with open(path,'wb') as out:
        out.write(b'const textureURL="data:image/png;base64,')
        out.write(base64.b64encode(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',num(w)+num(h)+bytes([8,2,0,0,0]))+
                  chunk(b'IDAT',zlib.compress(payload))+chunk(b'IEND',b''))+b'"')


def mix(a,b,t):
    return a+(np.array(b)-a)*np.clip(t,0,1)[...,None]


def generate():
    # Elliptical continental shelves, warped by fractal relief.
    land = np.full_like(x,-10)
    for cx,cy,dx,dy in [(-40,43,34,21),(-27,23,18,25),(-9,15,15,13),
                           (-19,-14,19,23),(-32,-35,10,22),(28,40,36,17),
                           (42,18,25,27),(23,7,15,13),(44,-26,19,16),
                           (6,-43,11,9),(-104,25,23,38),(-112,-19,18,17),
                           (139,18,40,34),(165,-21,21,26),(100,-39,25,10)]:
        land=np.maximum(land,1-np.hypot(((lon-cx+180)%360-180)/dx,(lat-cy)/dy))
    mountains=fbm(12,7,.6)
    elev=land+.31*fbm(6,8,.65)+.1*mountains
    relief=abs(fbm(9,7,.54))
    ridge=np.exp(-relief*2.3)*np.clip(mountains+.5,0,1.6)
    altitude=ridge*.68+elev*.45
    shade=np.clip(1+np.gradient(altitude,axis=0)*2.4+np.gradient(altitude,axis=1)*1.75,.45,1.5)
    arid=np.exp(-((abs(lat)-26)/11)**2)+noise(5,4)*.45
    ground=mix(np.array([25,70,64]),[191,158,102],arid)
    ground=mix(ground,[118,115,94],altitude*.7)
    ground=mix(ground,[236,239,230],(altitude+abs(lat)/140-1.38)*4)
    ground*=shade[...,None]
    sea=mix(np.array([4,24,51]),[14,69,98],elev*.7+.93+.12*mountains)
    sea=mix(sea,[64,151,160],(elev+.105)*8)
    surface=mix(sea,ground,elev*120)
    surface=mix(surface,[212,230,238],(abs(lat)+3*mountains-68)/12)
    cloud=fbm(10,7,.62)
    cloud=np.clip((cloud-.6)*.47,0,.86)
    surface=mix(surface,[231,240,246],cloud)
    png('world/texture.js',surface)


if __name__ == '__main__':
    generate()
