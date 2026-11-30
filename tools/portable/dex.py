"""Small DEX 035 writer for the two Android adapter classes used by this project.
The regular Android Studio build compiles the corresponding Java with D8.
"""
import hashlib
import struct
import zlib
from dataclasses import dataclass

def u32(n): return struct.pack("<I", n)
def u16(n): return struct.pack("<H", n)
def uleb(n):
    out = bytearray()
    while n >= 128:
        out.append((n & 127) | 128)
        n >>= 7
    out.append(n)
    return bytes(out)

@dataclass
class MethodBody:
    key: tuple
    flags: int
    registers: int
    lines: list
    catches: tuple = ()

class Dex:
    def __init__(self):
        self.classes = {}
        self.fields = set()
        self.methods = set()
        self.strings = set()
        self.types = set()
        self.bodies = {}

    def add_class(self, name, parent):
        self.classes[name] = parent
        self.types.update((name, parent))

    def method(self, owner, name, result, *args):
        key = (owner, name, (result, tuple(args)))
        self.methods.add(key)
        self.types.update((owner, result, *args))
        self.strings.add(name)
        return key

    def field(self, owner, name, typ):
        key = owner, name, typ
        self.fields.add(key)
        self.types.update((owner, typ))
        self.strings.add(name)
        return key

    def body(self, key, flags, registers, lines, catches=()):
        self.bodies[key] = MethodBody(key, flags, registers, lines, catches)
        for line in lines:
            if line[0] in ('new','cast','array'): self.types.add(line[-1])
            if line[0] == 'string': self.strings.add(line[-1])
        for _, _, typ, _ in catches: self.types.add(typ)

    def encode(self, b):
        pos, addresses, output = 0, {}, []
        widths = {'label':0, 'call':3, 'const':3, 'short':2, 'new':2, 'cast':2,
                  'array':2,'string':2,'get':2,'put':2,'ifeq0':2,'ifne0':2,'ifne':2,'go':2}
        for line in b.lines:
            if line[0]=='label': addresses[line[1]]=pos
            pos += widths.get(line[0],1)
        outs=0
        for op,*args in b.lines:
            pc=len(output)
            if op=='label': continue
            if op=='call':
                kind, method, regs=args
                regs=list(regs); outs=max(outs,len(regs))
                opcode={'virtual':0x6e,'super':0x6f,'direct':0x70,'static':0x71,'interface':0x72}[kind]
                r=regs+[0]*(5-len(regs))
                output.extend([opcode | len(regs)<<12 | r[4]<<8, self.mi[method], sum(r[i]<<(4*i) for i in range(4))])
            elif op in ('new','cast','string'):
                reg,ref=args
                idx=self.si[ref] if op=='string' else self.ti[ref]
                output.extend([{'new':0x22,'cast':0x1f,'string':0x1a}[op] | reg<<8,idx])
            elif op in ('get','put','array'):
                reg,src,ref=args
                index = self.ti[ref] if op=='array' else self.fi[ref]
                output.extend([{'get':0x54,'put':0x5b,'array':0x23}[op] | reg<<8 | src<<12,index])
            elif op=='const':
                reg,n=args
                output.extend([0x14|reg<<8,n&65535,(n>>16)&65535])
            elif op=='short':
                reg,n=args; output.extend([0x13|reg<<8,n&65535])
            elif op=='lit':
                reg,n=args; assert -8<=n<=7
                output.append(0x12|reg<<8|(n&15)<<12)
            elif op in ('ifeq0','ifne0','go','ifne'):
                dest=args[-1]; offset=addresses[dest]-pc
                assert -32768<=offset<=32767 and offset!=0
                regs=sum(v<<(8+4*i) for i,v in enumerate(args[:-1]))
                output.extend([{'ifeq0':0x38,'ifne0':0x39,'go':0x29,'ifne':0x33}[op]|regs,offset&65535])
            else:
                code={'result':0x0a,'object':0x0c,'except':0x0d,'returnv':0x0e,'return':0x0f,'returno':0x11}[op]
                output.append(code | ((args[0] if args else 0)<<8))
        nargs=len(b.key[2][1])+(0 if b.flags&8 else 1)
        item=bytearray(struct.pack('<HHHHII',b.registers,nargs,outs,len(b.catches),0,len(output)))
        item.extend(struct.pack('<'+'H'*len(output), *output))
        if b.catches:
            if len(output)%2: item.extend(b'\0\0')
            handlers=bytearray(uleb(len(b.catches)))
            for start,end,typ,target in b.catches:
                item.extend(struct.pack('<IHH',addresses[start],addresses[end]-addresses[start],len(handlers)))
                handlers.extend(b'\x01'+uleb(self.ti[typ])+uleb(addresses[target]))
            item.extend(handlers)
        return item

    def build(self):
        def shorty(proto):
            return ''.join(t[0] if t[0] not in '[L' else 'L' for t in (proto[0],*proto[1]))
        protos={x[2] for x in self.methods}
        self.strings.update(self.types)
        self.strings.update(shorty(p) for p in protos)
        strings=sorted(self.strings,key=lambda x:x.encode('utf-16be'))
        self.si={s:i for i,s in enumerate(strings)}
        types=sorted(self.types,key=self.si.get); self.ti={s:i for i,s in enumerate(types)}
        protos=sorted(protos,key=lambda p:(self.ti[p[0]],tuple(self.ti[t] for t in p[1])))
        pi={p:i for i,p in enumerate(protos)}
        fields=sorted(self.fields,key=lambda f:(self.ti[f[0]],self.si[f[1]],self.ti[f[2]]))
        self.fi={f:i for i,f in enumerate(fields)}
        methods=sorted(self.methods,key=lambda m:(self.ti[m[0]],self.si[m[1]],pi[m[2]]))
        self.mi={m:i for i,m in enumerate(methods)}
        classes=sorted(self.classes,key=self.ti.get)
        counts=[len(x) for x in (strings,types,protos,fields,methods,classes)]
        head=112; offsets=[]
        for count,width in zip(counts,(4,4,12,8,8,32)):
            offsets.append(head if count else 0);head+=count*width
        data=bytearray()
        def cursor(): return head+len(data)
        def align(): data.extend(b'\0'*(-cursor()%4))
        sections=[(0,1,0)]+[(i+1,count,off) for i,(count,off) in enumerate(zip(counts,offsets)) if count]
        string_offsets=[]
        sections.append((0x2002,len(strings),cursor()))
        for s in strings:
            assert s.isascii() and '\0' not in s
            string_offsets.append(cursor());data.extend(uleb(len(s))+s.encode()+b'\0')
        lists={}; param_lists=sorted({p[1] for p in protos if p[1]})
        align()
        if param_lists: sections.append((0x1001,len(param_lists),cursor()))
        for args in param_lists:
            align(); lists[args]=cursor()
            data.extend(u32(len(args))+b''.join(u16(self.ti[t]) for t in args))
        align();code_offsets={}
        sections.append((0x2001,len(self.bodies),cursor()))
        for method in sorted(self.bodies,key=self.mi.get):
            align();code_offsets[method]=cursor();data.extend(self.encode(self.bodies[method]))
        class_data={}
        sections.append((0x2000,len(classes),cursor()))
        for cls in classes:
            class_data[cls]=cursor()
            owned=[f for f in fields if f[0]==cls]
            bodies=[self.bodies[m] for m in methods if m in self.bodies and m[0]==cls]
            direct=[b for b in bodies if b.flags & (8|2|0x10000)]
            virtual=[b for b in bodies if b not in direct]
            data.extend(uleb(0)+uleb(len(owned))+uleb(len(direct))+uleb(len(virtual)))
            prev=0
            for f in owned:
                n=self.fi[f]; data.extend(uleb(n-prev)+uleb(2));prev=n
            for group in (direct,virtual):
                prev=0
                for b in group:
                    n=self.mi[b.key];data.extend(uleb(n-prev)+uleb(b.flags)+uleb(code_offsets[b.key]));prev=n
        align(); mapoff=cursor(); sections.append((0x1000,1,mapoff))
        data.extend(u32(len(sections)))
        for typ,n,off in sorted(sections,key=lambda item:item[2]):
            data.extend(struct.pack('<HHII',typ,0,n,off))
        ids=bytearray()
        ids.extend(b''.join(map(u32,string_offsets)))
        ids.extend(b''.join(u32(self.si[t]) for t in types))
        for ret,args in protos: ids.extend(struct.pack('<III',self.si[shorty((ret,args))],self.ti[ret],lists.get(args,0)))
        for c,n,t in fields: ids.extend(struct.pack('<HHI',self.ti[c],self.ti[t],self.si[n]))
        for c,n,p in methods: ids.extend(struct.pack('<HHI',self.ti[c],pi[p],self.si[n]))
        for c in classes: ids.extend(struct.pack('<8I',self.ti[c],0x11,self.ti[self.classes[c]],0,0xffffffff,0,class_data[c],0))
        assert len(ids)==head-112
        header=bytearray(b'dex\n035\0'+bytes(24))
        header.extend(struct.pack('<6I',head+len(data),112,0x12345678,0,0,mapoff))
        for n,o in zip(counts,offsets): header.extend(struct.pack('<II',n,o))
        header.extend(struct.pack('<II',len(data),head))
        dex=header+ids+data
        dex[12:32]=hashlib.sha1(dex[32:]).digest()
        dex[8:12]=u32(zlib.adler32(dex[12:])&0xffffffff)
        return bytes(dex)
