package com.kuiwaiwai.plumelink;

import java.io.File;
import java.io.FileOutputStream;
import java.security.MessageDigest;
import java.util.HashMap;
import java.util.Map;

final class HubImageUpload {
    record Completed(String id,File file){}
    private static final int MAX_BYTES=7*1024*1024/2,CHUNK=256*1024;
    private static final class Upload {
        final String id;final File file;final FileOutputStream output;final MessageDigest digest;final int expected;int written;long touched;
        Upload(String id,File file,int expected)throws Exception{this.id=id;this.file=file;this.expected=expected;output=new FileOutputStream(file);digest=MessageDigest.getInstance("SHA-256");touched=System.nanoTime();}
    }
    private final Map<String,Upload> uploads=new HashMap<>();
    synchronized String begin(File directory,String id,int bytes){
        if(id==null||!id.matches("[a-f0-9]{64}")||bytes<=0||bytes>MAX_BYTES)return "";
        for(String key:new java.util.ArrayList<>(uploads.keySet()))if(System.nanoTime()-uploads.get(key).touched>60_000_000_000L)cancel(key);
        if(uploads.size()>=2)return "";
        File temporary=null;
        try{
            if(!directory.isDirectory()&&!directory.mkdirs())return "";
            File[] files=directory.listFiles();if(files!=null)for(File file:files)if(file.getName().startsWith("hub-upload-")&&file.getName().endsWith(".tmp")&&uploads.values().stream().noneMatch(upload->upload.file.equals(file)))file.delete();
            temporary=File.createTempFile("hub-upload-",".tmp",directory);String token=java.util.UUID.randomUUID().toString().replace("-","");uploads.put(token,new Upload(id,temporary,bytes));return token;
        }catch(Exception error){if(temporary!=null)temporary.delete();return "";}
    }
    synchronized boolean append(String token,String encoded){
        Upload upload=uploads.get(token);if(upload==null)return false;
        try{if(encoded==null||encoded.length()>((CHUNK+2)/3)*4)throw new java.io.IOException();byte[] bytes=java.util.Base64.getDecoder().decode(encoded);if(bytes.length==0||bytes.length>CHUNK||upload.written>upload.expected-bytes.length)throw new java.io.IOException();upload.output.write(bytes);upload.digest.update(bytes);upload.written+=bytes.length;upload.touched=System.nanoTime();return true;}catch(Exception error){cancel(token);return false;}
    }
    synchronized Completed finish(String token){
        Upload upload=uploads.remove(token);if(upload==null)return null;
        try{upload.output.close();StringBuilder id=new StringBuilder(64);for(byte value:upload.digest.digest())id.append(String.format(java.util.Locale.ROOT,"%02x",value&255));if(upload.written==upload.expected&&upload.id.contentEquals(id))return new Completed(upload.id,upload.file);}catch(Exception ignored){}
        upload.file.delete();return null;
    }
    synchronized void cancel(String token){Upload upload=uploads.remove(token);if(upload!=null){try{upload.output.close();}catch(Exception ignored){}upload.file.delete();}}
}
