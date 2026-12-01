package com.kuiwaiwai.plumelink;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import android.util.LruCache;
import java.security.MessageDigest;
import java.util.Collections;
import java.util.Set;
import java.util.WeakHashMap;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

final class HubArtworkCache {
    interface Listener {void artworkChanged();}
    private static final Handler MAIN=new Handler(Looper.getMainLooper());
    private static final LruCache<String,Bitmap> CACHE=new LruCache<>(2*1024*1024){@Override protected int sizeOf(String key,Bitmap bitmap){return bitmap.getAllocationByteCount();}};
    private static final Set<Listener> LISTENERS=Collections.newSetFromMap(new WeakHashMap<>());
    private static final ThreadPoolExecutor WORKER=new ThreadPoolExecutor(1,1,30,TimeUnit.SECONDS,new ArrayBlockingQueue<>(1),new ThreadPoolExecutor.DiscardOldestPolicy());
    private static int epoch;
    static {WORKER.allowCoreThreadTimeOut(true);}
    static Bitmap get(String key){return CACHE.get(key);}
    static void listen(Listener listener){LISTENERS.add(listener);}
    static void unlisten(Listener listener){LISTENERS.remove(listener);}
    private static void publish(){for(Listener listener:LISTENERS.toArray(new Listener[0]))listener.artworkChanged();}
    static void clear(){epoch++;WORKER.getQueue().clear();CACHE.evictAll();publish();}
    static void put(String key,String encoded){
        if(key==null||!key.matches("[a-f0-9]{32}")||encoded==null||encoded.length()>349528||CACHE.get(key)!=null)return;
        int mark=epoch;
        WORKER.execute(()->{Bitmap bitmap=decode(key,encoded);if(bitmap!=null)MAIN.post(()->{if(mark==epoch){CACHE.put(key,bitmap);publish();}});});
    }
    static Bitmap decode(String key,String encoded){
        try{
            byte[] bytes=Base64.decode(encoded,Base64.NO_WRAP);if(bytes.length<8||bytes.length>262144)return null;
            byte[] hash=MessageDigest.getInstance("SHA-256").digest(bytes);StringBuilder id=new StringBuilder();for(int i=0;i<16;i++)id.append(String.format(java.util.Locale.ROOT,"%02x",hash[i]&255));if(!id.toString().equals(key))return null;
            boolean png=bytes[0]==(byte)0x89&&bytes[1]==0x50&&bytes[2]==0x4e&&bytes[3]==0x47&&bytes[4]==0x0d&&bytes[5]==0x0a&&bytes[6]==0x1a&&bytes[7]==0x0a;
            boolean jpeg=bytes[0]==(byte)0xff&&bytes[1]==(byte)0xd8&&bytes[2]==(byte)0xff;if(!png&&!jpeg)return null;
            BitmapFactory.Options options=new BitmapFactory.Options();options.inJustDecodeBounds=true;BitmapFactory.decodeByteArray(bytes,0,bytes.length,options);
            if(options.outWidth<1||options.outHeight<1||options.outWidth>8192||options.outHeight>8192||(long)options.outWidth*options.outHeight>16777216)return null;
            options.inJustDecodeBounds=false;options.inSampleSize=1;while(Math.max(options.outWidth,options.outHeight)/options.inSampleSize>256)options.inSampleSize*=2;
            options.inPreferredConfig=Bitmap.Config.ARGB_8888;Bitmap bitmap=BitmapFactory.decodeByteArray(bytes,0,bytes.length,options);
            return bitmap!=null&&bitmap.getWidth()<=256&&bitmap.getHeight()<=256&&bitmap.getAllocationByteCount()<=262144?bitmap:null;
        }catch(Exception|OutOfMemoryError ignored){return null;}
    }
    private HubArtworkCache(){}
}
