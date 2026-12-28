import gzip,json,struct,numpy as np
DT={'f32':np.float32,'float32':np.float32,'u32':np.uint32,'uint32':np.uint32,'u16':np.uint16,'uint16':np.uint16,'i16':np.int16,'int16':np.int16,'u8':np.uint8,'uint8':np.uint8,'i8':np.int8,'int8':np.int8,'i32':np.int32,'int32':np.int32}
def load(p):
    b=open(p,'rb').read()
    if b[:2]==b'\x1f\x8b': b=gzip.decompress(b)
    assert b[:4]==b'MHP1',b[:4]
    n=struct.unpack('<I',b[4:8])[0]; h=json.loads(b[8:8+n]); return h,b,8+n
