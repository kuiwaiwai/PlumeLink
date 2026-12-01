package com.kuiwaiwai.plumelink;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;
import static org.junit.Assert.*;

public class HubReadingStyleTest {
    @Test public void comparesNestedStyleAndIgnoresOnlyLiveMetricFields() throws Exception {
        JSONObject options = new JSONObject().put("weight", 500).put("order", new JSONArray("[1,2]"));
        JSONObject card = new JSONObject().put("options", options).put("status", "metric")
                .put("detail", "50").put("value", 50).put("history", new JSONArray("[49,50]"));
        HubReadingStyle original = new HubReadingStyle(card, false);
        card.put("value", 52).put("detail", "52").put("accessibilityLabel", "CPU 52%").remove("history");
        assertTrue(original.matches(card));
        options.getJSONArray("order").put(0, 2);
        assertFalse(original.matches(card));
        options.getJSONArray("order").put(0, 1);
        options.put("weight", 500.0);
        assertTrue(original.matches(card));
        options.remove("weight");
        options.put("size", JSONObject.NULL);
        assertFalse(original.matches(card));
        options.remove("size");
        options.put("weight", 500);
        card.put("warning", true);
        assertFalse(original.matches(card));
    }

    @Test public void timerKeepsControlIdentitySeparateFromItsLiveRemainingTime() throws Exception {
        JSONObject button = new JSONObject().put("actionId", "start");
        JSONObject card = new JSONObject().put("status", "timer").put("timer", new JSONObject())
                .put("children", new JSONArray().put(button));
        HubReadingStyle original = new HubReadingStyle(card, true);
        card.getJSONObject("timer").put("remaining", 1000);
        assertTrue(original.matches(card));
        button.put("actionId", "pause");
        assertFalse(original.matches(card));
        button.put("actionId", "start");
        card.remove("children");
        assertFalse(original.matches(card));
    }
}
