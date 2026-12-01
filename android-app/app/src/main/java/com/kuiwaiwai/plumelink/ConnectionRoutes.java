package com.kuiwaiwai.plumelink;

import android.content.Context;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.util.ArrayList;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

final class ConnectionRoutes {
    interface Host {
        String endpoint();
        String identity();
        String status();
        boolean busy();
        void proposed(String request);
        void changed();
        void switchTo(String url,String identity,String pin,String key,String draft);
        void woke(String url,String identity);
    }
    private final Context context;
    private final ComputerStore store;
    private final Host host;
    private final Handler main=new Handler(Looper.getMainLooper());
    private final ThreadPoolExecutor worker=new ThreadPoolExecutor(1,1,0,TimeUnit.MILLISECONDS,
        new java.util.concurrent.ArrayBlockingQueue<>(2),task->new Thread(task,"PlumeLink-connections"));
    private final Runnable timer=this::tick;
    private boolean foreground,destroyed,running;
    private int generation,cursor;
    private long lastSwitch=-8000,metadataAt,wakeUntil,lastWake=-10000;
    private String metadataOwner="",wakeIdentity="",wakeMessage="",offeredUrl="",offeredKey="";
    private String proposal="",proposalUrl="",proposalKey="",proposalIdentity="",proposalPin="";
    private long proposalUntil;
    private long nextTick;
    private boolean proposalRefresh;
    private ConnectionProbe probe;
    private volatile okhttp3.Call metadataCall;
    private LanDiscovery discovery;

    ConnectionRoutes(Context context,ComputerStore store,Host host) { this.context=context;this.store=store;this.host=host; }
    private long now() { return SystemClock.elapsedRealtime(); }
    void foreground(boolean value) {
        foreground=value; main.removeCallbacks(timer);
        if(value) {nextTick=now();main.post(timer);} else invalidate();
    }
    void selected() {
        invalidate();wakeIdentity="";wakeMessage="";offeredUrl="";offeredKey="";cursor=0;
        if(foreground) { main.removeCallbacks(timer);nextTick=now();main.post(timer); }
    }
    private void invalidate() {
        generation++;proposal="";metadataOwner="";metadataAt=0;
        if(probe!=null) {probe.cancel();probe=null;}
        if(metadataCall!=null) {metadataCall.cancel();metadataCall=null;}
        if(discovery!=null) {discovery.stop();discovery=null;}
    }
    void changed() { if(foreground && !destroyed && (nextTick==0 || now()+250<nextTick)) { main.removeCallbacks(timer);nextTick=now()+250;main.postDelayed(timer,250); } }
    boolean offerUsb(String url,String key) {
        if(!EndpointUtils.isUsbEndpoint(url) || !UsbAccess.validKey(key) || !host.identity().matches("[a-f0-9]{24}")) return false;
        offeredUrl=url;offeredKey=key;changed();return true;
    }
    private boolean trusted(String identity) { return identity.matches("[a-f0-9]{24}") && !store.trustedPin("",identity).isEmpty() && !store.token(identity).isEmpty(); }
    String state() {
        try {
            String identity=host.identity();
            return new JSONObject().put("automatic",store.autoConnection(identity))
                .put("canWake",trusted(identity)&&!store.connectionProfile(identity).wake.isEmpty())
                .put("waking",identity.equals(wakeIdentity)&&wakeUntil>now()).put("message",wakeMessage).toString();
        } catch(Exception ignored) {return "{}";}
    }
    boolean waking(String identity) { return identity.equals(wakeIdentity) && wakeUntil>now(); }
    void automatic(boolean enabled) { store.setAutoConnection(host.identity(),enabled);invalidate();host.changed();changed(); }
    private void tick() {
        main.removeCallbacks(timer);
        if(!foreground || destroyed) return;
        nextTick=now()+3000;main.postDelayed(timer,3000);
        if(running) return;
        if(!wakeIdentity.isEmpty()) { checkWake();return; }
        String identity=host.identity(),url=host.endpoint();
        if(!trusted(identity) || "unpaired".equals(host.status()) || url.isEmpty()) return;
        boolean connected="connected".equals(host.status());
        if(connected && (!metadataOwner.equals(url) || now()>=metadataAt)) { fetchMetadata(url,identity);return; }
        if(!proposal.isEmpty() && now()<proposalUntil) return;
        proposal="";
        boolean refreshUsb=EndpointUtils.isUsbEndpoint(url) && !offeredUrl.isEmpty()
            && (!url.equals(offeredUrl) || !offeredKey.equals(store.usbAccess(url)));
        if(!store.autoConnection(identity) && !refreshUsb || host.busy()) return;
        boolean usb=EndpointUtils.isUsbEndpoint(url);
        if(connected && usb && !refreshUsb) return;
        if(!connected && discovery==null) { discovery=new LanDiscovery(context,this::changed);discovery.start(); }
        if(connected && discovery!=null) {discovery.stop();discovery=null;}
        ArrayList<String> candidates=new ArrayList<>();
        String target=offeredUrl.isEmpty()?store.usbEndpoint(identity):offeredUrl;
        if(!target.isEmpty()) candidates.add(target);
        if(!connected) {
            String wireless=store.wirelessEndpoint(identity);
            if(!wireless.isEmpty() && !candidates.contains(wireless)) candidates.add(wireless);
            for(String value:store.connectionProfile(identity).wireless) if(!candidates.contains(value)) candidates.add(value);
            if(discovery!=null) for(String value:discovery.computers().keySet())
                if(identity.equals(discovery.identityFor(value)) && !candidates.contains(value) && candidates.size()<12) candidates.add(value);
        }
        candidates.removeIf(value->!(refreshUsb && value.equals(offeredUrl)) && !RoutePolicy.replace(url,value,connected,store.autoConnection(identity),now(),lastSwitch));
        if(candidates.isEmpty()) return;
        String next=candidates.get((cursor++&Integer.MAX_VALUE)%candidates.size());
        String key=next.equals(offeredUrl)?offeredKey:store.usbAccess(next);
        inspect(next,key,identity,result->{
            if(next.equals(offeredUrl) && !RoutePolicy.verified(identity,store.trustedPin("",identity),result)) {offeredUrl="";offeredKey="";}
            if(RoutePolicy.verified(identity,store.trustedPin("",identity),result)
                && identity.equals(host.identity()) && !host.busy()
                && (refreshUsb || RoutePolicy.replace(host.endpoint(),next,"connected".equals(host.status()),store.autoConnection(identity),now(),lastSwitch))) {
                proposal=java.util.UUID.randomUUID().toString();proposalUrl=next;proposalKey=key;
                proposalIdentity=identity;proposalPin=result.pin();proposalUntil=now()+5000;
                proposalRefresh=refreshUsb;
                host.proposed(proposal);
            }
        });
    }
    boolean complete(String request,String draft) {
        if(!foreground || proposal.isEmpty() || !proposal.equals(request) || now()>proposalUntil || host.busy()
            || !LanRecovery.validDraft(draft) || !proposalIdentity.equals(host.identity()) || !proposalRefresh && !store.autoConnection(proposalIdentity)
            || !proposalPin.equals(store.trustedPin("",proposalIdentity))) return false;
        String url=proposalUrl,key=proposalKey,identity=proposalIdentity,pin=proposalPin;
        proposal="";lastSwitch=now();host.switchTo(url,identity,pin,key,draft);
        return true;
    }
    private void inspect(String url,String key,String identity,java.util.function.Consumer<ConnectionProbe.Result> callback) {
        int mark=generation;running=true;ConnectionProbe current=new ConnectionProbe();probe=current;
        try { worker.execute(()->{
            ConnectionProbe.Result result=current.inspect(url,key);
            main.post(()->{running=false;if(probe==current) probe=null;
                if(!destroyed && foreground && mark==generation) callback.accept(result);
            });
        }); } catch(java.util.concurrent.RejectedExecutionException error) {running=false;probe=null;}
    }
    private void fetchMetadata(String url,String identity) {
        metadataOwner=url;metadataAt=now()+60000;running=true;int mark=generation;
        String pin=store.trustedPin(Uri.parse(url).getHost(),identity),token=store.token(identity),key=store.usbAccess(url);
        try { worker.execute(()->{
            String json="";
            try {
                okhttp3.OkHttpClient client=new PinnedConnections(Uri.parse(url).getHost(),pin,url,key).transferClient().newBuilder()
                    .callTimeout(4,TimeUnit.SECONDS).build();
                okhttp3.Call call=client.newCall(new okhttp3.Request.Builder().url(url+"/api/connection-info").header("Authorization","Bearer "+token).build());
                metadataCall=call;
                try(okhttp3.Response response=call.execute()) {
                if(response.code()==200 && response.body()!=null) try(java.io.InputStream input=response.body().byteStream()) {
                    ByteArrayOutputStream output=new ByteArrayOutputStream();byte[] block=new byte[512];int count;
                    while((count=input.read(block))!=-1) {output.write(block,0,count);if(output.size()>8192) throw new java.io.IOException();}
                    json=output.toString(java.nio.charset.StandardCharsets.UTF_8.name());
                }
                }
            } catch(Exception ignored) {} finally {metadataCall=null;}
            String result=json;
            main.post(()->{running=false;
                if(!destroyed && mark==generation && identity.equals(host.identity()) && token.equals(store.token(identity)) && pin.equals(store.trustedPin("",identity))) {
                    store.setConnectionProfile(identity,result);host.changed();
                }
            });
        }); } catch(java.util.concurrent.RejectedExecutionException error) {running=false;}
    }
    void wake(String record) {
        String identity=store.identityForUrl(record);
        if(!foreground || !trusted(identity) || !wakeIdentity.isEmpty() || now()-lastWake<10000) return;
        ConnectionProfile profile=store.connectionProfile(identity);
        if(profile.wake.isEmpty()) {wakeMessage=text(R.string.ui_wake_setup);host.changed();return;}
        lastWake=now();wakeIdentity=identity;wakeUntil=now()+120000;wakeMessage=text(R.string.ui_wake_sending);host.changed();
        if(discovery==null) {discovery=new LanDiscovery(context,this::changed);discovery.start();}
        int mark=generation;
        try { worker.execute(()->{
            int sent=0;try {sent=WakeOnLan.send(context,profile);} catch(Exception ignored) {}
            int count=sent;
            main.post(()->{
                if(destroyed || mark!=generation || !identity.equals(wakeIdentity)) return;
                if(count==0) {wakeIdentity="";wakeMessage=text(R.string.ui_wake_same_network);}
                else wakeMessage=text(R.string.ui_wake_waiting);
                host.changed();changed();
            });
        }); } catch(java.util.concurrent.RejectedExecutionException error) {wakeIdentity="";wakeMessage=text(R.string.ui_wake_try_again);host.changed();}
    }
    private void checkWake() {
        if(now()>=wakeUntil || !trusted(wakeIdentity)) {
            wakeIdentity="";wakeMessage=text(R.string.ui_wake_timeout);host.changed();return;
        }
        String identity=wakeIdentity;
        ArrayList<String> candidates=new ArrayList<>(store.connectionProfile(identity).wireless);
        String saved=store.wirelessEndpoint(identity);
        if(ConnectionProfile.wirelessUrl(saved)&&!candidates.contains(saved)) candidates.add(0,saved);
        if(discovery!=null) for(String value:discovery.computers().keySet())
            if(identity.equals(discovery.identityFor(value)) && ConnectionProfile.wirelessUrl(value) && !candidates.contains(value) && candidates.size()<12) candidates.add(value);
        if(candidates.isEmpty()) return;
        String url=candidates.get((cursor++&Integer.MAX_VALUE)%candidates.size());
        inspect(url,"",identity,result->{
            if(identity.equals(wakeIdentity)&&RoutePolicy.verified(identity,store.trustedPin("",identity),result) && !host.busy()) {
                wakeIdentity="";wakeMessage="";host.changed();host.woke(url,identity);
            }
        });
    }
    String wakeMessage() {return wakeMessage;}
    private String text(int id) {return AppLanguage.text(context,id);}
    void destroy() {destroyed=true;foreground=false;invalidate();main.removeCallbacks(timer);worker.shutdownNow();}
}
