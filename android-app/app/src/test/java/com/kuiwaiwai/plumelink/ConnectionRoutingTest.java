package com.kuiwaiwai.plumelink;

import org.junit.Test;
import static org.junit.Assert.*;

public class ConnectionRoutingTest {
    private final String id="a".repeat(24),pin="trusted-pin";
    @Test public void packetContainsOnlyTheTargetAddressInTheStandardLayout() {
        byte[] packet=WakePacket.encode("02:11:22:33:44:55");assertEquals(102,packet.length);
        for(int i=0;i<6;i++) assertEquals((byte)255,packet[i]);
        byte[] mac=WakePacket.mac("02:11:22:33:44:55");
        for(int i=6;i<packet.length;i++) assertEquals(mac[(i-6)%6],packet[i]);
    }
    @Test public void invalidAndGroupMacsAreRejected() {
        for(String value:new String[]{"", "00:00:00:00:00:00","FF:FF:FF:FF:FF:FF","01:12:23:34:45:56","aabbccddeeff","not-a-mac"}) assertNull(value,WakePacket.mac(value));
    }
    @Test public void onlyMutuallyMatchingPrivateSubnetsMayWake() {
        assertTrue(WakePacket.sameLink("192.168.1.20",24,"192.168.1.5",24));
        assertTrue(WakePacket.sameLink("172.16.3.8",20,"172.16.2.4",20));
        assertFalse(WakePacket.sameLink("192.168.2.20",24,"192.168.1.5",24));
        assertFalse(WakePacket.sameLink("10.0.3.20",8,"10.0.1.5",24));
        assertFalse(WakePacket.sameLink("8.8.8.8",24,"8.8.8.9",24));
        assertFalse(WakePacket.sameLink("192.168.1.20",32,"192.168.1.5",24));
        assertEquals("192.168.1.255",WakePacket.broadcast("192.168.1.5",24));
        assertEquals("172.16.15.255",WakePacket.broadcast("172.16.2.4",20));
    }
    @Test public void addressesAreNumericAndUnambiguous() {
        for(String ip:new String[]{"localhost","192.168.01.2","192.168.1.256","127.0.0.1","100.64.1.2","169.254.1.2"}) assertFalse(ip,WakePacket.privateAddress(WakePacket.ipv4(ip)));
        assertTrue(ConnectionProfile.wirelessUrl("https://192.168.1.2:17840"));
        for(String url:new String[]{"http://192.168.1.2:17840","https://user@192.168.1.2:17840","https://192.168.1.2:17840/path","https://192.168.1.2:17840#x","https://192.168.1.2:17840?q=x","https://8.8.8.8:17840","https://127.0.0.1:17840"}) assertFalse(url,ConnectionProfile.wirelessUrl(url));
    }
    @Test public void profileRequiresTheSelectedIdentityAndFiltersUntrustedTargets() {
        String data="{\"identity\":\""+id+"\",\"wireless\":[\"https://192.168.1.2:17840\",\"https://8.8.8.8:17840\"],\"wake\":[{\"mac\":\"02:11:22:33:44:55\",\"address\":\"192.168.1.2\",\"prefix\":24},{\"mac\":\"FF:FF:FF:FF:FF:FF\",\"address\":\"192.168.1.2\",\"prefix\":24}]}";
        ConnectionProfile profile=ConnectionProfile.parse(id,data);
        assertEquals(1,profile.wireless.size());assertEquals(1,profile.wake.size());
        assertEquals(profile.json(),ConnectionProfile.parse(id,profile.json()).json());
        assertTrue(ConnectionProfile.parse("b".repeat(24),data).wake.isEmpty());
        assertTrue(ConnectionProfile.parse(id," ".repeat(8193)).wireless.isEmpty());
    }
    @Test public void routeChangesNeverOverrideAHealthyWiredConnectionOrManualChoice() {
        String usb="https://127.0.0.1:56001",wifi="https://192.168.1.2:17840";
        assertFalse(RoutePolicy.replace(usb,wifi,true,true,20000,0));
        assertTrue(RoutePolicy.replace(usb,wifi,false,true,100,0));
        assertFalse(RoutePolicy.replace(usb,wifi,false,false,20000,0));
        assertFalse(RoutePolicy.replace(wifi,usb,true,true,7999,0));
        assertTrue(RoutePolicy.replace(wifi,usb,true,true,8000,0));
        assertFalse(RoutePolicy.replace(wifi,wifi,false,true,20000,0));
    }
    @Test public void candidateRequiresBothIdentityAndCertificateWithoutFallbackTrust() {
        assertTrue(RoutePolicy.verified(id,pin,new ConnectionProbe.Result(ConnectionProbe.State.READY,id,pin)));
        assertFalse(RoutePolicy.verified(id,pin,new ConnectionProbe.Result(ConnectionProbe.State.READY,"b".repeat(24),pin)));
        assertFalse(RoutePolicy.verified(id,pin,new ConnectionProbe.Result(ConnectionProbe.State.READY,id,"other-pin")));
        assertFalse(RoutePolicy.verified(id,pin,new ConnectionProbe.Result(ConnectionProbe.State.USB_EXPIRED,id,pin)));
        assertFalse(RoutePolicy.verified(id,"",new ConnectionProbe.Result(ConnectionProbe.State.READY,id,"")));
    }
}
