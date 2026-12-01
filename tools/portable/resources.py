"""Build the small binary resource table and manifest used by the SDK-less build."""
import struct
import xml.etree.ElementTree as ET
from pathlib import Path

def H(*v): return struct.pack("<"+"H"*len(v),*v)
def I(*v): return struct.pack("<"+"I"*len(v),*v)
def chunk(t,h,data=b''):
    return H(t,8+len(h))+I(8+len(h)+len(data))+h+data

def pool(strings):
    offsets=[]; data=bytearray()
    def length(n): return bytes([n]) if n<128 else bytes([0x80|(n>>8),n&255])
    for s in strings:
        offsets.append(len(data));b=s.encode()
        data.extend(length(len(s.encode('utf-16-le'))//2)+length(len(b))+b+b'\0')
    data.extend(b'\0'*(-len(data)%4))
    return chunk(1,I(len(strings),0,0x100,28+4*len(strings),0),I(*offsets)+data)

NO=0xffffffff
ATTR={'theme':0x01010000,'label':0x01010001,'icon':0x01010002,'name':0x01010003,
      'exported':0x01010010,'configChanges':0x0101001f,'minSdkVersion':0x0101020c,
      'versionCode':0x0101021b,'versionName':0x0101021c,'targetSdkVersion':0x01010270,
      'allowBackup':0x01010280,'usesCleartextTraffic':0x010104ec}
NS="http://schemas.android.com/apk/res/android"
PACKAGE='kr.studynote.hansik'
ICON=0x7f010000
def manifest(project):
    root=ET.parse(project/'app/src/main/AndroidManifest.xml').getroot()
    root.attrib.update({'package':PACKAGE,'{'+NS+'}versionCode':'3','{'+NS+'}versionName':'1.2.0'})
    root.insert(0,ET.Element('uses-sdk',{'{'+NS+'}minSdkVersion':'26','{'+NS+'}targetSdkVersion':'34'}))
    strings=sorted(ATTR,key=ATTR.get)
    for s in ['android',NS]+[s for el in root.iter() for s in [el.tag,*el.attrib.values(),*(k.split('}')[-1] for k in el.attrib)]]:
        if s not in strings:strings.append(s)
    ix=strings.index
    inner=bytearray(pool(strings)+chunk(0x180,b'',I(*(ATTR[n] for n in sorted(ATTR,key=ATTR.get)))))
    def node(kind,body):return chunk(kind,I(1,NO),body)
    inner.extend(node(0x100,I(ix('android'),ix(NS))))
    def visit(el):
        attrs=[]
        for raw,val in el.attrib.items():
            name=raw.split('}')[-1]; ns=ix(NS) if raw.startswith('{') else NO
            if name in ('minSdkVersion','targetSdkVersion','versionCode'):kind,num=0x10,int(val)
            elif name in ('allowBackup','exported','usesCleartextTraffic'):kind,num=0x12,NO if val=='true' else 0
            elif name in ('icon','theme'):kind,num=1,(ICON if name=='icon' else 0x01030241)
            elif name=='configChanges':kind,num=0x11,0x04a0
            else:kind,num=3,ix(val)
            data=I(ns,ix(name),ix(val) if kind==3 else NO)+struct.pack('<HBBI',8,0,kind,num)
            attrs.append((ATTR.get(name,0),data))
        inner.extend(node(0x102,I(NO,ix(el.tag))+H(20,20,len(attrs),0,0,0)+b''.join(x[1] for x in sorted(attrs))))
        for child in el:visit(child)
        inner.extend(node(0x103,I(NO,ix(el.tag))))
    visit(root);inner.extend(node(0x101,I(ix('android'),ix(NS))))
    return chunk(3,b'',bytes(inner))

def resources():
    file_pool=pool(['res/drawable-nodpi/launcher.png'])
    types=pool(['drawable']);keys=pool(['launcher'])
    spec=chunk(0x202,struct.pack('<BBHI',1,0,0,1),I(0))
    # ResTable_config density 0xffff is nodpi at byte offset 14.
    config=bytearray(I(64)+bytes(60));struct.pack_into('<H',config,14,0xffff)
    h=struct.pack('<BBHII',1,0,0,1,8+12+len(config)+4)+config
    entry=H(8,0)+I(0)+struct.pack('<HBBI',8,0,3,0)
    typ=chunk(0x201,h,I(0)+entry)
    package_header=I(0x7f)+PACKAGE.encode('utf-16le').ljust(256,b'\0')+I(288,1,288+len(types),1,0)
    package=chunk(0x200,package_header,types+keys+spec+typ)
    return chunk(2,I(1),file_pool+package)
