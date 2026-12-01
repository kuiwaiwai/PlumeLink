package com.kuiwaiwai.plumelink;

final class WakePacket {
    private WakePacket() {}
    static byte[] mac(String value) {
        if (value == null || !value.matches("(?i)[0-9a-f]{2}(:[0-9a-f]{2}){5}")) return null;
        String[] fields = value.split(":");
        byte[] result = new byte[6];
        int any = 0;
        for (int i=0;i<6;i++) { result[i]=(byte)Integer.parseInt(fields[i],16); any |= result[i]&255; }
        return any == 0 || (result[0]&1)!=0 ? null : result;
    }
    static byte[] encode(String value) {
        byte[] address = mac(value);
        if (address == null) throw new IllegalArgumentException("Invalid MAC");
        byte[] packet = new byte[102];
        java.util.Arrays.fill(packet,0,6,(byte)255);
        for (int i=6;i<packet.length;i+=6) System.arraycopy(address,0,packet,i,6);
        return packet;
    }
    static long ipv4(String value) {
        if (value == null || !value.matches("[0-9]{1,3}(\\.[0-9]{1,3}){3}")) return -1;
        long result=0;
        for (String field:value.split("\\.")) {
            int part=Integer.parseInt(field);
            if (part>255 || field.length()>1 && field.charAt(0)=='0') return -1;
            result=(result<<8)|part;
        }
        return result;
    }
    static boolean privateAddress(long ip) {
        return ip>=0 && (ip>>>24==10 || ip>>>20==0xac1 || ip>>>16==0xc0a8);
    }
    static long mask(int prefix) { return (0xffffffffL << (32-prefix)) & 0xffffffffL; }
    static boolean sameLink(String pc, int pcPrefix, String phone, int phonePrefix) {
        long a=ipv4(pc),b=ipv4(phone);
        return privateAddress(a) && privateAddress(b) && pcPrefix>=8 && pcPrefix<=30 && phonePrefix>=8 && phonePrefix<=30
            && (a&mask(pcPrefix))==(b&mask(pcPrefix)) && (a&mask(phonePrefix))==(b&mask(phonePrefix));
    }
    static String broadcast(String local, int prefix) {
        long address=ipv4(local);
        if (!privateAddress(address) || prefix<8 || prefix>30) throw new IllegalArgumentException("Invalid subnet");
        long ip=address|(~mask(prefix)&0xffffffffL);
        return (ip>>>24)+"."+((ip>>>16)&255)+"."+((ip>>>8)&255)+"."+(ip&255);
    }
}
