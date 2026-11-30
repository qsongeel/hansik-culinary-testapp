"""Package the application and sign using APK Signature Schemes v1 and v2."""
import argparse
import base64
import hashlib
import io
import os
import struct
import zipfile
from datetime import datetime,timedelta,timezone
from pathlib import Path
from cryptography import x509
from cryptography.hazmat.primitives import hashes,serialization
from cryptography.hazmat.primitives.asymmetric import rsa,padding
from cryptography.hazmat.primitives.serialization import pkcs7
from cryptography.x509.oid import NameOID
from resources import manifest,resources
from shell import build

def p32(n): return struct.pack('<I',n)
def p64(n): return struct.pack('<Q',n)
def lp(b):return p32(len(b))+b
def sha(b):return hashlib.sha256(b).digest()
def b64(b):return base64.b64encode(sha(b))

def credentials(directory):
    directory.mkdir(mode=0o700,parents=True,exist_ok=True)
    priv,cert_path=directory/'signer.pem',directory/'signer.crt'
    if priv.exists() or cert_path.exists():
        return (serialization.load_pem_private_key(priv.read_bytes(),None),
                x509.load_pem_x509_certificate(cert_path.read_bytes()))
    key=rsa.generate_private_key(public_exponent=65537,key_size=3072)
    now=datetime.now(timezone.utc)
    name=x509.Name([x509.NameAttribute(NameOID.COMMON_NAME,'Hansik Note Personal Build')])
    cert=(x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(key.public_key())
          .serial_number(x509.random_serial_number()).not_valid_before(now-timedelta(days=2))
          .not_valid_after(now+timedelta(days=365*24)).sign(key,hashes.SHA256()))
    with priv.open('xb') as stream:
        os.fchmod(stream.fileno(),0o600)
        stream.write(key.private_bytes(serialization.Encoding.PEM,serialization.PrivateFormat.PKCS8,serialization.NoEncryption()))
    cert_path.write_bytes(cert.public_bytes(serialization.Encoding.PEM))
    return key,cert

def apk(project,key,cert):
    base=project/'app/src/main'
    files={'AndroidManifest.xml':manifest(project),'classes.dex':build(),'resources.arsc':resources(),
           'res/drawable-nodpi/launcher.png':(base/'res/drawable-nodpi/launcher.png').read_bytes()}
    files.update(('assets/'+p.name,p.read_bytes()) for p in sorted((base/'assets').iterdir()) if p.is_file())
    # Short fixed entry names keep every RFC 822 header line below the JAR limit.
    sections={}
    for name,data in files.items():
        sections[name]=b'Name: '+name.encode()+b'\r\nSHA-256-Digest: '+b64(data)+b'\r\n\r\n'
    mf=b'Manifest-Version: 1.0\r\nCreated-By: HansikNote\r\n\r\n'+b''.join(sections.values())
    sf=b'Signature-Version: 1.0\r\nX-Android-APK-Signed: 2\r\nSHA-256-Digest-Manifest: '+b64(mf)+b'\r\n\r\n'
    for name,section in sections.items():
        sf+=b'Name: '+name.encode()+b'\r\nSHA-256-Digest: '+b64(section)+b'\r\n\r\n'
    signature=(pkcs7.PKCS7SignatureBuilder().set_data(sf).add_signer(cert,key,hashes.SHA256())
               .sign(serialization.Encoding.DER,[pkcs7.PKCS7Options.DetachedSignature,pkcs7.PKCS7Options.Binary]))
    files={'META-INF/MANIFEST.MF':mf,'META-INF/NOTE.SF':sf,'META-INF/NOTE.RSA':signature,**files}
    out=io.BytesIO()
    with zipfile.ZipFile(out,'w') as archive:
        for name,data in files.items():
            info=zipfile.ZipInfo(name,(2026,1,1,0,0,0))
            info.compress_type=zipfile.ZIP_DEFLATED
            if name in ('resources.arsc','classes.dex') or name.endswith('.png'):
                info.compress_type=zipfile.ZIP_STORED
                extra=(-out.tell()-30-len(name))%4
                if extra:info.extra=struct.pack('<HH',0xcafe,extra)+bytes(extra)
            archive.writestr(info,data)
    raw=out.getvalue();eocd=raw.rindex(b'PK\x05\x06');central=struct.unpack_from('<I',raw,eocd+16)[0]
    segments=(raw[:central],raw[central:eocd],raw[eocd:])
    chunks=[part[i:i+1048576] for part in segments for i in range(0,len(part),1048576)]
    digest=sha(b'\x5a'+p32(len(chunks))+b''.join(sha(b'\xa5'+p32(len(c))+c) for c in chunks))
    algorithm=p32(0x0103)  # RSASSA-PKCS1-v1_5 with SHA-256
    der=cert.public_bytes(serialization.Encoding.DER)
    signed_data=lp(lp(algorithm+lp(digest)))+lp(lp(der))+lp(b'')
    sig=key.sign(signed_data,padding.PKCS1v15(),hashes.SHA256())
    pub=key.public_key().public_bytes(serialization.Encoding.DER,serialization.PublicFormat.SubjectPublicKeyInfo)
    signer=lp(signed_data)+lp(lp(algorithm+lp(sig)))+lp(pub)
    pair=p32(0x7109871a)+lp(lp(signer))
    size=8+len(pair)+24
    block=p64(size)+p64(len(pair))+pair+p64(size)+b'APK Sig Block 42'
    tail=bytearray(segments[2]);struct.pack_into('<I',tail,16,central+len(block))
    return segments[0]+block+segments[1]+tail
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--key-dir',type=Path,required=True);p.add_argument('--out',type=Path,required=True)
    a=p.parse_args();project=Path(__file__).resolve().parents[2]
    key,cert=credentials(a.key_dir)
    a.out.parent.mkdir(exist_ok=True,parents=True);a.out.write_bytes(apk(project,key,cert))
    print(a.out.name, a.out.stat().st_size,'bytes')
