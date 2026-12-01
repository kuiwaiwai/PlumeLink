package com.kuiwaiwai.plumelink;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.ImageDecoder;
import android.graphics.Movie;
import android.graphics.Canvas;
import android.graphics.drawable.BitmapDrawable;
import android.graphics.drawable.Drawable;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Base64;
import java.io.File;
import java.lang.ref.WeakReference;
import java.nio.file.Files;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.Comparator;
import java.util.WeakHashMap;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

final class HubImageAssets {
    static final int STATIC_MAX_BYTES=5*1024*1024/2,MAX_BYTES=7*1024*1024/2;
    interface Listener {void imageAvailable(String id);void imageUnavailable(String id);boolean wantsImage(String id,long ticket);void imageReady(String id,long ticket,Drawable image,int width,int height);}
    private static final Handler MAIN=new Handler(Looper.getMainLooper());
    private static final WeakHashMap<Listener,Boolean> LISTENERS=new WeakHashMap<>();
    private static final HubImageUpload UPLOADS=new HubImageUpload();
    private static final ThreadPoolExecutor WORKER=new ThreadPoolExecutor(1,1,20,TimeUnit.SECONDS,new ArrayBlockingQueue<>(64),new ThreadPoolExecutor.AbortPolicy());
    private static final class StaticImage {final Bitmap bitmap;final int width,height;StaticImage(Bitmap bitmap,int width,int height){this.bitmap=bitmap;this.width=width;this.height=height;}}
    private static final android.util.LruCache<String,StaticImage> BITMAPS=new android.util.LruCache<>(16*1024*1024){@Override protected int sizeOf(String key,StaticImage value){return value.bitmap.getAllocationByteCount();}};
    static {WORKER.allowCoreThreadTimeOut(true);}
    static void listen(Listener listener){LISTENERS.put(listener,true);}
    static void unlisten(Listener listener){LISTENERS.remove(listener);}
    static void failed(String id){MAIN.post(()->{for(Listener listener:new java.util.ArrayList<>(LISTENERS.keySet()))if(listener!=null)listener.imageUnavailable(id);});}
    static String begin(Context context,String id,int bytes){return UPLOADS.begin(new File(context.getCacheDir(),"hub-image-uploads"),id,bytes);}
    static boolean append(String token,String encoded){return UPLOADS.append(token,encoded);}
    static void cancel(String token){UPLOADS.cancel(token);}
    private static void available(String id){MAIN.post(()->{for(Listener listener:new java.util.ArrayList<>(LISTENERS.keySet()))if(listener!=null)listener.imageAvailable(id);});}
    private static boolean reserve(File directory,long bytes){
        File[] files=directory.listFiles();if(files==null)return false;long total=0;Arrays.sort(files,Comparator.comparingLong(File::lastModified));for(File file:files)if(file.isFile())total+=file.length();
        for(File file:files){if(total+bytes<=256L*1024*1024)break;if(file.isFile()){long length=file.length();if(file.delete())total-=length;}}
        return total+bytes<=256L*1024*1024;
    }
    static boolean finish(Context context,String token){
        HubImageUpload.Completed upload=UPLOADS.finish(token);if(upload==null)return false;
        try{
            File target=file(context,upload.id());if(target==null)return false;
            BitmapFactory.Options bounds=new BitmapFactory.Options();bounds.inJustDecodeBounds=true;BitmapFactory.decodeFile(upload.file().getPath(),bounds);
            boolean gif="image/gif".equals(bounds.outMimeType),png="image/png".equals(bounds.outMimeType);if(!gif&&!png||upload.file().length()>(gif?MAX_BYTES:STATIC_MAX_BYTES)||bounds.outWidth<=0||bounds.outHeight<=0||Math.max(bounds.outWidth,bounds.outHeight)>1000)return false;
            File directory=target.getParentFile();if(!directory.isDirectory()&&!directory.mkdirs())return false;if(!reserve(directory,upload.file().length()))return false;
            Files.move(upload.file().toPath(),target.toPath(),java.nio.file.StandardCopyOption.REPLACE_EXISTING);available(upload.id());return true;
        }catch(Exception|OutOfMemoryError ignored){return false;}finally{upload.file().delete();}
    }
    private static File file(Context context,String id){return id!=null&&id.matches("[a-f0-9]{64}")?new File(new File(context.getCacheDir(),"hub-images"),id+".bin"):null;}
    static boolean has(Context context,String id){File target=file(context,id);return target!=null&&target.isFile()&&target.length()>0&&target.length()<=MAX_BYTES;}
    private static String hash(byte[] bytes)throws Exception {byte[] digest=MessageDigest.getInstance("SHA-256").digest(bytes);StringBuilder id=new StringBuilder(64);for(byte b:digest)id.append(String.format(java.util.Locale.ROOT,"%02x",b&255));return id.toString();}
    private static boolean valid(byte[] bytes){
        if(bytes.length==0||bytes.length>MAX_BYTES)return false;
        boolean gif=bytes.length>6&&bytes[0]=='G'&&bytes[1]=='I'&&bytes[2]=='F';
        boolean png=bytes.length>24&&bytes[0]==(byte)137&&bytes[1]=='P'&&bytes[2]=='N'&&bytes[3]=='G';
        if(!gif&&!png||!gif&&bytes.length>STATIC_MAX_BYTES)return false;
        BitmapFactory.Options bounds=new BitmapFactory.Options();bounds.inJustDecodeBounds=true;BitmapFactory.decodeByteArray(bytes,0,bytes.length,bounds);
        return bounds.outWidth>0&&bounds.outHeight>0&&Math.max(bounds.outWidth,bounds.outHeight)<=1000;
    }
    static void put(Context context,String id,String encoded){
        File target=file(context,id);if(target==null||encoded==null||encoded.length()>4893356)return;
        try{WORKER.execute(()->{File temporary=null;try{
            byte[] bytes=Base64.decode(encoded,Base64.NO_WRAP);if(!id.equals(hash(bytes))||!valid(bytes))return;
            File directory=target.getParentFile();if(!directory.isDirectory()&&!directory.mkdirs())return;
            File[] files=directory.listFiles();long total=0;if(files!=null){Arrays.sort(files,Comparator.comparingLong(File::lastModified));for(File f:files)total+=f.length();for(File f:files){if(total+bytes.length<=256L*1024*1024)break;long length=f.length();if(f.delete())total-=length;}}
            temporary=File.createTempFile("image-",".tmp",directory);Files.write(temporary.toPath(),bytes);Files.move(temporary.toPath(),target.toPath(),java.nio.file.StandardCopyOption.REPLACE_EXISTING);
            available(id);
        }catch(Exception|OutOfMemoryError ignored){}finally{if(temporary!=null)temporary.delete();}});}catch(java.util.concurrent.RejectedExecutionException ignored){}
    }
    static void load(Context context,String id,int maximum,long ticket,Listener listener){
        WeakReference<Listener> reference=new WeakReference<>(listener);
        try{WORKER.execute(()->{
            Listener wanted=reference.get();if(wanted==null||!wanted.wantsImage(id,ticket))return;
            Drawable image=null;int width=0,height=0;File target=file(context,id);
            try{if(target!=null&&has(context,id)){
                String cacheKey=id+":"+maximum;
                StaticImage cached=BITMAPS.get(cacheKey);
                if(cached!=null){image=new BitmapDrawable(context.getResources(),cached.bitmap);width=cached.width;height=cached.height;}
                else{
                    byte[] bytes=Files.readAllBytes(target.toPath());if(!id.equals(hash(bytes))||!valid(bytes))throw new java.io.IOException("Invalid image");
                    BitmapFactory.Options natural=new BitmapFactory.Options();natural.inJustDecodeBounds=true;BitmapFactory.decodeByteArray(bytes,0,bytes.length,natural);width=natural.outWidth;height=natural.outHeight;
                    if(Build.VERSION.SDK_INT>=28){
                        image=ImageDecoder.decodeDrawable(ImageDecoder.createSource(java.nio.ByteBuffer.wrap(bytes)),(decoder,info,source)->{
                            int w=info.getSize().getWidth(),h=info.getSize().getHeight();double factor=Math.min(1,maximum/(double)Math.max(w,h));
                            decoder.setTargetSize(Math.max(1,(int)Math.round(w*factor)),Math.max(1,(int)Math.round(h*factor)));decoder.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
                        });
                    }else if(bytes[0]=='G'){
                        @SuppressWarnings("deprecation") Movie movie=Movie.decodeByteArray(bytes,0,bytes.length);if(movie!=null)image=new MovieImage(movie,HubGifLoop.plays(bytes));
                    }else{
                        BitmapFactory.Options options=new BitmapFactory.Options();options.inJustDecodeBounds=true;BitmapFactory.decodeByteArray(bytes,0,bytes.length,options);int sample=1;while(options.outWidth/sample>2048||options.outHeight/sample>2048||(long)(options.outWidth/sample)*(options.outHeight/sample)>4L*1024*1024)sample*=2;
                        while(options.outWidth/sample>maximum||options.outHeight/sample>maximum)sample*=2;
                        options.inJustDecodeBounds=false;options.inSampleSize=sample;options.inScaled=false;Bitmap bitmap=BitmapFactory.decodeByteArray(bytes,0,bytes.length,options);if(bitmap!=null)image=new BitmapDrawable(context.getResources(),bitmap);
                    }
                    if(image instanceof BitmapDrawable drawable){drawable.setTargetDensity(160);BITMAPS.put(cacheKey,new StaticImage(drawable.getBitmap(),width,height));}
                }
                target.setLastModified(System.currentTimeMillis());
            }}catch(OutOfMemoryError ignored){width=-2;}catch(Exception ignored){width=-1;if(target!=null)target.delete();}
            Drawable result=image;int naturalWidth=width,naturalHeight=height;MAIN.post(()->{Listener current=reference.get();if(current!=null&&current.wantsImage(id,ticket))current.imageReady(id,ticket,result,naturalWidth,naturalHeight);});
        });}catch(java.util.concurrent.RejectedExecutionException ignored){listener.imageReady(id,ticket,null,-2,0);}
    }
    @SuppressWarnings("deprecation")
    private static final class MovieImage extends Drawable implements android.graphics.drawable.Animatable,Runnable {
        private final Movie movie;private final int plays;private boolean running,completed;private long start,elapsed;private int time;
        MovieImage(Movie value,int plays){movie=value;this.plays=plays;}
        @Override public int getIntrinsicWidth(){return movie.width();}
        @Override public int getIntrinsicHeight(){return movie.height();}
        @Override public void draw(Canvas canvas){if(running){elapsed=SystemClock.uptimeMillis()-start;int duration=Math.max(100,movie.duration());if(plays>0&&elapsed>=(long)plays*duration){time=duration-1;completed=true;running=false;}else time=(int)(elapsed%duration);}movie.setTime(time);canvas.save();canvas.translate(getBounds().left,getBounds().top);canvas.scale(getBounds().width()/(float)movie.width(),getBounds().height()/(float)movie.height());movie.draw(canvas,0,0);canvas.restore();if(running)scheduleSelf(this,SystemClock.uptimeMillis()+33);}
        @Override public void start(){if(running||completed)return;running=true;start=SystemClock.uptimeMillis()-elapsed;invalidateSelf();}
        @Override public void stop(){if(running)elapsed=SystemClock.uptimeMillis()-start;running=false;unscheduleSelf(this);}
        @Override public boolean isRunning(){return running;}
        @Override public void run(){invalidateSelf();}
        @Override public void setAlpha(int alpha){}
        @Override public void setColorFilter(android.graphics.ColorFilter filter){}
        @Override public int getOpacity(){return android.graphics.PixelFormat.TRANSLUCENT;}
    }
    private HubImageAssets(){}
}
