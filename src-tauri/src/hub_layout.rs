use crate::protocol::Command;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::{
    collections::{HashMap, HashSet},
    io::{Read, Write},
    path::PathBuf,
    sync::{Arc, LazyLock, Mutex},
};

static STYLE_KINDS: LazyLock<HashMap<String, String>> = LazyLock::new(|| {
    let catalog: Value = serde_json::from_str(include_str!("../../shared/hub/catalog.json"))
        .expect("invalid HuB component catalog");
    catalog["styles"]
        .as_array()
        .expect("missing HuB styles")
        .iter()
        .map(|style| {
            (
                style["id"]
                    .as_str()
                    .expect("missing HuB style ID")
                    .to_owned(),
                style["kind"]
                    .as_str()
                    .expect("missing HuB style kind")
                    .to_owned(),
            )
        })
        .collect()
});
fn style_kind(id: &str) -> Option<&'static str> {
    STYLE_KINDS.get(id).map(String::as_str)
}

pub const MAX_BYTES: usize = 1_024_000;
#[derive(Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Plan {
    pub id: String,
    pub name: String,
    pub document: Value,
}
#[derive(Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Library {
    pub version: u8,
    pub revision: u64,
    pub plans: Vec<Plan>,
    #[serde(default,skip_serializing_if="Option::is_none")]
    pub sync: Option<SyncState>,
}
#[derive(Clone, Serialize, Deserialize, PartialEq, Eq, Debug)]
#[serde(rename_all="camelCase",deny_unknown_fields)]
pub struct SyncState {pub epoch:String,pub full_revision:u64,pub updated:Vec<String>}
fn sync_epoch()->String{
    static NEXT:std::sync::atomic::AtomicU64=std::sync::atomic::AtomicU64::new(0);
    hex::encode(Sha256::digest(format!("{:?}:{}:{}",std::time::SystemTime::now(),std::process::id(),NEXT.fetch_add(1,std::sync::atomic::Ordering::Relaxed))))[..16].into()
}
impl Default for Library {
    fn default() -> Self {
        Self {
            version: 1,
            revision: 0,
            plans: Vec::new(),
            sync:None,
        }
    }
}
#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct SavedLibrary {
    workspace: Library,
    published: Library,
}

pub struct Store {
    pub pet_assets: crate::pet_assets::Store,
    pub image_assets: crate::image_assets::Store,
    epoch:String,
    pub exchange:crate::hub_exchange::Shared,
    pub asset_leases:HashSet<crate::hub_exchange::AssetKey>,
    data: Library,
    published: Option<Library>,
    path: Option<PathBuf>,
    error: Option<String>,
}
pub type Shared = Arc<Mutex<Store>>;
fn id(value: &str) -> bool {
    value.len() == 16
        && value
            .bytes()
            .all(|c| c.is_ascii_digit() || (b'a'..=b'f').contains(&c))
}
fn plan_id(value: &str) -> bool {
    matches!(value.len(), 16 | 32)
        && value.bytes().all(|c| c.is_ascii_digit() || (b'a'..=b'f').contains(&c))
}
fn title(value: &str) -> bool {
    !value.trim().is_empty()
        && value.encode_utf16().count() <= 48
        && !value.chars().any(|c| c < ' ' || c == '\u{7f}')
}
fn shape(size: &str) -> Option<(u64, u64)> {
    let bytes = size.as_bytes();
    if bytes.len() == 3
        && bytes[1] == b'x'
        && (b'1'..=b'8').contains(&bytes[0])
        && (b'1'..=b'8').contains(&bytes[2])
    {
        let w = u64::from(bytes[0] - b'0');
        let h = u64::from(bytes[2] - b'0');
        return (w <= 4 || h <= 4).then_some((w, h));
    }
    None
}
fn legacy_shape(size: &str) -> Option<(u64, u64)> {
    match size {
        "1x2" => Some((1, 2)),
        "2x1" => Some((2, 1)),
        "2x2" => Some((2, 2)),
        "2x3" => Some((2, 3)),
        "3x2" => Some((3, 2)),
        _ => None,
    }
}
fn allowed(kind: &str, size: &str, modern: bool, current: bool) -> bool {
    if current {
        return shape(size).is_some_and(|(w, h)| match kind {
            "image" => current,
            "metric" => true,
            "calendar" | "dpad" => w >= 3 && h >= 3,
            "text" | "system" | "pet" | "countdown" => w >= 2 && h >= 2,
            "launcher" => w * h >= 4,
            "media" | "volume" | "clock" | "action" | "connection" | "timer" => w * h >= 2,
            _ => false,
        });
    }
    if modern {
        return shape(size).is_some_and(|(w, h)| match kind {
            "image" => current,
            "metric" => true,
            "text" => w >= 2 && h >= 2,
            "media" | "volume" => w * h >= 4,
            "clock" | "action" => w * h >= 2,
            _ => false,
        });
    }
    if legacy_shape(size).is_none() {
        return false;
    }

    match kind {
        "image" => current,
            "metric" => true,
        "media" | "volume" => matches!(size, "2x1" | "2x2"),
        "clock" => matches!(size, "2x1" | "2x2"),
        "action" => matches!(size, "1x2" | "2x1" | "2x2"),
        "text" => matches!(size, "2x2" | "2x3" | "3x2"),
        _ => false,
    }
}
fn keys(value: &Value, fields: &[&str]) -> bool {
    value.as_object().is_some_and(|object| {
        object.len() == fields.len() && object.keys().all(|key| fields.contains(&key.as_str()))
    })
}
fn one(value: &Value, key: &str, choices: &[&str]) -> bool {
    value[key].as_str().is_some_and(|s| choices.contains(&s))
}
fn valid_icon(value: &str) -> bool {
    static ICONS: LazyLock<HashSet<String>> = LazyLock::new(|| {
        serde_json::from_str::<HashMap<String, String>>(include_str!(
            "../../shared/hub/icon-catalog.json"
        ))
        .expect("invalid icon catalog")
        .into_keys()
        .collect()
    });
    ICONS.contains(value)
}
fn short_id(value: &Value) -> bool {
    value.as_str().is_some_and(|s| {
        !s.is_empty()
            && s.len() <= 24
            && s.bytes()
                .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == b'-')
    })
}
fn bounded_text(value: &Value, max: usize, empty: bool) -> bool {
    value.as_str().is_some_and(|s| {
        (empty || !s.trim().is_empty())
            && s.encode_utf16().count() <= max
            && !s.chars().any(|c| c < ' ' || c == '\u{7f}')
    })
}
fn calendar_date(value: &Value) -> bool {
    let Some(s) = value.as_str() else { return false; };
    if s.len() != 10 || !s.bytes().enumerate().all(|(i,c)| if i==4||i==7 {c==b'-'} else {c.is_ascii_digit()}) { return false; }
    let (Ok(y), Ok(m), Ok(d)) = (s[..4].parse::<u32>(), s[5..7].parse::<u32>(), s[8..].parse::<u32>()) else { return false; };
    let max = match m { 1|3|5|7|8|10|12 => 31, 4|6|9|11 => 30, 2 => if y%4==0 && (y%100!=0 || y%400==0) {29} else {28}, _ => 0 };
    (1900..=2199).contains(&y) && d >= 1 && d <= max
}
fn current_option(key: &str, value: &Value) -> Option<bool> {
    let array_items = |min, max, check: fn(&Value) -> bool| {
        value.as_array().is_some_and(|items| {
            items.len() >= min && items.len() <= max && items.iter().all(check) && {
                let ids: HashSet<_> = items
                    .iter()
                    .map(|v| v["id"].as_str().unwrap_or(""))
                    .collect();
                ids.len() == items.len()
            }
        })
    };
    Some(match key {
        "imageAsset" => value.as_str().is_some_and(crate::pet_assets::valid_id),
        "imageFit" => value.as_str().is_some_and(|s| ["cover","contain"].contains(&s)),
        "imageScale" => value.as_u64().is_some_and(|n| (25..=400).contains(&n)),
        "imageX" | "imageY" => value.as_i64().is_some_and(|n| (-100..=100).contains(&n)),
        "petAsset" => value.as_str().is_some_and(crate::pet_assets::valid_id),
        "petMotion" | "petWander" | "petFollow" | "petPixelated" => value.is_boolean(),
        "petScale" => value.as_u64().is_some_and(|n| (35..=100).contains(&n)),
        "petFps" => value.as_u64().is_some_and(|n| (4..=16).contains(&n)),
        "petState" => value.as_str().is_some_and(|s| ["auto","idle","running-right","running-left","waving","jumping","failed","waiting","running","review"].contains(&s)),
        "petInteraction" => value.as_str().is_some_and(|s| ["waving","jumping","random"].contains(&s)),
        "petSheet" => value.as_str().is_some_and(|s| s.len()<=90_000 && (s.starts_with("data:image/png;base64,") || s.starts_with("data:image/webp;base64,")) && s.split_once(',').is_some_and(|(_,data)| !data.is_empty() && data.bytes().all(|c| c.is_ascii_alphanumeric() || b"+/=".contains(&c)))),

        "mediaCoverShare" => value.as_u64().is_some_and(|n| (25..=66).contains(&n)),
        "mediaPosition" => value
            .as_str()
            .is_some_and(|s| ["auto", "overlay", "side"].contains(&s)),
        "mediaOrder" => value.as_array().is_some_and(|v| {
            v.len() == 3
                && ["title", "artist", "album"]
                    .iter()
                    .all(|s| v.iter().any(|a| a.as_str() == Some(s)))
        }),
        "mediaTitleLines" => value.as_u64().is_some_and(|n| n == 1 || n == 2),
        "mediaAlbum"
        | "showBorder"
        | "showKeyLabels"
        | "showKeyShortcuts"
        | "volumeShowValue"
        | "volumeShowMute"
        | "followBoardColors"
        | "clockShowDate"
        | "connectionShowRoute"
        | "connectionShowLatency"
        | "timerAutoBreak" => value.is_boolean(),
        "mediaTimeMode" => value
            .as_str()
            .is_some_and(|s| ["elapsed", "remaining"].contains(&s)),
        "mediaActivation" => value
            .as_str()
            .is_some_and(|s| ["tap", "double"].contains(&s)),
        "metricFields" => value.as_array().is_some_and(|v| {
            !v.is_empty()
                && v.len() <= 4
                && v.iter().all(|a| {
                    a.as_str().is_some_and(|s| {
                        [
                            "cpu",
                            "memory",
                            "memoryUsed",
                            "disk",
                            "diskFree",
                            "networkIn",
                            "networkOut",
                            "uptime",
                            "latency",
                        ]
                        .contains(&s)
                    })
                })
                && v.iter().collect::<HashSet<_>>().len() == v.len()
        }),
        "actionKeys" => array_items(2, 6, |v| {
            keys(
                v,
                &["id", "title", "icon", "activation", "confirm", "steps"],
            ) && short_id(&v["id"])
                && bounded_text(&v["title"], 32, false)
                && valid_icon(v["icon"].as_str().unwrap_or(""))
                && one(v, "activation", &["tap", "hold"])
                && v["confirm"].is_boolean()
                && valid_steps(&v["steps"], true)
        }),
        "launchItems" => array_items(1, 8, |v| {
            let mut fields = vec!["id", "title", "icon"];
            if v.get("application").is_some() {
                fields.push("application");
            }
            keys(v, &fields)
                && short_id(&v["id"])
                && bounded_text(&v["title"], 32, false)
                && valid_icon(v["icon"].as_str().unwrap_or(""))
                && v.get("application").is_none_or(|a| {
                    a.as_str().is_some_and(|s| {
                        s.len() == 32
                            && s.bytes()
                                .all(|c| c.is_ascii_digit() || (b'a'..=b'f').contains(&c))
                    })
                })
        }),
        "volumeLimit" => value.as_u64().is_some_and(|n| (20..=100).contains(&n)),
        "clockCaption" | "secondCity" => bounded_text(value, 32, true),
        "secondTimeZone" => value.as_str().is_some_and(|s| {
            [
                "local",
                "UTC",
                "Asia/Shanghai",
                "Asia/Taipei",
                "Asia/Tokyo",
                "Asia/Singapore",
                "Europe/London",
                "Europe/Berlin",
                "America/New_York",
                "America/Los_Angeles",
                "Australia/Sydney",
            ]
            .contains(&s)
        }),
        "checklist" => array_items(0, 12, |v| {
            keys(v, &["id", "text", "done"])
                && short_id(&v["id"])
                && bounded_text(&v["text"], 160, false)
                && v["done"].is_boolean()
        }),
        "connectionAction" => value
            .as_str()
            .is_some_and(|s| ["details", "switch", "reconnect"].contains(&s)),
        "countdownDate" => calendar_date(value),
        "calendarMonday" | "calendarAdjacent" | "calendarWeekends" | "countdownAnnual" | "countdownIncludeToday" => value.is_boolean(),
        "timerMinutes" => value.as_u64().is_some_and(|n| (1..=180).contains(&n)),
        "timerBreakMinutes" => value.as_u64().is_some_and(|n| (1..=60).contains(&n)),
        _ => return None,
    })
}
fn mask(value: &Value, columns: u64, rows: u64) -> Option<u32> {
    let (w, h) = shape(value["size"].as_str()?)?;
    let x = value["x"].as_u64()?;
    let y = value["y"].as_u64()?;
    if x > columns || y > rows || w > columns - x || h > rows - y {
        return None;
    }
    let mut result = 0;
    for row in y..y + h {
        for col in x..x + w {
            result |= 1 << (row * columns + col);
        }
    }
    Some(result)
}
fn widget_options(value: &Value, modern: bool, advanced: bool, current: bool) -> bool {
    let Some(fields) = value.as_object() else {
        return false;
    };
    fields.iter().all(|(key, value)| {
        if current {
            if let Some(valid) = current_option(key, value) {
                return valid;
            }
        }
        match key.as_str() {
            "mediaArtwork" | "mediaArtist" | "mediaSource" | "mediaTimeline" if advanced => {
                value.is_boolean()
            }
            "volumeStyle" if advanced => value
                .as_str()
                .is_some_and(|s| ["buttons", "slider"].contains(&s)),
            "variant" if modern => value.as_str().is_some_and(|id| {
                style_kind(id).is_some()
                    && (current
                        || serde_json::from_str::<Vec<String>>(include_str!(
                            "../../shared/hub/legacy-style-ids.json"
                        ))
                        .is_ok_and(|v| v.iter().any(|s| s == id)))
            }),
            "backgroundColor" | "accentColor" | "textColor" | "mutedColor" if modern => {
                value.as_str().is_some_and(|s| {
                    s.len() == 7
                        && s.starts_with('#')
                        && s[1..].bytes().all(|c| c.is_ascii_hexdigit())
                })
            }
            "cornerRadius" if modern => value.as_u64().is_some_and(|n| n <= 40),
            "padding" if modern => value.as_u64().is_some_and(|n| (4..=24).contains(&n)),
            "valueFontSize" if modern => value.as_u64().is_some_and(|n| (12..=96).contains(&n)),
            "titleFontSize" if modern => value.as_u64().is_some_and(|n| (10..=24).contains(&n)),
            "actionIconSize" if modern => value.as_u64().is_some_and(|n| (20..=64).contains(&n)),
            "chartHeight" if modern => value.as_u64().is_some_and(|n| (15..=65).contains(&n)),
            "chartStroke" if modern => value.as_u64().is_some_and(|n| (1..=4).contains(&n)),
            "chartFill" if modern => value.as_u64().is_some_and(|n| n <= 30),
            "fontWeight" if modern => value
                .as_u64()
                .is_some_and(|n| [300, 400, 500, 600, 700].contains(&n)),
            "fontFamily" if modern => value
                .as_str()
                .is_some_and(|s| ["system", "rounded", "serif", "mono"].contains(&s)),
            "controlLayout" if modern => value
                .as_str()
                .is_some_and(|s| ["auto", "row", "stack"].contains(&s)),
            "buttonShape" if modern => value
                .as_str()
                .is_some_and(|s| ["rounded", "pill", "square"].contains(&s)),
            "surface" => value
                .as_str()
                .is_some_and(|s| ["filled", "outline"].contains(&s) || modern && s == "bare"),
            "verticalAlign" => value
                .as_str()
                .is_some_and(|s| ["top", "center", "bottom"].contains(&s)),
            "unitSystem" => value
                .as_str()
                .is_some_and(|s| ["binary", "decimal"].contains(&s)),
            "networkUnit" => value
                .as_str()
                .is_some_and(|s| ["bytes", "bits"].contains(&s)),
            "hourCycle" => value
                .as_str()
                .is_some_and(|s| ["system", "12", "24"].contains(&s)),
            "timeZone" => value.as_str().is_some_and(|s| {
                [
                    "local",
                    "UTC",
                    "Asia/Shanghai",
                    "Asia/Taipei",
                    "Asia/Tokyo",
                    "Asia/Singapore",
                    "Europe/London",
                    "Europe/Berlin",
                    "America/New_York",
                    "America/Los_Angeles",
                    "Australia/Sydney",
                ]
                .contains(&s)
            }),
            "dateStyle" => value
                .as_str()
                .is_some_and(|s| ["short", "long"].contains(&s)),
            "textStyle" => value
                .as_str()
                .is_some_and(|s| ["body", "heading", "mono"].contains(&s)),
            "textOverflow" => value
                .as_str()
                .is_some_and(|s| ["fit", "scroll"].contains(&s)),
            "activation" => value.as_str().is_some_and(|s| ["tap", "hold"].contains(&s)),
            "mediaButtons" => value
                .as_str()
                .is_some_and(|s| ["full", "play"].contains(&s)),
            "showIcon" | "showUnit" | "warningEnabled" | "chartGrid" | "showWeekday"
            | "showControlLabels" => value.is_boolean(),
            "historySamples" => value.as_u64().is_some_and(|n| [10, 30, 60].contains(&n)),
            "volumeSteps" => value.as_u64().is_some_and(|n| [1, 3, 5].contains(&n)),
            "subtitle" => value.as_str().is_some_and(|s| {
                s.encode_utf16().count() <= 120 && !s.chars().any(|c| c < ' ' || c == '\u{7f}')
            }),
            _ => false,
        }
    })
}
fn widget(value: &Value, modern: bool, advanced: bool, current: bool) -> bool {
    let mut fields = vec![
        "id",
        "title",
        "kind",
        "icon",
        "tone",
        "align",
        "fontSize",
        "showLabel",
        "clockFormat",
        "metric",
        "presentation",
        "threshold",
        "decimals",
        "text",
        "confirm",
        "steps",
        "size",
        "x",
        "y",
    ];
    if let Some(options) = value.get("options") {
        if !widget_options(options, modern, advanced, current) {
            return false;
        }
        fields.push("options");
    }
    if !keys(value, &fields)
        || !value["title"].as_str().is_some_and(title)
        || !value["id"].as_str().is_some_and(id)
        || mask(
            value,
            if modern { 8 } else { 4 },
            if modern { 4 } else { 3 },
        )
        .is_none()
    {
        return false;
    }
    let kind = value["kind"].as_str().unwrap_or("");
    if kind == "dpad" && value["options"]["actionKeys"].as_array().is_some_and(|keys| keys.len()!=5) { return false; }
    let size = value["size"].as_str().unwrap_or("");
    if value["options"]["variant"]
        .as_str()
        .is_some_and(|id| style_kind(id) != Some(kind))
        || !allowed(kind, size, modern, current)
    {
        return false;
    }
    if !valid_icon(value["icon"].as_str().unwrap_or(""))
        || !one(
            value,
            "tone",
            &[
                "neutral", "blue", "green", "amber", "rose", "violet", "cyan",
            ],
        )
        || !one(value, "align", &["start", "center"])
        || !one(value, "fontSize", &["small", "normal", "large"])
        || !one(
            value,
            "clockFormat",
            &["time", "date", "dateTime", "seconds"],
        )
        || !one(
            value,
            "metric",
            &[
                "cpu",
                "memory",
                "memoryUsed",
                "disk",
                "diskFree",
                "networkIn",
                "networkOut",
                "uptime",
                "latency",
            ],
        )
        || !one(value, "presentation", &["value", "bar", "history", "ring"])
        || value["showLabel"].as_bool().is_none()
        || value["confirm"].as_bool().is_none()
        || !value["threshold"].as_u64().is_some_and(|n| n <= 100)
        || !value["decimals"].as_u64().is_some_and(|n| n <= 2)
        || !value["text"].as_str().is_some_and(|s| {
            s.encode_utf16().count() <= 1000
                && !s
                    .chars()
                    .any(|c| (c < ' ' && !matches!(c, '\n' | '\r' | '\t')) || c == '\u{7f}')
        })
    {
        return false;
    }
    valid_steps(&value["steps"], kind == "action")
}
fn valid_steps(value: &Value, required: bool) -> bool {
    let Some(steps) = value.as_array() else {
        return false;
    };
    if steps.len() > 8 || (required && steps.is_empty()) {
        return false;
    }
    let mut delay = 0_u64;
    for step in steps {
        if !keys(step, &["command", "delay"]) {
            return false;
        }
        let Some(wait) = step["delay"].as_u64().filter(|n| *n <= 1000) else {
            return false;
        };
        delay += wait;
        let fields: &[&str] = match step["command"]["type"].as_str().unwrap_or("") {
            "key" => &["type", "key"],
            "combo" => &["type", "key", "modifiers"],
            "media" | "volume" => &["type", "action"],
            "appswitch" | "virtualdesktop" | "zoom" => &["type", "direction"],
            "text" => &["type", "text"],
            "launch" => {
                if step["command"].get("request").is_some() {
                    &["type", "id", "request"]
                } else {
                    &["type", "id"]
                }
            }
            "desktop" | "taskview" | "notifications" => &["type"],
            _ => return false,
        };
        if !keys(&step["command"], fields) {
            return false;
        }
        if step["command"]["type"] == "launch"
            && step["command"]
                .get("request")
                .is_some_and(|value| !value.is_string())
        {
            return false;
        }
        let Ok(command) = serde_json::from_value::<Command>(step["command"].clone()) else {
            return false;
        };
        if command.validate().is_err()
            || !matches!(
                command,
                Command::Key { .. }
                    | Command::Combo { .. }
                    | Command::Volume { .. }
                    | Command::Media { .. }
                    | Command::Desktop {}
                    | Command::Taskview {}
                    | Command::Appswitch { .. }
                    | Command::Virtualdesktop { .. }
                    | Command::Notifications {}
                    | Command::Zoom { .. }
                    | Command::Text { .. }
                    | Command::Launch { .. }
            )
        {
            return false;
        }
    }
    delay <= 5000
}
fn placements(
    layout: &Value,
    widgets: &HashMap<&str, &Value>,
    (columns, rows): (u64, u64),
    automatic: bool,
    used: &mut HashSet<String>,
    modern: bool,
    current: bool,
) -> bool {
    let Some(items) = layout.as_array() else {
        return false;
    };
    if items.len() > if modern { 32 } else { 6 } || (automatic && items.len() != widgets.len()) {
        return false;
    }
    let mut occupied = 0;
    let mut ids = HashSet::new();
    for item in items {
        if !keys(item, &["id", "size", "x", "y"]) {
            return false;
        }
        let Some(name) = item["id"].as_str() else {
            return false;
        };
        let Some(widget) = widgets.get(name) else {
            return false;
        };
        let Some(cell) = mask(item, columns, rows) else {
            return false;
        };
        let size = item["size"].as_str().unwrap_or("");
        if !ids.insert(name)
            || occupied & cell != 0
            || !allowed(widget["kind"].as_str().unwrap_or(""), size, modern, current)
        {
            return false;
        }
        occupied |= cell;
        used.insert(name.to_string());
        if automatic {
            let Some((w, h)) = shape(widget["size"].as_str().unwrap_or("")) else {
                return false;
            };
            if cell.count_ones() as u64 != w * h {
                return false;
            }
            if columns == if modern { 8 } else { 4 }
                && (item["size"] != widget["size"]
                    || item["x"] != widget["x"]
                    || item["y"] != widget["y"])
            {
                return false;
            }
        }
    }
    true
}
fn pages(value: &Value, automatic: bool, modern: bool, advanced: bool, current: bool) -> bool {
    let Some(pages) = value.as_array() else {
        return false;
    };
    if pages.is_empty() || pages.len() > 96 {
        return false;
    }
    let mut ids = HashSet::new();
    let mut count = 0;
    for page in pages {
        let standard = ["id", "title", "interval", "widgets", "portrait", "landscape"];
        let compact = ["id", "title", "interval", "widgets", "portrait", "landscape", "compact"];
        let valid_keys = keys(page, &standard)
            || (current && page["compact"].as_bool() == Some(true) && keys(page, &compact));
        if !valid_keys || !page["title"].as_str().is_some_and(title)
            || !page["interval"]
                .as_u64()
                .is_some_and(|n| [1, 2, 5, 10].contains(&n))
        {
            return false;
        }
        let Some(name) = page["id"].as_str().filter(|s| id(s)) else {
            return false;
        };
        if !ids.insert(name) {
            return false;
        }
        let Some(items) = page["widgets"].as_array() else {
            return false;
        };
        count += items.len();
        if items.len()
            > if automatic {
                if modern {
                    32
                } else {
                    6
                }
            } else {
                if modern {
                    64
                } else {
                    12
                }
            }
            || count > if current { 256 } else { 128 }
        {
            return false;
        }
        let mut widgets = HashMap::new();
        for item in items {
            if !widget(item, modern, advanced, current) {
                return false;
            }
            let name = item["id"].as_str().unwrap();
            if !ids.insert(name) {
                return false;
            }
            widgets.insert(name, item);
        }
        let mut used = HashSet::new();
        if !placements(
            &page["portrait"],
            &widgets,
            (if modern { 4 } else { 3 }, if modern { 8 } else { 4 }),
            automatic,
            &mut used,
            modern,
            current,
        ) || !placements(
            &page["landscape"],
            &widgets,
            (if modern { 8 } else { 4 }, if modern { 4 } else { 3 }),
            automatic,
            &mut used,
            modern,
            current,
        ) || used.len() != widgets.len()
        {
            return false;
        }
    }
    true
}
static DESIGN: LazyLock<Value> = LazyLock::new(|| {
    serde_json::from_str(include_str!("../../shared/hub/design-tokens.json"))
        .expect("invalid HuB design tokens")
});
fn appearance(value: &Value) -> bool {
    let Some(fields) = value.as_object() else {
        return false;
    };
    if !value["preset"]
        .as_str()
        .is_some_and(|id| DESIGN["presets"].get(id).is_some())
        || !value["density"]
            .as_str()
            .is_some_and(|id| DESIGN["densities"].get(id).is_some())
    {
        return false;
    }
    fields.iter().all(|(key, value)| match key.as_str() {
        "preset" | "density" => true,
        "custom" => value.is_boolean(),
        "gap" => value.as_u64().is_some_and(|n| (4..=12).contains(&n)),
        "cornerRadius" => value.as_u64().is_some_and(|n| n <= 40),
        "canvasColor" | "surfaceColor" | "accentColor" | "textColor" | "mutedColor" => value.as_str().is_some_and(|s| {
            s.len() == 7
                && s.starts_with('#')
                && s.as_bytes()[1..].iter().all(u8::is_ascii_hexdigit)
        }),
        "fontFamily" => value
            .as_str()
            .is_some_and(|s| ["system", "rounded", "serif", "mono"].contains(&s)),
        _ => false,
    })
}
pub fn valid_document(document: &Value) -> bool {
    let Some(object) = document.as_object() else {
        return false;
    };
    if object
        .keys()
        .any(|key| !["version", "mode", "pages", "backup", "appearance", "appearances"].contains(&key.as_str()))
        || (document["version"] != 5
            && document["version"] != 6
            && document["version"] != 7
            && document["version"] != 8)
        || object.get("appearance").is_some_and(|value| {
            (document["version"] != 7 && document["version"] != 8) || !appearance(value)
        })
        || object.get("appearances").is_some_and(|value| {
            document["version"] != 8 || !keys(value, &["portrait", "landscape"])
                || value.as_object().is_none_or(|map| map.len()!=2)
                || ["portrait", "landscape"].iter().any(|key| !value[*key].is_null() && !appearance(&value[*key]))
        })
        || !one(document, "mode", &["auto", "separate"])
        || serde_json::to_vec(document).map_or(true, |v| v.len() > if document["version"] == 8 { 256_000 } else { 128_000 })
    {
        return false;
    }
    pages(
        &document["pages"],
        document["mode"] == "auto",
        document["version"].as_u64().is_some_and(|n| n >= 6),
        document["version"].as_u64().is_some_and(|n| n >= 7),
        document["version"] == 8,
    ) && object.get("backup").is_none_or(|backup| {
        keys(backup, &["pages"])
            && pages(
                &backup["pages"],
                false,
                document["version"].as_u64().is_some_and(|n| n >= 6),
                document["version"].as_u64().is_some_and(|n| n >= 7),
                document["version"] == 8,
            )
    })
}
impl Library {
    pub fn valid(&self) -> bool {
        self.version == 1
            && self.revision <= 9_007_199_254_740_991
            && self.plans.len() <= 16
            && self.sync.as_ref().is_none_or(|s|id(&s.epoch)&&s.full_revision<=self.revision&&s.updated.len()<=16&&s.updated.iter().collect::<HashSet<_>>().len()==s.updated.len()&&s.updated.iter().all(|id|self.plans.iter().any(|p|&p.id==id)))
            && {
                let mut ids = HashSet::new();
                self.plans.iter().all(|p| {
                    plan_id(&p.id) && ids.insert(&p.id) && title(&p.name) && valid_document(&p.document)
                })
            }
            && serde_json::to_vec(self).is_ok_and(|v| v.len() <= MAX_BYTES)
    }
}
impl Store {
    pub fn maintain_assets(&mut self,leased:Option<Vec<crate::hub_exchange::AssetKey>>,remove:bool,age:std::time::Duration)->Result<serde_json::Value,String>{
        let library_snapshot=leased.is_some();
        if let Some(leased)=leased{if leased.len()>8192||leased.iter().any(|asset|!asset.valid()){return Err("HuB 方案素材无效".into());}self.asset_leases=leased.into_iter().collect();}
        let mut protected=self.asset_leases.clone();protected.extend(crate::hub_exchange::assets(&self.data.plans));if let Some(published)=&self.published{protected.extend(crate::hub_exchange::assets(&published.plans));}
        let images=protected.iter().filter(|asset|asset.kind=="image").map(|asset|asset.id.clone()).collect();let pets=protected.iter().filter(|asset|asset.kind=="pet").map(|asset|asset.id.clone()).collect();
        Ok(serde_json::json!({"images":self.image_assets.maintain(&images,remove,age),"pets":self.pet_assets.maintain(&pets,remove&&library_snapshot,age)}))
    }
    pub fn memory() -> Shared {
        Arc::new(Mutex::new(Self {
            data: Library::default(),
            published: None,
            epoch:sync_epoch(),
            exchange:crate::hub_exchange::Exchange::new(),
            asset_leases:HashSet::new(),
            pet_assets: crate::pet_assets::Store::new(None),
            image_assets: crate::image_assets::Store::new(None),
            path: None,
            error: None,
        }))
    }
    pub fn open(path: PathBuf) -> Shared {
        let read = std::fs::File::open(&path).and_then(|file| {
            let mut bytes = Vec::new();
            file.take((MAX_BYTES * 2 + 128) as u64).read_to_end(&mut bytes)?;
            Ok(bytes)
        });
        let loaded = match read {
            Ok(bytes) if bytes.len() <= MAX_BYTES * 2 + 127 => {
                let saved=serde_json::from_slice::<SavedLibrary>(&bytes).ok()
                    .filter(|s|s.workspace.valid()&&s.published.valid()&&s.published.revision<=s.workspace.revision)
                    .map(|s|(s.workspace,Some(s.published)));
                saved.or_else(||serde_json::from_slice::<Library>(&bytes).ok().filter(Library::valid).map(|data|(data,None)))
                    .ok_or("HuB 方案文件无法读取，原文件已保留")
            },
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok((Library::default(),None)),
            _ => Err("HuB 方案文件无法读取，原文件已保留"),
        };
        let (data, published, error) = match loaded {
            Ok((data,published)) => (data, published, None),
            Err(error) => (Library::default(), None, Some(error.into())),
        };
        Arc::new(Mutex::new(Self {
            exchange:crate::hub_exchange::Exchange::new(),
            asset_leases:HashSet::new(),
            epoch:published.as_ref().unwrap_or(&data).sync.as_ref().map(|s|s.epoch.clone()).unwrap_or_else(sync_epoch),
            data,
            published,
            pet_assets: crate::pet_assets::Store::new(Some(path.with_file_name("pet-assets"))),
            image_assets: crate::image_assets::Store::new(Some(path.with_file_name("image-assets"))),
            path: Some(path),
            error,
        }))
    }
    pub fn read(&self) -> Result<Library, String> {
        if let Some(error) = &self.error {
            return Err(error.clone());
        }
        let mut data=self.data.clone();
        if data.sync.is_none(){data.sync=Some(SyncState{epoch:self.epoch.clone(),full_revision:data.revision,updated:vec![]});}
        Ok(data)
    }
    pub fn read_published(&self) -> Result<Library, String> {
        if let Some(error)=&self.error{return Err(error.clone());}
        let mut data=self.published.as_ref().unwrap_or(&self.data).clone();
        if data.sync.is_none(){data.sync=Some(SyncState{epoch:self.epoch.clone(),full_revision:data.revision,updated:vec![]});}
        Ok(data)
    }
    pub fn save_local(&mut self,revision:u64,plans:Vec<Plan>)->Result<Library,String>{
        if revision!=self.data.revision {
            if revision.checked_add(1)==Some(self.data.revision)&&plans==self.data.plans{return self.read();}
            return Err("方案已在其它位置更新，请重新读取后再保存".into());
        }
        let published=self.read_published()?;
        self.commit(Library{version:1,revision:revision.checked_add(1).ok_or("HuB 方案版本无效")?,plans,sync:None},published)
    }
    fn commit(&mut self, next: Library, published: Library) -> Result<Library, String> {
        if self.error.is_some() {
            return Err("HuB 方案文件无法读取，原文件已保留".into());
        }
        if !next.valid() || !published.valid() {
            return Err("HuB 方案超出限制或包含无效内容".into());
        }
        if let Some(path) = &self.path {
            let payload = serde_json::to_vec(&SavedLibrary{workspace:next.clone(),published:published.clone()}).map_err(|_| "HuB 方案无法保存")?;
            let save = || -> std::io::Result<()> {
                if let Some(parent) = path.parent() {
                    std::fs::create_dir_all(parent)?;
                }
                let mut nonce = [0; 12];
                getrandom::fill(&mut nonce).map_err(std::io::Error::other)?;
                let temp = path.with_extension(format!("{}.tmp", hex::encode(nonce)));
                let _cleanup = crate::file_transfer::PartialFile(temp.clone());
                let mut file = std::fs::OpenOptions::new()
                    .write(true)
                    .create_new(true)
                    .open(&temp)?;
                file.write_all(&payload)?;
                file.sync_all()?;
                drop(file);
                std::fs::rename(temp, path)
            };
            save().map_err(|_| "HuB 方案无法保存，请检查磁盘空间和文件权限")?;
        }
        self.data = next;
        self.published = Some(published);
        self.read()
    }
    pub fn save(&mut self, revision: u64, plans: Vec<Plan>) -> Result<Library, String> {
        self.save_scoped(revision,plans,None)
    }
    pub fn save_scoped(&mut self,revision:u64,plans:Vec<Plan>,current:Option<&str>)->Result<Library,String>{
        let selected=if let Some(current)=current {Some(plans.iter().find(|p|p.id==current).cloned().ok_or("请先选择需要同步的方案")?)}else{None};
        let published=self.read_published()?;
        if revision != self.data.revision {
            let repeated=selected.as_ref().map_or(plans==self.data.plans&&plans==published.plans,|plan|self.data.plans.iter().any(|p|p==plan)&&published.plans.iter().any(|p|p==plan)&&published.sync.as_ref().is_some_and(|s|s.updated.contains(&plan.id)));
            if revision.checked_add(1) == Some(self.data.revision) && repeated {return self.read();}
            return Err("方案已在其它位置更新，请重新读取后再保存".into());
        }
        let next_revision=revision.checked_add(1).ok_or("HuB 方案版本无效")?;
        let previous=published.sync.unwrap();
        let (workspace,plans,sync)=if let Some(plan)=selected{
            let replace=|mut next:Vec<Plan>|{if let Some(old)=next.iter_mut().find(|p|p.id==plan.id){*old=plan.clone();}else{next.push(plan.clone());}next};
            let mut updated=previous.updated;if !updated.contains(&plan.id){updated.push(plan.id.clone());}
            (replace(self.data.plans.clone()),replace(published.plans),SyncState{epoch:self.epoch.clone(),full_revision:previous.full_revision,updated})
        }else{(plans.clone(),plans,SyncState{epoch:self.epoch.clone(),full_revision:next_revision,updated:vec![]})};
        let workspace_sync=if sync.updated.iter().all(|id|workspace.iter().any(|p|&p.id==id)){Some(sync.clone())}else{None};
        let data=Library{version:1,revision:next_revision,plans:workspace,sync:workspace_sync};
        self.commit(data,Library{version:1,revision:next_revision,plans,sync:Some(sync)})
    }

    pub fn import(
        &mut self,
        owner: &str,
        name: String,
        document: Value,
    ) -> Result<(Library, String), String> {
        if !valid_document(&document) || !title(&name) {
            return Err("HuB 方案超出限制或包含无效内容".into());
        }
        let bytes = serde_json::to_vec(&document).map_err(|_| "HuB 方案无效")?;
        let digest = hex::encode(Sha256::digest([owner.as_bytes(), &bytes].concat()));
        let mut id = digest[..32].to_string();
        if let Some(existing) = self.data.plans.iter().find(|p| (p.id == id || p.id == digest[..16]) && p.document == document) {
            let existing_id = existing.id.clone();
            return Ok((self.read()?, existing_id));
        }
        for attempt in 0u8..16 {
            let Some(existing) = self.data.plans.iter().find(|p| p.id == id) else { break; };
            if existing.document == document { return Ok((self.read()?, id)); }
            id = hex::encode(Sha256::digest([digest.as_bytes(), &[attempt]].concat()))[..32].to_string();
        }
        if self.data.plans.iter().any(|p| p.id == id) { return Err("方案 ID 无法生成，请重试。".into()); }
        let mut plans = self.data.plans.clone();
        plans.push(Plan {
            id: id.clone(),
            name,
            document,
        });
        let data = self.save_scoped(self.data.revision, plans,Some(&id))?;
        Ok((data, id))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn an_import_id_collision_keeps_both_layouts_and_retries_remain_idempotent() {
        let target=document();
        let bytes=serde_json::to_vec(&target).unwrap();
        let collision=hex::encode(Sha256::digest([b"device".as_slice(),&bytes].concat()))[..32].to_string();
        let mut other=target.clone();other["pages"][0]["title"]=Value::String("Other".into());
        let shared=Store::memory();let mut store=shared.lock().unwrap();
        store.save(0,vec![Plan{id:collision.clone(),name:"Existing".into(),document:other.clone()}]).unwrap();
        let (first,id)=store.import("device","Imported".into(),target.clone()).unwrap();
        assert_ne!(id,collision);assert_eq!(id.len(),32);assert_eq!(first.plans.len(),2);
        assert_eq!(first.plans[0].document,other);
        let (again,retry_id)=store.import("device","Imported".into(),target).unwrap();
        assert_eq!(retry_id,id);assert_eq!(again.revision,first.revision);assert_eq!(again.plans.len(),2);
    }
    #[test]
    fn accepts_extended_plan_ids_and_retains_legacy_ids() {
        let legacy=Plan{id:"1".repeat(16),name:"Legacy".into(),document:document()};
        let extended=Plan{id:"a".repeat(32),name:"Extended".into(),document:document()};
        let library=Library{version:1,revision:1,plans:vec![legacy,extended],sync:Some(SyncState{epoch:"b".repeat(16),full_revision:0,updated:vec!["a".repeat(32)]})};
        assert!(library.valid());
        let mut invalid=library.clone();invalid.plans[1].id="a".repeat(24);assert!(!invalid.valid());
    }
    #[test]
    fn local_saves_survive_restart_without_publishing_and_scoped_sync_keeps_other_local_edits_private() {
        let directory=tempfile::tempdir().unwrap();let path=directory.path().join("layouts.json");
        let shared=Store::open(path.clone());let mut store=shared.lock().unwrap();
        let a=Plan{id:"1111111111111111".into(),name:"A".into(),document:document()};
        let b=Plan{id:"2222222222222222".into(),name:"B".into(),document:document()};
        store.save(0,vec![a.clone(),b.clone()]).unwrap();
        let before=serde_json::to_value(store.read_published().unwrap()).unwrap();
        let mut local_a=a;local_a.name="Local A".into();let mut local_b=b;local_b.name="Local B".into();
        let local=store.save_local(1,vec![local_a.clone(),local_b.clone()]).unwrap();
        assert_eq!(local.revision,2);assert_eq!(serde_json::to_value(store.read_published().unwrap()).unwrap(),before);
        assert!(store.save_scoped(1,local.plans.clone(),Some(&local_a.id)).is_err());
        drop(store);drop(shared);
        let shared=Store::open(path);let mut store=shared.lock().unwrap();
        assert_eq!(store.read().unwrap().plans[0].name,"Local A");
        assert_eq!(serde_json::to_value(store.read_published().unwrap()).unwrap(),before);
        store.save_scoped(2,vec![local_a.clone()],Some(&local_a.id)).unwrap();
        let published=store.read_published().unwrap();assert_eq!(published.plans[0].name,"Local A");assert_eq!(published.plans[1].name,"B");
        assert_eq!(published.sync.unwrap().full_revision,1);assert_eq!(store.read().unwrap().plans[1].name,"Local B");
        store.save(3,vec![local_a,local_b]).unwrap();
        assert_eq!(store.read_published().unwrap().plans[1].name,"Local B");
        assert_eq!(store.read_published().unwrap().sync.unwrap().full_revision,4);
    }
    #[test]
    fn local_deletions_keep_published_assets_until_full_sync() {
        let shared=Store::memory();let mut store=shared.lock().unwrap();
        let mut bytes=b"\x89PNG\r\n\x1a\n\0\0\0\rIHDR".to_vec();bytes.extend_from_slice(&768u32.to_be_bytes());bytes.extend_from_slice(&936u32.to_be_bytes());
        let asset=store.pet_assets.put_bytes(bytes).unwrap();
        let cases:Value=serde_json::from_str(include_str!("../../shared/hub/cases.json")).unwrap();
        let mut value=cases.as_array().unwrap().iter().find(|case|case["valid"]==true&&case["document"]["pages"][0]["widgets"][0]["kind"]=="pet").unwrap()["document"].clone();
        value["pages"][0]["widgets"][0]["options"]["petAsset"]=serde_json::json!(asset.id);
        let plan=Plan{id:"1111111111111111".into(),name:"Original".into(),document:value};
        store.save(0,vec![plan]).unwrap();store.save_local(1,vec![]).unwrap();
        store.maintain_assets(Some(vec![]),true,std::time::Duration::ZERO).unwrap();
        assert!(store.pet_assets.read(&asset.id).is_ok());assert!(store.read().unwrap().plans.is_empty());assert_eq!(store.read_published().unwrap().plans.len(),1);
        store.save(2,vec![]).unwrap();store.maintain_assets(Some(vec![]),true,std::time::Duration::ZERO).unwrap();
        assert!(store.pet_assets.read(&asset.id).is_err());
    }
    #[test]
    fn failed_local_and_publish_writes_preserve_both_snapshots() {
        let directory=tempfile::tempdir().unwrap();let path=directory.path().join("layouts.json");
        let shared=Store::open(path.clone());let mut store=shared.lock().unwrap();
        let plan=Plan{id:"1111111111111111".into(),name:"Original".into(),document:document()};store.save(0,vec![plan]).unwrap();
        let before=serde_json::to_value(store.read().unwrap()).unwrap();let published=serde_json::to_value(store.read_published().unwrap()).unwrap();
        std::fs::remove_file(&path).unwrap();std::fs::create_dir(&path).unwrap();
        assert!(store.save_local(1,vec![]).is_err());assert!(store.save(1,vec![]).is_err());
        assert_eq!(serde_json::to_value(store.read().unwrap()).unwrap(),before);assert_eq!(serde_json::to_value(store.read_published().unwrap()).unwrap(),published);
    }
    #[test]
    fn automatic_cleanup_never_removes_unplaced_library_companions() {
        let shared=Store::memory();let mut store=shared.lock().unwrap();let mut bytes=b"\x89PNG\r\n\x1a\n\0\0\0\rIHDR".to_vec();bytes.extend_from_slice(&768u32.to_be_bytes());bytes.extend_from_slice(&936u32.to_be_bytes());let asset=store.pet_assets.put_bytes(bytes).unwrap();
        store.maintain_assets(None,true,std::time::Duration::ZERO).unwrap();assert!(store.pet_assets.read(&asset.id).is_ok());
        store.maintain_assets(Some(vec![crate::hub_exchange::AssetKey{kind:"pet".into(),id:asset.id.clone()}]),true,std::time::Duration::ZERO).unwrap();assert!(store.pet_assets.read(&asset.id).is_ok());
        store.maintain_assets(Some(vec![]),true,std::time::Duration::ZERO).unwrap();assert!(store.pet_assets.read(&asset.id).is_err());
    }
    #[test]
    fn scoped_saves_preserve_other_plans_and_accumulate_offline_updates() {
        let directory=tempfile::tempdir().unwrap();let path=directory.path().join("layouts.json");
        let shared=Store::open(path.clone());let mut store=shared.lock().unwrap();
        let a=Plan{id:"1111111111111111".into(),name:"A".into(),document:document()};let b=Plan{id:"2222222222222222".into(),name:"B".into(),document:document()};
        let first=store.save(0,vec![a.clone(),b.clone()]).unwrap();assert_eq!(first.sync.unwrap().full_revision,1);
        let mut changed=a;changed.name="Changed A".into();let second=store.save_scoped(1,vec![changed.clone()],Some(&changed.id)).unwrap();assert_eq!(second.plans.len(),2);assert_eq!(second.plans[1].name,"B");
        assert_eq!(store.save_scoped(1,vec![changed.clone()],Some(&changed.id)).unwrap().revision,2);
        let mut changed_b=b;changed_b.name="Changed B".into();let third=store.save_scoped(2,vec![changed_b.clone()],Some(&changed_b.id)).unwrap();let sync=third.sync.unwrap();assert_eq!(sync.full_revision,1);assert_eq!(sync.updated,vec![changed.id,changed_b.id]);
        drop(store);drop(shared);let reopened=Store::open(path);let actual=reopened.lock().unwrap().read().unwrap();assert_eq!(actual.revision,3);assert_eq!(actual.sync.unwrap(),sync);
    }
    fn document() -> Value {
        serde_json::from_str::<Value>(include_str!("../../shared/hub/cases.json")).unwrap()[0]
            ["document"]
            .clone()
    }

    #[test]
    fn same_name_layouts_update_by_full_id_and_survive_restart() {
        let directory = tempfile::tempdir().unwrap();
        let path = directory.path().join("layouts.json");
        let shared = Store::open(path.clone());
        let mut store = shared.lock().unwrap();
        let first = Plan { id: format!("abcd{}123abc", "1".repeat(22)), name: "Shared".into(), document: document() };
        let second = Plan { id: format!("abcd{}123abc", "2".repeat(22)), name: "Shared".into(), document: document() };
        store.save(0, vec![first.clone(), second.clone()]).unwrap();
        let mut changed = first.clone();
        changed.name = "Renamed".into();
        changed.document["pages"][0]["title"] = Value::String("Changed first".into());
        store.save_scoped(1, vec![changed.clone()], Some(&first.id)).unwrap();
        assert_eq!(store.save_scoped(1, vec![changed.clone()], Some(&first.id)).unwrap().revision, 2);
        assert!(store.save_scoped(1, vec![second.clone()], Some(&second.id)).is_err());
        let published = store.read_published().unwrap();
        assert!(published.plans == vec![changed.clone(), second.clone()]);
        assert_eq!(published.sync.as_ref().unwrap().updated, vec![first.id]);
        drop(store);
        drop(shared);
        let shared = Store::open(path);
        let mut store = shared.lock().unwrap();
        assert!(store.read_published().unwrap().plans == published.plans);
        let mut edited_second = second;
        edited_second.document["pages"][0]["title"] = Value::String("Changed second".into());
        store.save_scoped(2, vec![edited_second.clone()], Some(&edited_second.id)).unwrap();
        assert!(store.read_published().unwrap().plans == vec![changed, edited_second]);
    }

    #[test]
    fn duplicate_id_publications_fail_without_overwriting_either_same_name_layout() {
        let shared = Store::memory();
        let mut store = shared.lock().unwrap();
        let first = Plan { id: "1".repeat(16), name: "Shared".into(), document: document() };
        let second = Plan { id: "2".repeat(32), name: "Shared".into(), document: document() };
        store.save(0, vec![first.clone(), second.clone()]).unwrap();
        let before = store.read_published().unwrap();
        let mut invalid = second;
        invalid.id = first.id.clone();
        assert!(store.save(1, vec![first, invalid]).is_err());
        assert!(store.read_published().unwrap().plans == before.plans);
        assert_eq!(store.read().unwrap().revision, before.revision);
    }
    #[test]
    fn documents_match_shared_contract() {
        let cases: Value =
            serde_json::from_str(include_str!("../../shared/hub/cases.json")).unwrap();
        for case in cases.as_array().unwrap() {
            assert_eq!(
                valid_document(&case["document"]),
                case["valid"].as_bool().unwrap(),
                "{}",
                case["name"]
            );
        }
    }
    #[test]
    fn revisions_prevent_lost_updates_and_imports_are_idempotent() {
        let store = Store::memory();
        let mut store = store.lock().unwrap();
        let (first, id) = store.import("device", "Phone".into(), document()).unwrap();
        assert_eq!(first.revision, 1);
        assert_eq!(store.save(0, first.plans.clone()).unwrap().revision, 1);
        let (again, same) = store.import("device", "Phone".into(), document()).unwrap();
        assert_eq!(same, id);
        assert_eq!(again.revision, 1);
        assert!(store.save(0, vec![]).is_err());
        assert_eq!(store.read().unwrap().plans.len(), 1);
        let next = store.save(1, vec![]).unwrap();
        assert_eq!(next.revision, 2);
        assert!(next.plans.is_empty());
    }
    #[test]
    fn disk_roundtrip_and_write_failure_preserve_memory() {
        let mut random = [0; 12];
        getrandom::fill(&mut random).unwrap();
        let dir = std::env::temp_dir().join(format!("plumelink-hub-{}", hex::encode(random)));
        std::fs::create_dir(&dir).unwrap();
        let path = dir.join("hub-layouts.json");
        {
            let store = Store::open(path.clone());
            store
                .lock()
                .unwrap()
                .import("device", "Phone".into(), document())
                .unwrap();
        }
        let reopened = Store::open(path.clone());
        assert_eq!(reopened.lock().unwrap().read().unwrap().plans.len(), 1);
        std::fs::remove_file(&path).unwrap();
        std::fs::create_dir(&path).unwrap();
        assert!(reopened.lock().unwrap().save(1, vec![]).is_err());
        assert_eq!(reopened.lock().unwrap().read().unwrap().revision, 1);
        std::fs::remove_dir(&path).unwrap();
        std::fs::write(&path, b"broken").unwrap();
        let broken = Store::open(path.clone());
        assert!(broken.lock().unwrap().read().is_err());
        assert!(broken.lock().unwrap().save(0, vec![]).is_err());
        assert_eq!(std::fs::read(&path).unwrap(), b"broken");
        std::fs::remove_file(path).unwrap();
        std::fs::remove_dir(dir).unwrap();
    }
    #[test]
    fn bounds_and_invalid_content_do_not_change_the_library() {
        let store = Store::memory();
        let mut store = store.lock().unwrap();
        let plans = (0..17)
            .map(|n| Plan {
                id: format!("{n:016x}"),
                name: "Layout".into(),
                document: document(),
            })
            .collect();
        assert!(store.save(0, plans).is_err());
        let mut unsafe_document = document();
        unsafe_document["pages"][0]["widgets"][0]["steps"] =
            serde_json::json!([{"delay":0,"command":{"type":"release"}}]);
        assert!(store
            .import("device", "Phone".into(), unsafe_document)
            .is_err());
        assert_eq!(store.read().unwrap().revision, 0);
        let mut invalid = document();
        invalid["pages"][0]["widgets"][0]["steps"] = serde_json::json!([{"delay":0,"command":{"type":"launch","id":"a".repeat(32),"request":null}}]);
        assert!(!valid_document(&invalid));
    }
}
