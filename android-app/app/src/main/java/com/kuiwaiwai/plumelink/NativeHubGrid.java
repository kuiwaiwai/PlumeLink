package com.kuiwaiwai.plumelink;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.view.MotionEvent;
import android.view.KeyEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import android.widget.FrameLayout;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.function.BiConsumer;

final class NativeHubGrid extends FrameLayout {
    private final BiConsumer<String,Object> action;
    private final HashMap<String,NativeHubTile> tiles=new HashMap<>();
    private static final Comparator<NativeHubTile> READING_ORDER = Comparator
            .comparingDouble((NativeHubTile tile) -> tile.flowFrame == null ? tile.row : tile.flowFrame.top)
            .thenComparingDouble(tile -> tile.flowFrame == null ? tile.column : tile.flowFrame.left);
    private final ArrayList<NativeHubTile> orderedTiles = new ArrayList<>();
    private boolean touchInProgress;
    private NativeHubTile touchedTile;
    private String reorderAction="";
    private boolean dark,editable,preview,fill;
    private HubBoardStyle design=HubBoardStyle.resolve(null);
    private String designKey="";
    private int gridColumns=8,gridRows=4,pageCount=1,pageIndex,offsetX,offsetY;boolean paging;
    private float touchX,touchY;
    private float flowWidth,flowHeight,flowFitHeight;
    private int stepX,stepY,gap,occupiedCells;
    private final Paint gridPaint=new Paint(Paint.ANTI_ALIAS_FLAG);
    NativeHubGrid(Context context,BiConsumer<String,Object> action) {
        super(context);this.action=action;setWillNotDraw(false);setClipChildren(false);
        setOnDragListener((view,event)->{
            if(!editable || !(event.getLocalState() instanceof NativeHubTile source) || !tiles.containsValue(source))return false;
            if(event.getAction()==android.view.DragEvent.ACTION_DROP && !reorderAction.isEmpty()) {
                int x=Math.max(0,Math.min(gridColumns-source.columns,Math.round((event.getX()-offsetX-source.getWidth()/2f)/Math.max(1,stepX))));
                int y=Math.max(0,Math.min(gridRows-source.rows,Math.round((event.getY()-offsetY-source.getHeight()/2f)/Math.max(1,stepY))));
                try {action.accept(reorderAction,new JSONObject().put("from",source.widgetId.replace("hub-widget-","")).put("x",x).put("y",y));}catch(Exception ignored){}
            }
            return true;
        });
    }
    private int dp(float value) {return Math.round(value*getResources().getDisplayMetrics().density);}
    void update(JSONObject item,boolean night) {
        int oldColumns=gridColumns,oldGap=design.gap;float oldWidth=flowWidth,oldHeight=flowHeight,oldFitHeight=flowFitHeight;
        boolean oldFill=fill,oldPreview=preview,oldEditable=editable;
        String nextDesign=String.valueOf(item.optJSONObject("appearance"));if(!nextDesign.equals(designKey)){designKey=nextDesign;design=HubBoardStyle.resolve(item.optJSONObject("appearance"));setBackgroundColor(design.canvas);}
        if(!reorderAction.equals(item.optString("actionId")))cancelBoardTouch();
        dark=design.dark;editable=item.optBoolean("editable");preview=item.optBoolean("preview");fill=item.optBoolean("fill");reorderAction=item.optString("actionId");
        flowWidth=(float)item.optDouble("flowWidth",0);
        flowHeight=(float)item.optDouble("flowHeight",0);
        flowFitHeight=(float)item.optDouble("flowFitHeight",flowHeight);
        int nextColumns=item.optInt("columns",8),nextRows=item.optInt("rows",4);
        if(!((nextColumns==4&&nextRows==8)||(nextColumns==8&&nextRows==4))){nextColumns=8;nextRows=4;}
        if(nextColumns!=gridColumns||nextRows!=gridRows)for(NativeHubTile tile:tiles.values())tile.cancelDragAndDrop();
        gridColumns=nextColumns;gridRows=nextRows;pageCount=Math.max(1,item.optInt("pageCount",1));pageIndex=Math.max(0,Math.min(pageCount-1,item.optInt("pageIndex")));setContentDescription(item.optString("label"));
        JSONArray items=item.optJSONArray("children");
        HashMap<String,NativeHubTile> retained=new HashMap<>();int occupied=0;
        boolean changed=oldColumns!=gridColumns||oldGap!=design.gap||oldWidth!=flowWidth||oldHeight!=flowHeight||oldFitHeight!=flowFitHeight||oldPreview!=preview||oldFill!=fill||oldEditable!=editable;
        for(int i=0;items!=null&&i<Math.min(32,items.length());i++) {
            JSONObject data=items.optJSONObject(i);if(data==null)continue;
            int x=data.optInt("column",-1),y=data.optInt("row",-1),w=data.optInt("columnSpan"),h=data.optInt("rowSpan");
            if(!(w>=1&&h>=1&&w<=8&&h<=8)||x<0||y<0||x+w>gridColumns||y+h>gridRows)continue;
            String id=data.optString("id");
            if(id.isEmpty()||retained.containsKey(id))continue;
            int mask=0;for(int row=y;row<y+h;row++)for(int column=x;column<x+w;column++)mask|=1<<(row*gridColumns+column);
            if((occupied&mask)!=0)continue;occupied|=mask;
            NativeHubTile tile=tiles.get(id);if(tile==null){tile=new NativeHubTile(getContext(),action);addView(tile);changed=true;}
            JSONObject frame=data.optJSONObject("frame");
            if(frame!=null&&flowWidth>0){
                if(tile.flowFrame==null){tile.flowFrame=new android.graphics.RectF();changed=true;}
                float left=(float)frame.optDouble("x"),top=(float)frame.optDouble("y");
                float right=left+(float)frame.optDouble("width"),bottom=top+(float)frame.optDouble("height");
                changed|=tile.flowFrame.left!=left||tile.flowFrame.top!=top||tile.flowFrame.right!=right||tile.flowFrame.bottom!=bottom;
                tile.flowFrame.set(left,top,right,bottom);
            }else if(tile.flowFrame!=null){tile.flowFrame=null;changed=true;}
            changed|=tile.column!=x||tile.row!=y||tile.columns!=w||tile.rows!=h;
            tile.column=x;tile.row=y;tile.columns=w;tile.rows=h;tile.update(data,design);retained.put(id,tile);
        }
        for(NativeHubTile tile:tiles.values())if(!retained.containsKey(tile.widgetId)){removeView(tile);changed=true;}
        tiles.clear();tiles.putAll(retained);
        if(changed||occupiedCells!=occupied){
            cancelBoardTouch();
            orderedTiles.clear();
            orderedTiles.addAll(tiles.values());
            orderedTiles.sort(READING_ORDER);
            for(int i=0;i<orderedTiles.size();i++){
                if(getChildAt(i)==orderedTiles.get(i))continue;
                // Moving the remaining views to the front preserves each focused descendant.
                for(int j=i;j<orderedTiles.size();j++)bringChildToFront(orderedTiles.get(j));
                break;
            }
            requestLayout();
            if(editable||oldEditable)invalidate();
        }
        occupiedCells=occupied;
    }
    boolean usesFlow(){return flowWidth>0&&!editable;}
    private int appliedWidth;
    int contentHeight(int width,int viewport){
        if(usesFlow())return Math.max(viewport,fitFlowHeight(width,viewport));
        if(!fill||editable||preview)return viewport;
        int occupiedRows=0;
        for(NativeHubTile tile:tiles.values())occupiedRows=Math.max(occupiedRows,tile.row+tile.rows);
        HubGridMetrics grid=new HubGridMetrics(width,viewport,gridColumns,gridRows,design.gap,dp(AdaptiveLayout.TOUCH_TARGET_DP));
        return grid.contentHeight(occupiedRows,viewport);
    }
    int fitFlowHeight(int width,int availableHeight){
        appliedWidth=width;
        if(gridColumns==8&&flowFitHeight>0){
            int fit=(int)Math.floor(availableHeight*(double)flowWidth/flowFitHeight);
            if(fit<width&&fit>=width*.90)appliedWidth=fit;
        }
        return (int)Math.ceil(appliedWidth*(double)flowHeight/flowWidth);
    }
    @Override protected void onMeasure(int widthSpec,int heightSpec) {
        int width=MeasureSpec.getSize(widthSpec);
        if(usesFlow()){
            int height=MeasureSpec.getSize(heightSpec);
            int desired=fitFlowHeight(width,height);
            offsetY=fill&&!preview&&MeasureSpec.getMode(heightSpec)==MeasureSpec.EXACTLY?HubGridMetrics.centerOffset(height,desired):0;
            float scale=appliedWidth/flowWidth;
            for(NativeHubTile tile:tiles.values()){
                android.graphics.RectF f=tile.flowFrame;
                int w=f==null?0:Math.round(f.right*scale)-Math.round(f.left*scale);
                int h=f==null?0:Math.round(f.bottom*scale)-Math.round(f.top*scale);
                tile.layoutScale(scale/getResources().getDisplayMetrics().density);
                tile.measure(MeasureSpec.makeMeasureSpec(w,MeasureSpec.EXACTLY),MeasureSpec.makeMeasureSpec(h,MeasureSpec.EXACTLY));
            }
            setMeasuredDimension(width,resolveSize(desired,heightSpec));
            return;
        }
        int rows=gridRows;if(preview){rows=1;for(NativeHubTile tile:tiles.values())rows=Math.max(rows,tile.row+tile.rows);}
        int available=MeasureSpec.getMode(heightSpec)==MeasureSpec.UNSPECIFIED?Math.max(width*rows/gridColumns,rows):MeasureSpec.getSize(heightSpec);
        HubGridMetrics metrics=new HubGridMetrics(width,available,gridColumns,rows,design.gap,fill&&!editable&&!preview?dp(AdaptiveLayout.TOUCH_TARGET_DP):0);gap=metrics.gap;stepX=stepY=metrics.step;offsetX=metrics.left;offsetY=fill&&!preview&&MeasureSpec.getMode(heightSpec)==MeasureSpec.EXACTLY?metrics.top:0;
        for(NativeHubTile tile:tiles.values()){tile.layoutScale(metrics.cell/(HubGridMetrics.UNIT*getResources().getDisplayMetrics().density));tile.measure(MeasureSpec.makeMeasureSpec(metrics.tileWidth(tile.columns,tile.rows),MeasureSpec.EXACTLY),MeasureSpec.makeMeasureSpec(metrics.tileHeight(tile.columns,tile.rows),MeasureSpec.EXACTLY));}
        setMeasuredDimension(width,resolveSize(metrics.height,heightSpec));
    }
    @Override protected void onLayout(boolean changed,int l,int t,int r,int b) {
        if(usesFlow()){
            float scale=appliedWidth/flowWidth;int left=(r-l-appliedWidth)/2;
            for(NativeHubTile tile:tiles.values()){
                android.graphics.RectF f=tile.flowFrame;
                if(f!=null)tile.layout(left+Math.round(f.left*scale),offsetY+Math.round(f.top*scale),left+Math.round(f.right*scale),offsetY+Math.round(f.bottom*scale));
            }
            return;
        }
        for(NativeHubTile tile:tiles.values()){int x=offsetX+tile.column*stepX+(tile.columns*stepX-gap-tile.getMeasuredWidth())/2,y=offsetY+tile.row*stepY+(tile.rows*stepY-gap-tile.getMeasuredHeight())/2;tile.layout(x,y,x+tile.getMeasuredWidth(),y+tile.getMeasuredHeight());}
    }
    @Override protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);if(!editable)return;
        gridPaint.setStyle(Paint.Style.STROKE);gridPaint.setStrokeWidth(dp(1));gridPaint.setColor(dark?0xff353e50:0xffdce2ed);
        for(int y=0;y<(preview?Math.max(1,(getHeight()+gap)/Math.max(1,stepY)):gridRows);y++)for(int x=0;x<gridColumns;x++){if((occupiedCells&(1<<(y*gridColumns+x)))!=0)continue;canvas.drawRoundRect(offsetX+x*stepX+dp(1),offsetY+y*stepY+dp(1),offsetX+(x+1)*stepX-gap-dp(1),offsetY+(y+1)*stepY-gap-dp(1),dp(14),dp(14),gridPaint);}
    }
    @Override public void requestDisallowInterceptTouchEvent(boolean disallow){
        if(disallow)paging=false;
        super.requestDisallowInterceptTouchEvent(disallow);
    }
    void cancelTileTouch(NativeHubTile tile){
        if(touchedTile==tile)cancelBoardTouch();
    }
    private void cancelBoardTouch(){
        if(!touchInProgress)return;
        long now=android.os.SystemClock.uptimeMillis();
        MotionEvent cancel=MotionEvent.obtain(now,now,MotionEvent.ACTION_CANCEL,0,0,0);
        try{dispatchTouchEvent(cancel);}finally{cancel.recycle();}
    }
    @Override protected void onSizeChanged(int width,int height,int oldWidth,int oldHeight){
        super.onSizeChanged(width,height,oldWidth,oldHeight);
        cancelBoardTouch();
    }
    @Override public boolean dispatchTouchEvent(MotionEvent event){
        int phase=event.getActionMasked();
        if(phase==MotionEvent.ACTION_DOWN){
            touchInProgress=true;
            touchedTile=null;
            for(int i=getChildCount()-1;i>=0;i--){
                NativeHubTile tile=(NativeHubTile)getChildAt(i);
                if(event.getX()>=tile.getLeft()&&event.getX()<tile.getRight()&&event.getY()>=tile.getTop()&&event.getY()<tile.getBottom()){touchedTile=tile;break;}
            }
            paging=event.getPointerCount()==1;
            if(event.getPointerCount()==1)for(NativeHubTile tile:tiles.values())if(tile!=touchedTile)tile.lookAtBoardPoint(event.getX(),event.getY());
        }else if(!touchInProgress)return false;
        if(phase==MotionEvent.ACTION_POINTER_DOWN){
            cancelBoardTouch();
            return true;
        }
        if(phase==MotionEvent.ACTION_CANCEL)paging=false;
        if(phase==MotionEvent.ACTION_CANCEL||phase==MotionEvent.ACTION_UP){touchInProgress=false;touchedTile=null;}
        return super.dispatchTouchEvent(event);
    }
    @Override public boolean onInterceptTouchEvent(android.view.MotionEvent event){
        if(editable||pageCount<2)return super.onInterceptTouchEvent(event);
        if(event.getActionMasked()==android.view.MotionEvent.ACTION_POINTER_DOWN||event.getActionMasked()==android.view.MotionEvent.ACTION_CANCEL)paging=false;
        if(event.getActionMasked()==android.view.MotionEvent.ACTION_DOWN){paging=event.getPointerCount()==1;touchX=event.getX();touchY=event.getY();}
        float dx=event.getX()-touchX;
        if(paging&&event.getActionMasked()==MotionEvent.ACTION_MOVE&&Math.abs(dx)>dp(40)&&Math.abs(dx)>Math.abs(event.getY()-touchY)*1.6f&&canTurn(dx<0?1:-1))return true;
        return super.onInterceptTouchEvent(event);
    }
    @Override public boolean onTouchEvent(android.view.MotionEvent event){
        if(editable||pageCount<2)return super.onTouchEvent(event);
        if(event.getActionMasked()==android.view.MotionEvent.ACTION_POINTER_DOWN||event.getActionMasked()==android.view.MotionEvent.ACTION_CANCEL)paging=false;
        if(event.getActionMasked()==android.view.MotionEvent.ACTION_DOWN){paging=event.getPointerCount()==1;touchX=event.getX();touchY=event.getY();return true;}
        if(event.getActionMasked()==MotionEvent.ACTION_UP){
            float dx=event.getX()-touchX;
            if(paging&&Math.abs(dx)>dp(56)&&Math.abs(dx)>Math.abs(event.getY()-touchY)*1.6f)turn(dx<0?1:-1);
            paging=false;
            return true;
        }
        return true;
    }
    private boolean canTurn(int direction){
        return !editable&&!reorderAction.isEmpty()&&pageIndex+direction>=0&&pageIndex+direction<pageCount;
    }
    private boolean turn(int direction){
        if(!canTurn(direction))return false;
        try{action.accept(reorderAction,new JSONObject().put("page",direction));return true;}
        catch(org.json.JSONException ignored){return false;}
    }
    boolean pageKey(KeyEvent event,boolean verticallyScrollable){
        int key=event.getKeyCode();
        if(key!=KeyEvent.KEYCODE_PAGE_UP&&key!=KeyEvent.KEYCODE_PAGE_DOWN)return false;
        if(!event.hasModifiers(KeyEvent.META_CTRL_ON)&&(!event.hasNoModifiers()||verticallyScrollable))return false;
        int direction=key==KeyEvent.KEYCODE_PAGE_DOWN?1:-1;
        if(editable||reorderAction.isEmpty()||pageCount<2)return false;
        if(event.getAction()==KeyEvent.ACTION_DOWN&&event.getRepeatCount()==0)turn(direction);
        return true;
    }
    @Override public void onInitializeAccessibilityNodeInfo(AccessibilityNodeInfo info){
        super.onInitializeAccessibilityNodeInfo(info);
        boolean previous=canTurn(-1),next=canTurn(1);
        if(!previous&&!next)return;
        info.setScrollable(true);
        if(previous)info.addAction(AccessibilityNodeInfo.AccessibilityAction.ACTION_SCROLL_BACKWARD);
        if(next)info.addAction(AccessibilityNodeInfo.AccessibilityAction.ACTION_SCROLL_FORWARD);
        if(android.os.Build.VERSION.SDK_INT>=29){
            if(previous)info.addAction(AccessibilityNodeInfo.AccessibilityAction.ACTION_PAGE_LEFT);
            if(next)info.addAction(AccessibilityNodeInfo.AccessibilityAction.ACTION_PAGE_RIGHT);
        }
    }
    @Override public boolean performAccessibilityAction(int code,android.os.Bundle args){
        if(code==AccessibilityNodeInfo.ACTION_SCROLL_FORWARD||code==android.R.id.accessibilityActionPageRight)return turn(1);
        if(code==AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD||code==android.R.id.accessibilityActionPageLeft)return turn(-1);
        return super.performAccessibilityAction(code,args);
    }
    @Override public boolean performClick(){super.performClick();return true;}
}
