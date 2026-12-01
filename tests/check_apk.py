"""Independently read and verify the two-class application package. Requires cryptography."""
import hashlib
import struct
import sys
import zipfile
import zlib
from pathlib import Path
from cryptography import x509
from cryptography.hazmat.primitives import hashes,serialization
from cryptography.hazmat.primitives.asymmetric import padding

def number(buf,pos,size=4):return int.from_bytes(buf[pos:pos+size],"little")
def packs(buf):
    p=0
    while p<len(buf):
        assert p+4<=len(buf)
        end=p+4+number(buf,p);assert end<=len(buf)
        yield buf[p+4:end];p=end
def one(buf):
    values=list(packs(buf));assert len(values)==1;return values[0]
def verify(path):
    b=path.read_bytes()
    e=b.rindex(b'PK\x05\x06');cd=number(b,e+16)
    assert b[cd-16:cd]==b'APK Sig Block 42'
    size=number(b,cd-24,8);start=cd-size-8;assert number(b,start,8)==size
    p=start+8
    while p<cd-24:
        n=number(b,p,8);key=number(b,p+8)
        if key==0x7109871a:value=b[p+12:p+8+n]
        p+=8+n
    assert p==cd-24
    signer=one(one(value))
    signed,sigs,spki=list(packs(signer))
    digests,certificates,extensions=list(packs(signed))
    sig=one(sigs);dg=one(digests);assert number(sig,0)==number(dg,0)==0x103
    cert=x509.load_der_x509_certificate(one(certificates));pub=cert.public_key()
    assert pub.public_bytes(serialization.Encoding.DER,serialization.PublicFormat.SubjectPublicKeyInfo)==spki
    pub.verify(one(sig[4:]),signed,padding.PKCS1v15(),hashes.SHA256())
    end=bytearray(b[e:]);struct.pack_into('<I',end,16,start)
    H=lambda s:hashlib.sha256(s).digest()
    hh=[]
    for segment in (b[:start],b[cd:e],bytes(end)):
        for i in range(0,len(segment),1024*1024):
            piece=segment[i:i+1024*1024]
            hh.append(H(b'\xa5'+struct.pack('<I',len(piece))+piece))
    assert H(b'\x5a'+struct.pack('<I',len(hh))+b''.join(hh))==one(dg[4:])
    with zipfile.ZipFile(path) as z:
        assert len(z.namelist())==len(set(z.namelist())) and z.testzip() is None
        names=z.namelist();assert 'classes.dex' in names and 'assets/index.html' in names
        info=z.getinfo('resources.arsc');off=info.header_offset+30+len(info.filename)+len(info.extra)
        assert info.compress_type==0 and off%4==0
        dex=z.read('classes.dex')
        assert dex[:8]==b'dex\n035\0' and hashlib.sha1(dex[32:]).digest()==dex[12:32]
        assert zlib.adler32(dex[12:])==number(dex,8) and number(dex,32)==len(dex)
        raw=z.read('AndroidManifest.xml');assert number(raw,0,2)==3
        # Decode Android's UTF-8 string pool and typed XML attributes.
        p=8;elems={};strings=[]
        while p<len(raw):
            typ=number(raw,p,2);length=number(raw,p+4);assert length>=8
            if typ==1:
                count=number(raw,p+8);base=p+number(raw,p+20)
                for i in range(count):
                    k=base+number(raw,p+28+i*4)
                    for _ in range(2):k+=2 if raw[k]&128 else 1
                    strings.append(raw[k:raw.index(0,k)].decode('utf-8'))
            if typ==0x102:
                tag=strings[number(raw,p+20)];attrs={}
                q=p+16+number(raw,p+24,2)
                for i in range(number(raw,p+28,2)):
                    k=q+i*20;n=strings[number(raw,k+4)];kind=raw[k+15];v=number(raw,k+16)
                    attrs[n]=strings[v] if kind==3 else v
                elems.setdefault(tag,[]).append(attrs)
            p+=length
        assert elems['manifest'][0]['package']=='kr.studynote.hansik'
        assert elems['manifest'][0]['versionCode']==3 and elems['manifest'][0]['versionName']=='1.2.0'
        assert elems['application'][0]['label']=='한식조리기능사 완전정복'
        assert elems['uses-sdk'][0]=={'minSdkVersion':26,'targetSdkVersion':34}
        assert elems['activity'][0]['exported'] and elems['activity'][0]['name']=='.MainActivity'
        assert elems['action'][0]['name']=='android.intent.action.MAIN' and elems['category'][0]['name']=='android.intent.category.LAUNCHER'
        assert [q['name'] for q in elems['uses-permission']]==['android.permission.INTERNET']
    print('PASS v2 RSA + all content digests, aligned resources, DEX checksums, launcher, permission & min/target SDK.')
    print('APK SHA-256',hashlib.sha256(b).hexdigest())
    print('Certificate SHA-256',cert.fingerprint(hashes.SHA256()).hex())
if __name__=='__main__':verify(Path(sys.argv[1]))
