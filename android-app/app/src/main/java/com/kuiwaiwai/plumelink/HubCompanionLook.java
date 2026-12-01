package com.kuiwaiwai.plumelink;

final class HubCompanionLook {
    static float coordinate(float board,float tile,float scale){return (board-tile)/Math.max(.0001f,scale);}
    static float angle(float x,float y,float centerX,float centerY){return (float)Math.atan2(x-centerX,-(y-centerY));}
}
