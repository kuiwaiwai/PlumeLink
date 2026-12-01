package com.kuiwaiwai.plumelink;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.text.TextUtils;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ImageView;
import android.widget.TextView;
import org.json.JSONObject;

final class NativeHubMediaInfo extends ViewGroup implements HubArtworkCache.Listener {
    final TextView track,artist,source;
    final ImageView cover;
    final Timeline timeline;
    String artwork="";
    boolean showArtwork=true,showArtist=true,showSource=true,showTimeline=true,ready;
    private int accent;
    private int dp(float v){return UiStyle.dp(getContext(),v);}
    NativeHubMediaInfo(Context context){
        super(context);cover=new ImageView(context);cover.setScaleType(ImageView.ScaleType.CENTER_CROP);cover.setClipToOutline(true);cover.setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);addView(cover);
        track=label(18);track.setMaxLines(2);artist=label(12);source=label(11);addView(track);addView(artist);addView(source);timeline=new Timeline(context);addView(timeline);
    }
    private TextView label(int size){TextView label=new TextView(getContext());label.setTextSize(size);label.setIncludeFontPadding(false);label.setMaxLines(1);label.setEllipsize(TextUtils.TruncateAt.END);return label;}
    void update(JSONObject media,JSONObject options,String fallback,int ink,int muted,int tint,Typeface face,int radius){
        ready=media!=null&&media.optString("state").equals("ready");accent=tint;showArtwork=options.optBoolean("mediaArtwork",true);showArtist=options.optBoolean("mediaArtist",true);showSource=options.optBoolean("mediaSource",true);showTimeline=options.optBoolean("mediaTimeline",true);
        track.setText(ready&&!media.optString("title").isEmpty()?media.optString("title"):fallback.split("\n")[0]);artist.setText(ready?media.optString("artist"):"");source.setText(ready?media.optString("app"):"");
        artwork=ready&&!media.isNull("artwork")?media.optString("artwork"):"";track.setTextColor(ink);artist.setTextColor(muted);source.setTextColor(tint);track.setTypeface(face);artist.setTypeface(face);source.setTypeface(face);track.setAutoSizeTextTypeUniformWithConfiguration(12,Math.max(13,options.optInt("valueFontSize",18)),1,android.util.TypedValue.COMPLEX_UNIT_SP);
        cover.setBackground(UiStyle.shape(getContext(),HubBoardStyle.mix(ink,tint,.12f)&0x22ffffff,Math.min(18,radius)));
        timeline.ink=muted;timeline.accent=tint;timeline.position=ready&&!media.isNull("positionMs")?media.optLong("positionMs",-1):-1;timeline.duration=ready&&!media.isNull("durationMs")?media.optLong("durationMs",-1):-1;timeline.updateText();timeline.invalidate();artworkChanged();requestLayout();
    }
    @Override public void artworkChanged(){android.graphics.Bitmap bitmap=artwork.isEmpty()?null:HubArtworkCache.get(artwork);cover.setScaleType(bitmap==null?ImageView.ScaleType.CENTER_INSIDE:ImageView.ScaleType.CENTER_CROP);int inset=bitmap==null?dp(16):0;cover.setPadding(inset,inset,inset,inset);if(bitmap==null)cover.setImageDrawable(NativeIcon.of("play",accent,dp(32)));else cover.setImageBitmap(bitmap);}
    @Override protected void onAttachedToWindow(){super.onAttachedToWindow();HubArtworkCache.listen(this);artworkChanged();}
    @Override protected void onDetachedFromWindow(){HubArtworkCache.unlisten(this);super.onDetachedFromWindow();}
    private void fit(View child,int width,int height){child.measure(MeasureSpec.makeMeasureSpec(Math.max(0,width),MeasureSpec.EXACTLY),MeasureSpec.makeMeasureSpec(Math.max(0,height),MeasureSpec.EXACTLY));}
    private HubMediaMetrics.Information info;
    @Override protected void onMeasure(int ws,int hs){
        int width=MeasureSpec.getSize(ws),height=MeasureSpec.getSize(hs);setMeasuredDimension(width,height);float density=getResources().getDisplayMetrics().density;
        info=new HubMediaMetrics.Information(width/density,height/density,ready&&showArtwork,showArtist&&!artist.getText().toString().isEmpty(),showSource&&!source.getText().toString().isEmpty(),ready&&showTimeline&&timeline.duration>0);
        cover.setVisibility(info.cover>0?VISIBLE:GONE);artist.setVisibility(info.artistVisible?VISIBLE:GONE);source.setVisibility(info.sourceVisible?VISIBLE:GONE);timeline.setVisibility(info.time>0?VISIBLE:GONE);
        int copyW=dp(info.copyWidth),copyH=dp(info.copyHeight),extra=(info.artistVisible?dp(20):0)+(info.sourceVisible?dp(20):0);int titleH=Math.max(0,copyH-extra);track.setMaxLines(titleH>=dp(44)?2:1);track.setGravity(android.view.Gravity.CENTER_VERTICAL);fit(track,copyW,Math.min(titleH,dp(track.getMaxLines()==2?48:26)));fit(artist,copyW,dp(20));fit(source,copyW,dp(20));fit(cover,dp(info.cover),dp(info.cover));fit(timeline,width,dp(info.time));
    }
    @Override protected void onLayout(boolean changed,int l,int t,int r,int b){
        if(info==null)return;int copyH=track.getMeasuredHeight()+(info.artistVisible?artist.getMeasuredHeight():0)+(info.sourceVisible?source.getMeasuredHeight():0);int x=dp(info.copyX),y=dp(info.copyY)+Math.max(0,(dp(info.copyHeight)-copyH)/2);
        track.layout(x,y,x+track.getMeasuredWidth(),y+track.getMeasuredHeight());y+=track.getMeasuredHeight();artist.layout(x,y,x+artist.getMeasuredWidth(),y+(info.artistVisible?artist.getMeasuredHeight():0));if(info.artistVisible)y+=artist.getMeasuredHeight();source.layout(x,y,x+source.getMeasuredWidth(),y+(info.sourceVisible?source.getMeasuredHeight():0));
        int coverX=info.stacked?(getWidth()-cover.getMeasuredWidth())/2:0,coverY=info.stacked?0:Math.max(0,(getHeight()-(info.time>0?dp(info.time+8):0)-cover.getMeasuredHeight())/2);cover.layout(coverX,coverY,coverX+cover.getMeasuredWidth(),coverY+cover.getMeasuredHeight());timeline.layout(0,getHeight()-timeline.getMeasuredHeight(),getWidth(),getHeight());
    }
    static final class Timeline extends View {
        final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG);
        boolean remaining;int ink,accent;long position=-1,duration=-1;String elapsed="—",total="—";
        Timeline(Context context){super(context);setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_YES);}
        void updateText(){elapsed=position>=0?(remaining&&duration>0?"−"+time(Math.max(0,duration-position)):time(position)):"—";total=duration>0?time(duration):"—";setContentDescription(elapsed+" / "+total);}
        private float dp(float n){return UiStyle.dp(getContext(),n);}
        private String time(long ms){long sec=Math.max(0,ms/1000);return sec>=3600?String.format(java.util.Locale.ROOT,"%d:%02d:%02d",sec/3600,sec/60%60,sec%60):String.format(java.util.Locale.ROOT,"%d:%02d",sec/60,sec%60);}
        @Override public void onInitializeAccessibilityNodeInfo(android.view.accessibility.AccessibilityNodeInfo info){super.onInitializeAccessibilityNodeInfo(info);info.setClassName(android.widget.ProgressBar.class.getName());if(duration>0&&position>=0)info.setRangeInfo(android.view.accessibility.AccessibilityNodeInfo.RangeInfo.obtain(android.view.accessibility.AccessibilityNodeInfo.RangeInfo.RANGE_TYPE_FLOAT,0,duration,position));}
        @Override protected void onDraw(Canvas c){super.onDraw(c);paint.setColor(accent);paint.setAlpha(38);c.drawRoundRect(0,0,getWidth(),dp(3),dp(2),dp(2),paint);paint.setAlpha(255);if(duration>0&&position>=0)c.drawRoundRect(0,0,getWidth()*Math.min(1,position/(float)duration),dp(3),dp(2),dp(2),paint);paint.setTextSize(11*getResources().getDisplayMetrics().scaledDensity);paint.setColor(ink);paint.setTextAlign(Paint.Align.LEFT);c.drawText(elapsed,0,dp(23),paint);paint.setTextAlign(Paint.Align.RIGHT);c.drawText(total,getWidth(),dp(23),paint);}
    }
}
