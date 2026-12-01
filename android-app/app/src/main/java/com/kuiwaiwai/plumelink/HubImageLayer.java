package com.kuiwaiwai.plumelink;

import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.Animatable;
import android.view.View;
import org.json.JSONObject;

final class HubImageLayer implements HubImageAssets.Listener,Drawable.Callback {
    private final View owner;
    private final android.os.Handler handler=new android.os.Handler(android.os.Looper.getMainLooper());
    private volatile String id="";private Drawable image;private volatile boolean attached;private boolean failed;private volatile long generation;private int retries;
    private int zoom=100,x,y,requestedSize,naturalWidth,naturalHeight;private boolean contain,loading;
    HubImageLayer(View owner){this.owner=owner;}
    void update(JSONObject options){
        contain=options.optString("imageFit","cover").equals("contain");zoom=options.optInt("imageScale",100);x=options.optInt("imageX");y=options.optInt("imageY");
        String next=options.optString("imageAsset");if(!next.matches("[a-f0-9]{64}"))next="";
        if(!next.equals(id)){generation++;clear();id=next;retries=0;failed=false;loading=false;requestedSize=0;if(attached&&!id.isEmpty())load();}
        owner.invalidate();
    }
    private int targetSize(){float size=Math.max(owner.getWidth()*owner.getScaleX(),owner.getHeight()*owner.getScaleY())*Math.max(1,Math.min(2,zoom/100f));if(size<=0)return 512;return size<=256?256:size<=512?512:size<=1024?1024:2048;}
    private void load(){loading=true;requestedSize=targetSize();HubImageAssets.load(owner.getContext(),id,requestedSize,++generation,this);}
    void attach(){attached=true;HubImageAssets.listen(this);if(image==null&&!id.isEmpty())load();visibility();}
    void detach(){attached=false;generation++;HubImageAssets.unlisten(this);loading=false;clear();}
    private void clear(){if(image instanceof Animatable animation)animation.stop();if(image!=null)image.setCallback(null);image=null;handler.removeCallbacksAndMessages(this);}
    void visibility(){if(image instanceof Animatable animation){if(attached&&owner.isShown()&&owner.getWindowVisibility()==View.VISIBLE&&android.animation.ValueAnimator.areAnimatorsEnabled())animation.start();else animation.stop();}if(!attached||!owner.isShown()||owner.getWindowVisibility()!=View.VISIBLE)handler.removeCallbacksAndMessages(this);}
    boolean ready(){return image!=null;}
    boolean failed(){return failed;}
    boolean configured(){return !id.isEmpty();}
    void draw(Canvas canvas,float width,float height){
        if(attached&&!id.isEmpty()&&!loading&&image!=null&&targetSize()!=requestedSize)load();
        if(image==null)return;float[] rect=HubImagePlacement.frame(width,height,naturalWidth,naturalHeight,contain,zoom,x,y);
        if(rect[2]<=0||rect[3]<=0)return;
        canvas.save();canvas.clipRect(0,0,width,height);canvas.translate(rect[0],rect[1]);canvas.scale(rect[2]/image.getIntrinsicWidth(),rect[3]/image.getIntrinsicHeight());image.setBounds(0,0,image.getIntrinsicWidth(),image.getIntrinsicHeight());image.draw(canvas);canvas.restore();
    }
    @Override public void imageAvailable(String key){if(attached&&id.equals(key))load();}
    @Override public void imageUnavailable(String key){if(attached&&id.equals(key)&&image==null){failed=true;owner.invalidate();}}
    @Override public boolean wantsImage(String key,long ticket){return attached&&id.equals(key)&&generation==ticket;}
    @Override public void imageReady(String key,long ticket,Drawable value,int width,int height){if(!wantsImage(key,ticket))return;loading=false;if(width==-2){if(retries++<3)handler.postAtTime(()->{if(wantsImage(key,ticket))load();},this,android.os.SystemClock.uptimeMillis()+250);return;}retries=0;clear();image=value;naturalWidth=width;naturalHeight=height;failed=value==null&&(width<0||HubImageAssets.has(owner.getContext(),id));if(image!=null)image.setCallback(this);visibility();owner.invalidate();}
    @Override public void invalidateDrawable(Drawable drawable){if(drawable==image&&attached)owner.invalidate();}
    @Override public void scheduleDrawable(Drawable drawable,Runnable task,long when){if(drawable==image&&attached&&owner.isShown()&&owner.getWindowVisibility()==View.VISIBLE)handler.postAtTime(task,this,when);}
    @Override public void unscheduleDrawable(Drawable drawable,Runnable task){handler.removeCallbacks(task,this);}
}
