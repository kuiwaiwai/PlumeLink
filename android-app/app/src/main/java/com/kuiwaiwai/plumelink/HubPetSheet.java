package com.kuiwaiwai.plumelink;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import android.util.LruCache;
import java.lang.ref.WeakReference;
import java.io.File;
import java.nio.file.Files;
import java.util.Arrays;
import java.util.Comparator;
import java.util.WeakHashMap;
import java.security.MessageDigest;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

final class HubPetSheet {
    interface Listener { void sheetReady(String key, Bitmap bitmap); default void assetAvailable(String id) {} }
    private static final int MAX_BYTES = 20 * 1024 * 1024;
    private static final WeakHashMap<Listener, Boolean> LISTENERS = new WeakHashMap<>();
    static void listen(Listener listener) { LISTENERS.put(listener, true); }
    static void unlisten(Listener listener) { LISTENERS.remove(listener); }
    private static final Handler MAIN = new Handler(Looper.getMainLooper());
    private static final LruCache<String, Bitmap> CACHE = new LruCache<>(32 * 1024 * 1024) {
        @Override protected int sizeOf(String key, Bitmap value) { return value.getAllocationByteCount(); }
    };
    private static final ThreadPoolExecutor WORKER = new ThreadPoolExecutor(1, 1, 30, TimeUnit.SECONDS,
        new ArrayBlockingQueue<>(32), new ThreadPoolExecutor.AbortPolicy());
    static { WORKER.allowCoreThreadTimeOut(true); }

    static void load(Context context, String source, Listener listener) {
        WeakReference<Listener> target = new WeakReference<>(listener);
        try {
            WORKER.execute(() -> {
                Bitmap bitmap = null;
                try {
                    byte[] hash = MessageDigest.getInstance("SHA-256").digest(source.getBytes(java.nio.charset.StandardCharsets.US_ASCII));
                    String key = Base64.encodeToString(hash, Base64.NO_WRAP);
                    bitmap = CACHE.get(key);
                    if (bitmap == null) {
                        if (source.startsWith("asset:")) {
                            String id = source.substring(6);
                            File file = assetFile(context, id);
                            if (file != null && file.isFile() && file.length() <= MAX_BYTES) {
                                byte[] bytes = Files.readAllBytes(file.toPath());
                                if (id.equals(hash(bytes))) bitmap = decodeBytes(bytes);
                                if (bitmap == null) file.delete();
                            }
                        } else bitmap = decode(source);
                        if (bitmap != null) CACHE.put(key, bitmap);
                    }
                } catch (Exception | OutOfMemoryError ignored) {}
                Bitmap result = bitmap;
                MAIN.post(() -> { Listener current = target.get(); if (current != null) current.sheetReady(source, result); });
            });
        } catch (java.util.concurrent.RejectedExecutionException ignored) {
            listener.sheetReady(source, null);
        }
    }

    private static File assetFile(Context context, String id) {
        return id != null && id.matches("[a-f0-9]{64}") ? new File(new File(context.getCacheDir(), "hub-pets"), id + ".bin") : null;
    }
    static boolean has(Context context, String id) {
        File file = assetFile(context, id);
        return file != null && file.isFile() && file.length() > 0 && file.length() <= MAX_BYTES;
    }
    private static String hash(byte[] bytes) throws Exception {
        byte[] digest = MessageDigest.getInstance("SHA-256").digest(bytes);
        StringBuilder result = new StringBuilder(64);
        for (byte value : digest) result.append(String.format(java.util.Locale.ROOT, "%02x", value & 255));
        return result.toString();
    }
    static void put(Context context, String id, String encoded) {
        File target = assetFile(context, id);
        if (target == null || encoded == null || encoded.length() > ((MAX_BYTES + 2) / 3) * 4) return;
        try { WORKER.execute(() -> {
            File temporary = null;
            try {
                byte[] bytes = Base64.decode(encoded, Base64.NO_WRAP);
                if (bytes.length > MAX_BYTES || !id.equals(hash(bytes))) return;
                BitmapFactory.Options bounds = new BitmapFactory.Options();
                bounds.inJustDecodeBounds = true;
                BitmapFactory.decodeByteArray(bytes, 0, bytes.length, bounds);
                if (rows(bounds.outWidth, bounds.outHeight) == 0) return;
                File directory = target.getParentFile();
                if (!directory.isDirectory() && !directory.mkdirs()) return;
                File[] saved = directory.listFiles();
                long total = 0;
                if (saved != null) {
                    Arrays.sort(saved, Comparator.comparingLong(File::lastModified));
                    for (File file : saved) total += file.length();
                    for (File file : saved) {
                        if (total + bytes.length <= 256L * 1024 * 1024) break;
                        long size = file.length(); if (file.delete()) total -= size;
                    }
                }
                temporary = File.createTempFile("pet-", ".tmp", directory);
                Files.write(temporary.toPath(), bytes);
                Files.move(temporary.toPath(), target.toPath(), java.nio.file.StandardCopyOption.REPLACE_EXISTING);
                MAIN.post(() -> {
                    for (Listener listener : new java.util.ArrayList<>(LISTENERS.keySet()))
                        if (listener != null) listener.assetAvailable(id);
                });
            } catch (Exception | OutOfMemoryError ignored) {}
            finally { if (temporary != null) temporary.delete(); }
        }); } catch (java.util.concurrent.RejectedExecutionException ignored) {}
    }

    static int rows(int width, int height) {
        if (width < 384 || width > 1536 || width % 192 != 0) return 0;
        if ((long) height * 1536 == (long) width * 1872) return 9;
        if ((long) height * 1536 == (long) width * 2288) return 11;
        return 0;
    }

    static Bitmap decode(String source) {
        if (source == null || source.length() > 90000
            || !(source.startsWith("data:image/png;base64,") || source.startsWith("data:image/webp;base64,"))) return null;
        try {
            byte[] bytes = Base64.decode(source.substring(source.indexOf(',') + 1), Base64.NO_WRAP);
            if (bytes.length > 67500) return null;
            return decodeBytes(bytes);
        } catch (Exception | OutOfMemoryError ignored) { return null; }
    }
    static Bitmap decodeBytes(byte[] bytes) {
        if (bytes.length > MAX_BYTES) return null;
        try {
            BitmapFactory.Options options = new BitmapFactory.Options();
            options.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(bytes, 0, bytes.length, options);
            if (rows(options.outWidth, options.outHeight) == 0) return null;
            options.inJustDecodeBounds = false;
            options.inSampleSize = 1;
            options.inScaled = false;
            options.inPreferredConfig = Bitmap.Config.ARGB_8888;
            return BitmapFactory.decodeByteArray(bytes, 0, bytes.length, options);
        } catch (Exception | OutOfMemoryError ignored) { return null; }
    }
    private HubPetSheet() {}
}
