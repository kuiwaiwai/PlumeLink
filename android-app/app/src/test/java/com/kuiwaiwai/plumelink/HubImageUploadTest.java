package com.kuiwaiwai.plumelink;

import org.junit.Test;
import static org.junit.Assert.*;

public class HubImageUploadTest {
    private static String id(byte[] bytes)throws Exception {StringBuilder result=new StringBuilder();for(byte value:java.security.MessageDigest.getInstance("SHA-256").digest(bytes))result.append(String.format(java.util.Locale.ROOT,"%02x",value&255));return result.toString();}
    @Test public void commitsOnlyExactSizeAndHashAndPreservesChunkOrder()throws Exception {
        java.nio.file.Path directory=java.nio.file.Files.createTempDirectory("hub-image-upload-");HubImageUpload uploads=new HubImageUpload();byte[] bytes=new byte[700000];for(int i=0;i<bytes.length;i++)bytes[i]=(byte)(i%251);
        String token=uploads.begin(directory.toFile(),id(bytes),bytes.length);assertFalse(token.isEmpty());
        for(int start=0;start<bytes.length;start+=256*1024)assertTrue(uploads.append(token,java.util.Base64.getEncoder().encodeToString(java.util.Arrays.copyOfRange(bytes,start,Math.min(bytes.length,start+256*1024)))));
        HubImageUpload.Completed complete=uploads.finish(token);assertNotNull(complete);assertArrayEquals(bytes,java.nio.file.Files.readAllBytes(complete.file().toPath()));assertEquals(id(bytes),complete.id());assertTrue(complete.file().delete());assertNull(uploads.finish(token));assertTrue(directory.toFile().delete());
    }
    @Test public void cancelsTruncationOverflowWrongHashAndInvalidChunks()throws Exception {
        java.nio.file.Path directory=java.nio.file.Files.createTempDirectory("hub-image-upload-");HubImageUpload uploads=new HubImageUpload();byte[] bytes={1,2,3};String expected=id(bytes);
        String token=uploads.begin(directory.toFile(),expected,3);assertTrue(uploads.append(token,"AQI="));assertNull(uploads.finish(token));
        token=uploads.begin(directory.toFile(),expected,2);assertFalse(uploads.append(token,"AQID"));assertNull(uploads.finish(token));
        token=uploads.begin(directory.toFile(),expected,3);assertFalse(uploads.append(token,"bad%"));
        token=uploads.begin(directory.toFile(),"a".repeat(64),3);assertTrue(uploads.append(token,"AQID"));assertNull(uploads.finish(token));
        token=uploads.begin(directory.toFile(),expected,3);uploads.cancel(token);assertFalse(uploads.append(token,"AQID"));assertEquals(0,directory.toFile().list().length);assertTrue(directory.toFile().delete());
    }
    @Test public void boundsConcurrentUploadsAndKeepsSessionsIndependent()throws Exception {
        java.nio.file.Path directory=java.nio.file.Files.createTempDirectory("hub-image-upload-");HubImageUpload uploads=new HubImageUpload();String id=id(new byte[]{1});
        assertEquals("",uploads.begin(directory.toFile(),"../path",1));assertEquals("",uploads.begin(directory.toFile(),id,7*1024*1024/2+1));
        String first=uploads.begin(directory.toFile(),id,1),second=uploads.begin(directory.toFile(),id,1);assertNotEquals(first,second);assertEquals("",uploads.begin(directory.toFile(),id,1));uploads.cancel(first);assertTrue(uploads.append(second,"AQ=="));HubImageUpload.Completed completed=uploads.finish(second);assertNotNull(completed);assertTrue(completed.file().delete());assertTrue(directory.toFile().delete());
    }
}
