package com.kuiwaiwai.plumelink;

import org.json.JSONArray;
import org.json.JSONObject;
import java.net.URI;
import java.util.ArrayList;
import java.util.List;

final class ConnectionProfile {
    record WakeTarget(String mac, String address, int prefix) {}
    final String identity;
    final List<String> wireless;
    final List<WakeTarget> wake;
    private ConnectionProfile(String identity,List<String> wireless,List<WakeTarget> wake) {
        this.identity=identity;this.wireless=java.util.Collections.unmodifiableList(new ArrayList<>(wireless));this.wake=java.util.Collections.unmodifiableList(new ArrayList<>(wake));
    }
    static boolean wirelessUrl(String value) {
        try {
            URI uri=new URI(value);
            return "https".equals(uri.getScheme()) && WakePacket.privateAddress(WakePacket.ipv4(uri.getHost()))
                && uri.getPort()>0 && uri.getPort()<=65535 && uri.getRawUserInfo()==null && uri.getRawQuery()==null
                && uri.getRawFragment()==null && uri.getRawPath().isEmpty();
        } catch (Exception ignored) { return false; }
    }
    static ConnectionProfile parse(String identity,String json) {
        ArrayList<String> urls=new ArrayList<>();ArrayList<WakeTarget> targets=new ArrayList<>();
        if (json!=null && json.length()<=8192 && identity.matches("[a-f0-9]{24}")) try {
            JSONObject value=new JSONObject(json);
            if (!identity.equals(value.optString("identity"))) return empty(identity);
            JSONArray addresses=value.optJSONArray("wireless"),wake=value.optJSONArray("wake");
            if (addresses!=null) for (int i=0;i<Math.min(8,addresses.length());i++) {
                String url=addresses.optString(i);
                if (wirelessUrl(url) && !urls.contains(url)) urls.add(url);
            }
            if (wake!=null) for (int i=0;i<Math.min(8,wake.length());i++) {
                JSONObject item=wake.optJSONObject(i);if(item==null) continue;
                String mac=item.optString("mac"),address=item.optString("address");int prefix=item.optInt("prefix",-1);
                if (WakePacket.mac(mac)!=null && WakePacket.privateAddress(WakePacket.ipv4(address)) && prefix>=8 && prefix<=30)
                    targets.add(new WakeTarget(mac,address,prefix));
            }
        } catch (Exception ignored) {}
        return new ConnectionProfile(identity,urls,targets);
    }
    static ConnectionProfile empty(String identity) { return new ConnectionProfile(identity,List.of(),List.of()); }
    String json() {
        try {
            JSONArray targets=new JSONArray();
            for(WakeTarget target:wake) targets.put(new JSONObject().put("mac",target.mac()).put("address",target.address()).put("prefix",target.prefix()));
            return new JSONObject().put("identity",identity).put("wireless",new JSONArray(wireless)).put("wake",targets).toString();
        } catch (Exception ignored) { return "{}"; }
    }
}
