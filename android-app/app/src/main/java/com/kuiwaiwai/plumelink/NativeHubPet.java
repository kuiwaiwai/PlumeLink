package com.kuiwaiwai.plumelink;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Rect;
import android.graphics.RectF;
import android.os.SystemClock;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.accessibility.AccessibilityNodeInfo;
import org.json.JSONObject;

final class NativeHubPet extends View implements HubPetSheet.Listener {
    private static final String[] STATES = {"idle","running-right","running-left","waving","jumping","failed","waiting","running","review"};
    private static final int[] FRAMES = {6,8,8,4,5,8,6,6,6};
    private final HubImageLayer backgroundImage=new HubImageLayer(this);
    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
    private final Rect sourceFrame = new Rect();
    private final RectF target = new RectF();
    private final NativeIcon.Cache titleGlyph = new NativeIcon.Cache();
    private android.graphics.Typeface face=android.graphics.Typeface.DEFAULT;
    private JSONObject data = new JSONObject(), options = new JSONObject();
    private String source = "", runtime = "idle", selected = "auto", interaction = "waving";
    private Bitmap sheet;
    private int rowCount, ink, muted, accent, cornerRadius=20, fps = 8, scale = 75, pointer = -1, padding = 8;
    private boolean motion = true, wander = true, pixelated, failed, touching, moved;
    private long reactionUntil, reactionStart, restUntil, lastFrame;
    private String reaction = "";
    private float lookAngle;
    private long lookUntil;
    private float downX, downY, anchor = .5f, anchorY = 1f;
    private boolean positionInitialized;

    NativeHubPet(Context context) {
        super(context);
        setFocusable(true);
        setClickable(true);
        setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_YES);
    }

    void update(JSONObject next, HubBoardStyle design) {
        data = next;
        options = next.optJSONObject("options");
        if (options == null) options = new JSONObject();
        String surface=options.optString("surface","filled");
        ink = HubBoardStyle.color(options, "textColor", surface.equals("filled")?design.ink:design.canvasInk);
        muted = HubBoardStyle.color(options, "mutedColor", surface.equals("filled")?design.muted:design.canvasMuted);
        accent=HubBoardStyle.color(options,"accentColor",design.toneAccent(data.optString("color")));
        String family=switch(options.optString("fontFamily",design.fontFamily)){case "rounded"->"sans-serif-rounded";case "serif"->"serif";case "mono"->"monospace";default->"sans-serif";};
        face=HubTypography.weight(android.graphics.Typeface.create(family,android.graphics.Typeface.NORMAL),options.optInt("fontWeight",500));
        padding=options.optInt("padding",Math.max(4,Math.min(24,8+design.insetOffset)));
        cornerRadius=options.optInt("cornerRadius",design.radius);
        android.graphics.drawable.GradientDrawable background=UiStyle.shape(getContext(), !surface.equals("filled")?0:HubBoardStyle.color(options,"backgroundColor",design.toneSurface(data.optString("color"))),options.optInt("cornerRadius",design.radius));
        if(design.hasBorder(surface,options))background.setStroke(UiStyle.dp(getContext(),1),HubBoardStyle.color(options,"accentColor",design.toneAccent(data.optString("color"))));
        if(surface.equals("filled")&&!options.has("backgroundColor")&&!design.customSurface&&design.gradient>0){int fill=design.toneSurface(data.optString("color"));background.setOrientation(android.graphics.drawable.GradientDrawable.Orientation.TL_BR);background.setColors(new int[]{fill,HubBoardStyle.mix(fill,design.canvas,design.gradient)});}
        setBackground(background);
        android.graphics.drawable.GradientDrawable imageBorder=UiStyle.shape(getContext(),0,options.optInt("cornerRadius",design.radius));
        if(options.has("imageAsset")&&design.hasBorder(surface,options)){imageBorder.setStroke(UiStyle.dp(getContext(),1),accent);setForeground(imageBorder);}else setForeground(null);
        backgroundImage.update(options);
        fps = Math.max(4, Math.min(16, options.optInt("petFps", 8)));
        scale = Math.max(35, Math.min(100, options.optInt("petScale", 75)));
        motion = options.optBoolean("petMotion", true);
        wander = options.optBoolean("petWander", true);
        pixelated = options.optBoolean("petPixelated");
        selected = options.optString("petState", "auto");
        interaction = options.optString("petInteraction", "waving");
        runtime = options.optString("petRuntime", "idle");
        setContentDescription(next.optString("label"));
        String assetId = options.optString("petAsset");
        String asset = assetId.matches("[a-f0-9]{64}") ? "asset:" + assetId : options.optString("petSheet");
        if (!source.equals(asset)) {
            if(touching)cancelTouch();
            reactionUntil=lookUntil=0;anchorY=1;
            source = asset;
            sheet = null;
            failed = false;
            positionInitialized = false;
            if (!asset.isEmpty()) HubPetSheet.load(getContext(), asset, this);
        }
        invalidate();
    }

    @Override public void assetAvailable(String id) {
        if (source.equals("asset:" + id)) HubPetSheet.load(getContext(), source, this);
    }
    @Override protected void onAttachedToWindow() {
        super.onAttachedToWindow(); HubPetSheet.listen(this); backgroundImage.attach();
        if (!source.isEmpty() && sheet == null) HubPetSheet.load(getContext(), source, this);
    }
    @Override public void sheetReady(String key, Bitmap bitmap) {
        if (!source.equals(key)) return;
        sheet = bitmap;
        failed = bitmap == null;
        rowCount = bitmap == null ? 0 : HubPetSheet.rows(bitmap.getWidth(), bitmap.getHeight());
        invalidate();
    }

    private int stateRow(String state) {
        for (int index = 0; index < STATES.length; index++) if (STATES[index].equals(state)) return index;
        return 0;
    }

    void lookAt(float x,float y){
        if(touching||rowCount!=11||target.isEmpty()||!isShown()||!options.optBoolean("petFollow",true))return;
        if(x==target.centerX()&&y==target.centerY())return;
        lookAngle=HubCompanionLook.angle(x,y,target.centerX(),target.centerY());
        reactionStart=SystemClock.uptimeMillis();lookUntil=reactionStart+1000;
        reaction="idle";reactionUntil=lookUntil;restUntil=Math.max(restUntil,lookUntil);invalidate();
    }

    @Override protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        backgroundImage.draw(canvas,getWidth(),getHeight());
        float width = getWidth(), height = getHeight(), inset = UiStyle.dp(getContext(),padding);
        paint.setTypeface(face);
        paint.setTextSize(android.util.TypedValue.applyDimension(android.util.TypedValue.COMPLEX_UNIT_SP,options.optInt("titleFontSize",12),getResources().getDisplayMetrics()));
        paint.setColor(muted);
        boolean labelVisible=data.optBoolean("showLabel",true),iconVisible=options.optBoolean("showIcon",false);
        float iconSize=iconVisible?UiStyle.dp(getContext(),16):0,gap=iconVisible&&labelVisible?UiStyle.dp(getContext(),6):0;
        float header = labelVisible||iconVisible?Math.max(iconSize,paint.getTextSize()*1.4f):0;
        if (header > 0) {
            float titleInset=inset<UiStyle.dp(getContext(),cornerRadius*.5f)?Math.max(inset,UiStyle.dp(getContext(),cornerRadius*.6f)):inset;
            String label=labelVisible?android.text.TextUtils.ellipsize(data.optString("label"),new android.text.TextPaint(paint),Math.max(0,width-2*titleInset-iconSize-gap),android.text.TextUtils.TruncateAt.END).toString():"";
            float group=iconSize+gap+paint.measureText(label),left=data.optString("align").equals("center")?(width-group)/2:titleInset;
            if(iconVisible){android.graphics.drawable.Drawable glyph=titleGlyph.get(data.optString("icon"),accent,Math.round(iconSize));glyph.setBounds(Math.round(left),Math.round(inset+(header-iconSize)/2),Math.round(left+iconSize),Math.round(inset+(header+iconSize)/2));glyph.draw(canvas);}
            canvas.drawText(label,left+iconSize+gap,inset+(header-paint.descent()+paint.ascent())/2-paint.ascent(),paint);
        }
        if (sheet == null || rowCount == 0) {
            paint.setTextSize(android.util.TypedValue.applyDimension(android.util.TypedValue.COMPLEX_UNIT_SP,12,getResources().getDisplayMetrics()));
            paint.setTextAlign(Paint.Align.CENTER);
            String message = data.optString(failed?"hint":"secondary");
            paint.setTextAlign(Paint.Align.LEFT);
            android.text.StaticLayout layout=android.text.StaticLayout.Builder.obtain(message,0,message.length(),new android.text.TextPaint(paint),Math.max(1,Math.round(width-inset*2)))
                .setAlignment(android.text.Layout.Alignment.ALIGN_CENTER).setMaxLines(3).setEllipsize(android.text.TextUtils.TruncateAt.END).build();
            canvas.save();canvas.translate(inset,Math.max(header,(height-layout.getHeight())/2f));layout.draw(canvas);canvas.restore();
            paint.setTextAlign(Paint.Align.LEFT);
            return;
        }
        long now = SystemClock.uptimeMillis();
        float seconds = now / 1000f, phase = seconds % 24f, desired = .5f;
        boolean animated = motion && android.animation.ValueAnimator.areAnimatorsEnabled();
        String state = "idle";
        if (animated && wander) {
            if (phase < 6) desired = .15f;
            else if (phase < 11) { desired = .15f + (phase - 6) / 5f * .7f; state = "running-right"; }
            else if (phase < 17) desired = .85f;
            else if (phase < 22) { desired = .85f - (phase - 17) / 5f * .7f; state = "running-left"; }
            else desired = .15f;
        }
        if (!"idle".equals(runtime)) state = runtime;
        if (!"auto".equals(selected)) state = selected;
        if (now < reactionUntil) state = reaction;
        int row = stateRow(state);
        int column = animated ? (int) ((now < reactionUntil ? now - reactionStart : now) / (1000f / fps)) % FRAMES[row] : 0;
        if(row==0 && rowCount==11 && options.optBoolean("petFollow",true) && now<lookUntil){
            int direction=((Math.round(lookAngle/(float)(Math.PI/8))%16)+16)%16;
            row=9+direction/8;column=direction%8;
        }
        float innerWidth = Math.max(0, width - inset * 2);
        float innerHeight = Math.max(0, height - inset * 2 - header);
        float spriteHeight = Math.min(innerHeight, innerWidth * 208f / 192f) * scale / 100f;
        float spriteWidth = spriteHeight * 192f / 208f;
        if (!positionInitialized) { anchor = desired; positionInitialized = true; }
        if (animated && !touching && now >= restUntil) {
            float step = Math.min(.1f, Math.max(0, now - lastFrame) / 1000f * .25f);
            if(state.equals("idle")||state.equals("running-left")||state.equals("running-right"))anchor += Math.max(-step, Math.min(step, desired - anchor));
            anchorY+=Math.min(step,1f-anchorY);
        }
        lastFrame = now;
        float x = inset + anchor * Math.max(0, innerWidth - spriteWidth), y = inset + header + anchorY * Math.max(0, innerHeight - spriteHeight);
        target.set(x, y, x + spriteWidth, y + spriteHeight);
        int frameWidth = sheet.getWidth() / 8, frameHeight = sheet.getHeight() / rowCount;
        sourceFrame.set(column * frameWidth, row * frameHeight, (column + 1) * frameWidth, (row + 1) * frameHeight);
        paint.setFilterBitmap(!pixelated);
        canvas.drawBitmap(sheet, sourceFrame, target, paint);
        if (isShown() && getWindowVisibility()==VISIBLE) {
            if(animated)postInvalidateDelayed(1000 / fps);
            else if(now<reactionUntil)postInvalidateDelayed(reactionUntil-now);
        }
    }

    @Override public boolean onHoverEvent(MotionEvent event) {
        if(event.getActionMasked()==MotionEvent.ACTION_HOVER_MOVE && options.optBoolean("petFollow",true)){
            lookAngle=(float)Math.atan2(event.getX()-target.centerX(),-(event.getY()-target.centerY()));
            lookUntil=SystemClock.uptimeMillis()+1000;invalidate();return true;
        }
        return super.onHoverEvent(event);
    }

    private void cancelTouch() {
        touching = false;
        pointer = -1;
        if(getParent()!=null)getParent().requestDisallowInterceptTouchEvent(false);
    }

    @Override public boolean onTouchEvent(MotionEvent event) {
        int action = event.getActionMasked();
        if (action == MotionEvent.ACTION_DOWN) {
            pointer = event.getPointerId(0);
            downX = event.getX(); downY = event.getY(); moved = false;
            touching = true;
            if(options.optBoolean("petFollow",true)){
                lookAngle=(float)Math.atan2(downX-target.centerX(),-(downY-target.centerY()));
                reactionStart=SystemClock.uptimeMillis();lookUntil=reactionStart+1000;
                reaction="idle";reactionUntil=lookUntil;invalidate();
            }
            getParent().requestDisallowInterceptTouchEvent(true);
            return true;
        }
        int index = event.findPointerIndex(pointer);
        if (action == MotionEvent.ACTION_CANCEL || index < 0) { cancelTouch(); invalidate(); return true; }
        if (action == MotionEvent.ACTION_MOVE) {
            float x = event.getX(index), y = event.getY(index);
            moved |= Math.hypot(x - downX, y - downY) > ViewConfiguration.get(getContext()).getScaledTouchSlop();
            if (moved) {
                String nextReaction = x < target.centerX() ? "running-left" : "running-right";
                long now=SystemClock.uptimeMillis();
                if(!reaction.equals(nextReaction)||now>=reactionUntil)reactionStart=now;
                reaction=nextReaction;reactionUntil=now+500;
                anchor = Math.max(0, Math.min(1, (x - target.width() / 2) / Math.max(1, getWidth() - target.width())));
                anchorY=Math.max(0,Math.min(1,(y-target.height()/2)/Math.max(1,getHeight()-target.height())));
                invalidate();
            }
            return true;
        }
        if (action == MotionEvent.ACTION_UP) {
            boolean click = !moved;
            cancelTouch(); restUntil = SystemClock.uptimeMillis() + 5000;
            if (click) performClick(); else { reactionUntil = 0; invalidate(); }
            return true;
        }
        return true;
    }

    @Override public boolean performClick() {
        super.performClick();
        reaction = "random".equals(interaction) ? Math.random() < .5 ? "waving" : "jumping" : interaction;
        reactionStart = SystemClock.uptimeMillis(); reactionUntil = reactionStart + Math.round(FRAMES[stateRow(reaction)]*1000f/fps)*("waving".equals(reaction)?2:1);
        invalidate();
        return true;
    }

    @Override public void onInitializeAccessibilityNodeInfo(AccessibilityNodeInfo info) {
        super.onInitializeAccessibilityNodeInfo(info);
        info.setClassName("android.widget.Button");
    }
    @Override protected void onDetachedFromWindow() { backgroundImage.detach(); HubPetSheet.unlisten(this); if (touching) cancelTouch(); super.onDetachedFromWindow(); }
    @Override public void onWindowFocusChanged(boolean focused) { super.onWindowFocusChanged(focused); if (!focused && touching) cancelTouch(); if (focused) invalidate(); }
    @Override protected void onWindowVisibilityChanged(int visibility) { super.onWindowVisibilityChanged(visibility); if(backgroundImage!=null)backgroundImage.visibility(); if(visibility==VISIBLE)invalidate();else if(touching)cancelTouch(); }
    @Override protected void onVisibilityChanged(View view, int visibility) { super.onVisibilityChanged(view, visibility); if(backgroundImage!=null)backgroundImage.visibility(); if (visibility == VISIBLE) invalidate(); }
}
