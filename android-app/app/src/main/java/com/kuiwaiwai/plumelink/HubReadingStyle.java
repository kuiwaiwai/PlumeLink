package com.kuiwaiwai.plumelink;

import java.util.Iterator;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

final class HubReadingStyle {
    private final JSONObject fields;
    private final boolean timer;

    HubReadingStyle(JSONObject card, boolean timer) throws JSONException {
        this.timer = timer;
        JSONObject fixed = new JSONObject();
        for (Iterator<String> keys = card.keys(); keys.hasNext();) {
            String key = keys.next();
            if (!isReading(key)) fixed.put(key, card.get(key));
        }
        // Keep a detached copy because a caller may update its options in place.
        fields = new JSONObject(fixed.toString());
    }

    boolean matches(JSONObject card) {
        int count = 0;
        for (Iterator<String> keys = card.keys(); keys.hasNext();) {
            String key = keys.next();
            if (isReading(key)) continue;
            if (!same(fields.opt(key), card.opt(key))) return false;
            count++;
        }
        return count == fields.length();
    }

    private boolean isReading(String key) {
        return key.equals("detail") || key.equals("accessibilityLabel")
                || (timer ? key.equals("timer") : key.equals("history") || key.equals("value"));
    }

    private static boolean same(Object a, Object b) {
        if (a == b) return true;
        if (a == null || b == null) return false;
        if (a instanceof JSONObject left && b instanceof JSONObject right) {
            if (left.length() != right.length()) return false;
            for (Iterator<String> keys = left.keys(); keys.hasNext();) {
                String key = keys.next();
                if (!same(left.opt(key), right.opt(key))) return false;
            }
            return true;
        }
        if (a instanceof JSONArray left && b instanceof JSONArray right) {
            if (left.length() != right.length()) return false;
            for (int i = 0; i < left.length(); i++)
                if (!same(left.opt(i), right.opt(i))) return false;
            return true;
        }
        if (a instanceof Number left && b instanceof Number right && a.getClass() != b.getClass())
            return Double.compare(left.doubleValue(), right.doubleValue()) == 0;
        return a.equals(b);
    }
}
