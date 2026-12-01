package com.kuiwaiwai.plumelink;

import android.content.Context;
import java.io.File;
import java.io.FileInputStream;
import java.io.RandomAccessFile;
import java.security.MessageDigest;

final class HubAssetExport {
    private static File file(Context context,String kind,String id){if(id==null||!id.matches("[a-f0-9]{64}")||!"image".equals(kind)&&!"pet".equals(kind))return null;return new File(new File(context.getCacheDir(),kind.equals("image")?"hub-images":"hub-pets"),id+".bin");}
    private static int maximum(String kind){return "image".equals(kind)?7*1024*1024/2:20*1024*1024;}
    static String info(Context context,String kind,String id){
        File file=file(context,kind,id);if(file==null||!file.isFile()||file.length()<=0||file.length()>maximum(kind))return "";
        try(FileInputStream input=new FileInputStream(file)){MessageDigest digest=MessageDigest.getInstance("SHA-256");byte[] buffer=new byte[64*1024];int count;while((count=input.read(buffer))!=-1)digest.update(buffer,0,count);StringBuilder hash=new StringBuilder(64);for(byte value:digest.digest())hash.append(String.format(java.util.Locale.ROOT,"%02x",value&255));if(!id.contentEquals(hash))return "";return new org.json.JSONObject().put("size",file.length()).toString();}catch(Exception ignored){return "";}
    }
    static String chunk(Context context,String kind,String id,int offset,int length){
        File file=file(context,kind,id);if(file==null||offset<0||length<=0||length>256*1024||file.length()>maximum(kind)||offset>file.length()-length)return "";
        try(RandomAccessFile input=new RandomAccessFile(file,"r")){input.seek(offset);byte[] buffer=new byte[length];input.readFully(buffer);return android.util.Base64.encodeToString(buffer,android.util.Base64.NO_WRAP);}catch(Exception ignored){return "";}
    }
    private HubAssetExport(){}
}
