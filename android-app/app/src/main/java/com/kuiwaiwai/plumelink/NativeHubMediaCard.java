package com.kuiwaiwai.plumelink;

import android.content.Context;
import android.graphics.Outline;
import android.view.View;
import android.view.ViewOutlineProvider;
import android.widget.ImageView;
import android.widget.TextView;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.function.BiConsumer;

final class NativeHubMediaCard extends NativeHubPanel implements HubArtworkCache.Listener {
    final ImageView cover;final TextView heading,source,title,artist,album;
    final NativeHubMediaInfo.Timeline timeline;
    final ArrayList<View> keys=new ArrayList<>();
    final android.widget.HorizontalScrollView keyScroll;final android.widget.LinearLayout keyRow;
    String artwork="";boolean ready;int titleMaximum=20;
    private int previousViewport,previousRowWidth;
    NativeHubMediaCard(Context context,BiConsumer<String,Object> action){
        super(context,action);cover=new ImageView(context);cover.setScaleType(ImageView.ScaleType.CENTER_CROP);cover.setClipToOutline(true);cover.setOutlineProvider(new ViewOutlineProvider(){@Override public void getOutline(View view,Outline outline){if(variant.equals("media-vinyl"))outline.setOval(0,0,view.getWidth(),view.getHeight());else outline.setRoundRect(0,0,view.getWidth(),view.getHeight(),dp(Math.max(4,radius-8)));}});addView(cover);heading=text(11);source=text(10);title=text(20);artist=text(11);album=text(11);timeline=new NativeHubMediaInfo.Timeline(context);addView(timeline);keyScroll=new android.widget.HorizontalScrollView(context);keyScroll.setFillViewport(true);keyScroll.setNestedScrollingEnabled(true);keyRow=new android.widget.LinearLayout(context);keyRow.setGravity(android.view.Gravity.CENTER);keyScroll.addView(keyRow,new android.widget.FrameLayout.LayoutParams(-1,-1));addView(keyScroll);
    }
    @Override void bind(){
        copy(heading,data.optString("label"),muted,600);heading.setTextSize(options.optInt("titleFontSize",11));JSONObject media=data.optJSONObject("media");ready=media!=null&&media.optString("state").equals("ready");artwork=ready?media.optString("artwork"):"";if(artwork.equals("null"))artwork="";
        String sourceText=ready&&options.optBoolean("mediaSource",true)?media.optString("app"):"";
        String subtitle=options.optString("subtitle");
        if (!subtitle.isEmpty()) sourceText+=(sourceText.isEmpty()?"":" · ")+subtitle;
        String track=data.optString("detail");
        if (track.isEmpty()) track=ready?media.optString("title"):data.optString("secondary").split("\n",2)[0];
        copy(source,sourceText,muted,600);
        copy(title,track,ink,ready?options.optInt("fontWeight",500):400);
        copy(artist,ready?media.optString("artist"):"",muted,400);
        copy(album,ready?media.optString("album"):"",muted,400);
        titleMaximum=ready?options.optInt("valueFontSize",Math.round(20*(data.optString("fontSize").equals("small")?.82f:data.optString("fontSize").equals("large")?1.18f:1))):16;
        int gravity=android.view.Gravity.CENTER_VERTICAL|(data.optString("align").equals("center")?android.view.Gravity.CENTER_HORIZONTAL:android.view.Gravity.START);for(TextView text:new TextView[]{source,title,artist,album})text.setGravity(gravity);
        title.setMaxLines(options.optInt("mediaTitleLines",2));fit(title,titleMaximum);
        timeline.ink=muted;timeline.accent=accent;timeline.position=ready&&!media.isNull("positionMs")?media.optLong("positionMs",-1):-1;timeline.duration=ready&&!media.isNull("durationMs")?media.optLong("durationMs",-1):-1;timeline.remaining=options.optString("mediaTimeMode").equals("remaining");timeline.updateText();timeline.invalidate();
        JSONArray children=data.optJSONArray("children");
        int count=children==null?0:Math.min(3,children.length());
        if(count==1&&keys.size()==3){
            keyRow.removeView(keys.remove(2));
            keyRow.removeView(keys.remove(0));
        }else if(count==3&&keys.size()==1){
            JSONObject first=children.optJSONObject(0);
            View previous=key(first,false);
            keyRow.addView(previous,0,new android.widget.LinearLayout.LayoutParams(dp(48),-1));
            keys.add(0,previous);
        }
        for(int i=keys.size()-1;i>=count;i--){
            keyRow.removeView(keys.remove(i));
        }
        for(int i=0;i<count;i++){
            JSONObject child=children.optJSONObject(i);
            boolean primary=child.optString("id").endsWith("-1");
            if(i==keys.size()){
                View button=key(child,primary);
                keyRow.addView(button,new android.widget.LinearLayout.LayoutParams(dp(48),-1));
                keys.add(button);
            }else{
                updateKey(keys.get(i),child,primary);
            }
            ((android.widget.LinearLayout)keys.get(i)).getChildAt(1).setVisibility(GONE);
            mediaKeyStyle(keys.get(i),primary);
        }
        artworkChanged();
    }
    @Override public void artworkChanged(){android.graphics.Bitmap bitmap=artwork.isEmpty()?null:HubArtworkCache.get(artwork);if(bitmap==null){cover.setImageDrawable(NativeIcon.of(variant.equals("media-vinyl")?"disc":"music",accent,dp(40)));cover.setScaleType(ImageView.ScaleType.CENTER_INSIDE);cover.setPadding(dp(16),dp(16),dp(16),dp(16));}else{cover.setImageBitmap(bitmap);cover.setScaleType(ImageView.ScaleType.CENTER_CROP);cover.setPadding(0,0,0,0);}cover.setBackground(UiStyle.shape(getContext(),HubBoardStyle.mix(fill,accent,.12f),Math.max(4,radius-8)));cover.invalidateOutline();}
    @Override protected void onAttachedToWindow(){super.onAttachedToWindow();HubArtworkCache.listen(this);artworkChanged();}
    @Override protected void onDetachedFromWindow(){HubArtworkCache.unlisten(this);super.onDetachedFromWindow();}
    @Override protected void onLayout(boolean changed,int l,int t,int r,int b){
        super.onLayout(changed,l,t,r,b);
        int viewport=keyScroll.getWidth(),rowWidth=keyRow.getWidth();
        if((previousViewport!=viewport||previousRowWidth!=rowWidth)&&rowWidth>viewport&&!keys.isEmpty()){
            View anchor=keys.get(keys.size()/2);
            for(View key:keys)if(key.hasFocus()){anchor=key;break;}
            keyScroll.scrollTo(anchor.getLeft()+(anchor.getWidth()-viewport)/2,0);
        }
        previousViewport=viewport;previousRowWidth=rowWidth;
    }
    @Override public boolean dispatchTouchEvent(android.view.MotionEvent event){
        if(event.getActionMasked()==android.view.MotionEvent.ACTION_DOWN
                &&keyScroll.getVisibility()==VISIBLE
                &&event.getX()>=keyScroll.getLeft()&&event.getX()<keyScroll.getRight()
                &&event.getY()>=keyScroll.getTop()&&event.getY()<keyScroll.getBottom()
                &&(keyScroll.canScrollHorizontally(-1)||keyScroll.canScrollHorizontally(1))){
            for(android.view.ViewParent parent=getParent();parent!=null;parent=parent.getParent()){
                if(parent instanceof NativeHubGrid grid){grid.paging=false;break;}
            }
        }
        return super.dispatchTouchEvent(event);
    }
    @Override void measureContent(int ws,int hs){
        int width=MeasureSpec.getSize(ws),height=MeasureSpec.getSize(hs);setMeasuredDimension(width,height);float density=getResources().getDisplayMetrics().density;inset=resolvedInset(width,height);int target=HubContentMetrics.keyTarget(getScaleX());int header=headingHeight(heading,Math.max(dp(16),(int)Math.ceil(heading.getTextSize()*1.2f))),offset=(data.optBoolean("showLabel",true)||options.optBoolean("showIcon",true))&&height>=header+dp(ready?Math.max(87,target+21):40)?header+dp(5):0;
        HubMediaCardLayout.Layout layout=HubMediaCardLayout.resolve(width/density,(height-offset)/density,inset/density,variant,options.optInt("mediaCoverShare",46),ready?keys.size():0,ready&&!artwork.isEmpty()&&options.optBoolean("mediaArtwork",true),ready&&options.optBoolean("mediaTimeline",true)&&timeline.duration>0&&timeline.position>=0,target);
        HubMediaCardLayout.Rect c=layout.cover,k=layout.keys,t=layout.time,copy=layout.copy;
        if(offset>0)heading(heading,inset,inset,width-inset*2,header);
        place(cover,dp(c.x),dp(c.y)+offset,dp(c.width),dp(c.height));place(timeline,dp(t.x),dp(t.y)+offset,dp(t.width),dp(t.height));
        android.text.TextPaint titlePaint=new android.text.TextPaint(title.getPaint());titlePaint.setTextSize(titleMaximum*getResources().getDisplayMetrics().scaledDensity);
        int titleLines=0;for(String line:title.getText().toString().split("\n",-1))titleLines+=Math.max(1,(int)Math.ceil(titlePaint.measureText(line)/Math.max(1,dp(copy.width))));titleLines=Math.min(options.optInt("mediaTitleLines",2),titleLines);
        float[] rows=HubMediaCardLayout.copyRows(copy.height,titleMaximum,titleLines,ready&&options.optBoolean("mediaArtist",true)&&artist.length()>0,ready&&options.optBoolean("mediaAlbum")&&album.length()>0,source.length()>0,options.optString("verticalAlign","center"),getResources().getDisplayMetrics().scaledDensity/density);
        int y=dp(copy.y+rows[4])+offset;if(ready&&rows[0]>0){place(source,dp(copy.x),y,dp(copy.width),dp(rows[0]));y+=dp(rows[0]);}
        JSONArray order=options.optJSONArray("mediaOrder");if(order==null)order=new JSONArray().put("title").put("artist").put("album");
        for(int i=0;i<order.length();i++){String name=order.optString(i);TextView view=name.equals("artist")?artist:name.equals("album")?album:title;int h=dp(name.equals("artist")?rows[1]:name.equals("album")?rows[2]:rows[3]);if(h>0){if(view==title)title.setMaxLines(Math.min(options.optInt("mediaTitleLines",2),Math.max(1,(int)(h/(14*getResources().getDisplayMetrics().scaledDensity)))));place(view,dp(copy.x),y,dp(copy.width),h);y+=h;}}
        if(!ready&&rows[0]>0)place(source,dp(copy.x),y,dp(copy.width),dp(rows[0]));
        for(int i=0;i<keys.size();i++){
            android.widget.LinearLayout key=(android.widget.LinearLayout)keys.get(i);android.widget.LinearLayout.LayoutParams lp=(android.widget.LinearLayout.LayoutParams)key.getLayoutParams();int w=Math.max(dp(target),dp(k.width)/Math.max(1,keys.size()));if(lp.width!=w){lp.width=w;key.setLayoutParams(lp);}
            boolean labels=options.optBoolean("showControlLabels")&&k.height>=44;TextView caption=(TextView)key.getChildAt(1);caption.setVisibility(labels?VISIBLE:GONE);caption.setMaxLines(1);android.widget.LinearLayout.LayoutParams cp=(android.widget.LinearLayout.LayoutParams)caption.getLayoutParams();if(cp.topMargin!=dp(labels?3:6)){cp.topMargin=dp(labels?3:6);caption.setLayoutParams(cp);}
            View glyph=key.getChildAt(0);android.widget.LinearLayout.LayoutParams gp=(android.widget.LinearLayout.LayoutParams)glyph.getLayoutParams();int iconSize=dp(labels?18:22);if(gp.width!=iconSize){gp.width=gp.height=iconSize;glyph.setLayoutParams(gp);}
        }
        place(keyScroll,dp(k.x),dp(k.y)+offset,dp(k.width),dp(k.height));
    }
}
