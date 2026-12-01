package com.kuiwaiwai.plumelink;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.LinkAddress;
import android.net.LinkProperties;
import android.net.Network;
import android.net.NetworkCapabilities;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.util.HashSet;

final class WakeOnLan {
    private WakeOnLan() {}
    static int send(Context context,ConnectionProfile profile) throws Exception {
        ConnectivityManager manager=context.getSystemService(ConnectivityManager.class);
        if (manager==null) return 0;
        int sent=0;
        HashSet<String> emitted=new HashSet<>();
        for (Network network:manager.getAllNetworks()) {
            NetworkCapabilities capabilities=manager.getNetworkCapabilities(network);
            LinkProperties properties=manager.getLinkProperties(network);
            if (capabilities==null || properties==null || capabilities.hasTransport(NetworkCapabilities.TRANSPORT_VPN)
                || !capabilities.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) && !capabilities.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)) continue;
            for (LinkAddress link:properties.getLinkAddresses()) {
                if (!(link.getAddress() instanceof Inet4Address)) continue;
                String local=link.getAddress().getHostAddress();
                for(ConnectionProfile.WakeTarget target:profile.wake) {
                    if (!WakePacket.sameLink(target.address(),target.prefix(),local,link.getPrefixLength())) continue;
                    String broadcast=WakePacket.broadcast(local,link.getPrefixLength());
                    if (!emitted.add(network+"/"+broadcast+"/"+target.mac())) continue;
                    byte[] bytes=WakePacket.encode(target.mac());
                    try(DatagramSocket socket=new DatagramSocket(null)) {
                        network.bindSocket(socket);
                        socket.bind(new InetSocketAddress(link.getAddress(),0));
                        socket.setBroadcast(true);
                        DatagramPacket packet=new DatagramPacket(bytes,bytes.length,InetAddress.getByName(broadcast),9);
                        for(int i=0;i<3;i++) socket.send(packet);
                        sent++;
                    } catch(java.io.IOException ignored) {}
                }
            }
        }
        return sent;
    }
}
