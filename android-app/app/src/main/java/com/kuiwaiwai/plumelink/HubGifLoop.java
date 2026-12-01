package com.kuiwaiwai.plumelink;

final class HubGifLoop {
    static int plays(byte[] bytes){
        if(bytes.length<13)return 1;int p=13+table(bytes[10]);
        while(p<bytes.length){int tag=bytes[p++]&255;
            if(tag==59)return 1;
            if(tag==33){
                if(p>=bytes.length)return 1;int label=bytes[p++]&255;
                if(label==255&&p+17<=bytes.length&&(bytes[p]&255)==11){String name=new String(bytes,p+1,11,java.nio.charset.StandardCharsets.US_ASCII);if((name.equals("NETSCAPE2.0")||name.equals("ANIMEXTS1.0"))&&(bytes[p+12]&255)==3&&bytes[p+13]==1){int loops=(bytes[p+14]&255)|(bytes[p+15]&255)<<8;return loops==0?-1:loops+1;}}
                p=skip(bytes,p);
            }else if(tag==44){if(p+9>=bytes.length)return 1;p+=9+table(bytes[p+8]);p++;p=skip(bytes,p);}
            else return 1;
        }
        return 1;
    }
    private static int table(byte flags){return (flags&128)!=0?3*(1<<((flags&7)+1)):0;}
    private static int skip(byte[] bytes,int p){while(p<bytes.length){int size=bytes[p++]&255;if(size==0)return p;if(p>bytes.length-size)return bytes.length;p+=size;}return bytes.length;}
    private HubGifLoop(){}
}
