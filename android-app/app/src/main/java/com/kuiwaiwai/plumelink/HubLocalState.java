package com.kuiwaiwai.plumelink;

import java.util.Iterator;
import org.json.JSONObject;

final class HubLocalState {
    private static final int MAX_LENGTH = 3 * 1024 * 1024;
    private static final int MAX_DURATION = 180 * 60 * 1000;

    private HubLocalState() {}

    static boolean valid(String value) {
        if (value == null || value.length() > MAX_LENGTH) return false;
        try {
            JSONObject state = new JSONObject(value);
            JSONObject done = state.getJSONObject("done");
            JSONObject timers = state.getJSONObject("timers");
            if (state.length() != 2 || done.length() > 32768 || timers.length() > 2048) return false;
            for (Iterator<String> keys = done.keys(); keys.hasNext();) {
                String key = keys.next();
                if (key.isEmpty() || key.length() > 512 || !(done.get(key) instanceof Boolean)) return false;
            }
            for (Iterator<String> keys = timers.keys(); keys.hasNext();) {
                String key = keys.next();
                if (key.isEmpty() || key.length() > 128) return false;
                JSONObject timer = timers.getJSONObject(key);
                if (timer.length() != 4 || !(timer.get("rest") instanceof Boolean)
                        || !inRange(timer.get("total"), 1, MAX_DURATION)
                        || !inRange(timer.get("remaining"), 0, MAX_DURATION)
                        || !inRange(timer.get("end"), 0, 9007199254740991L)) return false;
            }
            return true;
        } catch (org.json.JSONException ignored) {
            return false;
        }
    }

    private static boolean inRange(Object value, long min, long max) {
        if (!(value instanceof Number)) return false;
        double number = ((Number) value).doubleValue();
        return number >= min && number <= max;
    }
}
