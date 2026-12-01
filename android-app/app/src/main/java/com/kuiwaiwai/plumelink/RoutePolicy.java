package com.kuiwaiwai.plumelink;

final class RoutePolicy {
    private RoutePolicy() {}
    static boolean verified(String identity,String pin,ConnectionProbe.Result result) {
        return identity.matches("[a-f0-9]{24}") && !pin.isEmpty() && result.state()==ConnectionProbe.State.READY
            && identity.equals(result.identity()) && pin.equals(result.pin());
    }
    static boolean replace(String current,String next,boolean connected,boolean automatic,long now,long lastSwitch) {
        if (!automatic || current.isEmpty() || current.equals(next)) return false;
        boolean currentUsb=current.startsWith("https://127.0.0.1:"),nextUsb=next.startsWith("https://127.0.0.1:");
        return !connected || !currentUsb && nextUsb && now-lastSwitch>=8000;
    }
}
