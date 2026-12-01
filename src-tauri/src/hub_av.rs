use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{
    sync::{mpsc, Arc, Mutex, OnceLock},
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};
use windows::{
    core::{IUnknown, Interface, RuntimeType, GUID},
    Graphics::Imaging::{
        BitmapAlphaMode, BitmapDecoder, BitmapPixelFormat, BitmapTransform, ColorManagementMode,
        ExifOrientationMode,
    },
    Media::Control::{
        GlobalSystemMediaTransportControlsSessionManager as Manager,
        GlobalSystemMediaTransportControlsSessionPlaybackStatus as Playback,
    },
    Storage::Streams::{DataReader, IRandomAccessStream, IRandomAccessStreamReference},
    Win32::{
        Media::Audio::{
            eMultimedia, eRender, Endpoints::IAudioEndpointVolume, IMMDeviceEnumerator,
            MMDeviceEnumerator,
        },
        System::{
            Com::{CoCreateInstance, CoTaskMemFree, CLSCTX_ALL},
            WinRT::{RoInitialize, RoUninitialize, RO_INIT_MULTITHREADED},
        },
    },
};
use windows_future::{AsyncStatus, IAsyncOperation};

pub const MAX_ARTWORK: usize = 262_144;
#[derive(Clone)]
pub struct Artwork {
    pub key: String,
    pub mime: &'static str,
    pub bytes: Arc<Vec<u8>>,
}
struct Cache {
    value: Value,
    artwork: Option<Artwork>,
    requested: Option<Instant>,
    updated: Instant,
    volume_revision: u64,
}
impl Cache {
    fn fresh(&self) -> bool {
        self.updated.elapsed() <= Duration::from_secs(10)
    }
    fn snapshot(&self) -> Value {
        if self.fresh() {
            self.value.clone()
        } else {
            json!({"version":1,"timestamp":now(),"media":{"state":"unavailable"},"volume":{"state":"unavailable"}})
        }
    }
}
#[derive(Clone)]
pub struct Monitor {
    cache: Arc<Mutex<Cache>>,
    refresh: mpsc::SyncSender<Work>,
}
enum Work {
    Refresh,
    Control {
        session: String,
        item: Option<String>,
        action: String,
        deadline: Instant,
        authorize: Box<dyn Fn() -> Result<(), String> + Send>,
        reply: tokio::sync::oneshot::Sender<Result<(), String>>,
    },
}
fn now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis()
        .min(u64::MAX as u128) as u64
}
fn timeline_position(
    start: i64,
    end: i64,
    point: i64,
    updated: i64,
    at: i64,
    playing: bool,
    rate: Option<f64>,
) -> Option<(i64, i64)> {
    let length = end
        .checked_sub(start)
        .filter(|length| *length > 0 && *length <= 604_800_000)?;
    let speed = rate.filter(|speed| speed.is_finite()).unwrap_or(1.0);
    let elapsed = if playing && updated > 0 {
        at.saturating_sub(updated).max(0)
    } else {
        0
    };
    let advance = (elapsed as f64 * speed).round() as i64;
    Some((
        point
            .saturating_sub(start)
            .saturating_add(advance)
            .clamp(0, length),
        length,
    ))
}
fn digest(value: &[u8]) -> String {
    hex::encode(&Sha256::digest(value)[..16])
}
fn clean(value: &str, limit: usize) -> String {
    value
        .chars()
        .filter(|c| !c.is_control())
        .take(limit)
        .collect::<String>()
        .trim()
        .to_string()
}
fn media_text(value: &str, limit: usize) -> String {
    let bytes = value.as_bytes();
    let path = bytes.len() > 2
        && bytes[0].is_ascii_alphabetic()
        && bytes[1] == b':'
        && matches!(bytes[2], b'/' | b'\\')
        || value.starts_with("\\\\")
        || value.starts_with("file://");
    clean(
        if path {
            value.rsplit(['\\', '/']).next().unwrap_or("")
        } else {
            value
        },
        limit,
    )
}
fn app_name(value: &str) -> String {
    clean(
        value
            .rsplit(['\\', '/'])
            .next()
            .unwrap_or(value)
            .split('!')
            .next()
            .unwrap_or(""),
        80,
    )
}
fn wait<T: RuntimeType>(
    operation: IAsyncOperation<T>,
    deadline: Instant,
) -> windows::core::Result<T> {
    loop {
        if operation.Status()? != AsyncStatus::Started {
            return operation.GetResults();
        }
        if Instant::now() >= deadline {
            let _ = operation.Cancel();
            return Err(windows::core::Error::from_hresult(windows::core::HRESULT(
                0x800705B4u32 as i32,
            )));
        }
        std::thread::sleep(Duration::from_millis(5));
    }
}
pub(crate) fn endpoint() -> Result<(IAudioEndpointVolume, String), String> {
    unsafe {
        let enumerator: IMMDeviceEnumerator =
            CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)
                .map_err(|_| "音频输出设备不可用")?;
        let device = enumerator
            .GetDefaultAudioEndpoint(eRender, eMultimedia)
            .map_err(|_| "音频输出设备不可用")?;
        let id = device.GetId().map_err(|_| "音频输出设备不可用")?;
        let name = id.to_string();
        CoTaskMemFree(Some(id.0.cast()));
        let audio = device
            .Activate(CLSCTX_ALL, None)
            .map_err(|_| "音频输出设备不可用")?;
        Ok((
            audio,
            digest(name.map_err(|_| "音频输出设备不可用")?.as_bytes()),
        ))
    }
}
pub(crate) fn set_volume(level: u8, expected: &str) -> Result<(), String> {
    if level > 100 || expected.len() != 32 || !expected.bytes().all(|c| c.is_ascii_hexdigit()) {
        return Err("音量设置无效".into());
    }
    let (audio, id) = endpoint()?;
    if id != expected {
        return Err("音频输出已改变，请重新调整".into());
    }
    unsafe {
        audio
            .SetMasterVolumeLevelScalar(f32::from(level) / 100.0, &GUID::zeroed())
            .map_err(|_| "音量设置未能完成".to_string())?;
        if let Some(monitor) = SHARED.get() {
            if let Ok(mut cache) = monitor.cache.lock() {
                cache.volume_revision = cache.volume_revision.wrapping_add(1);
                cache.value["volume"] = match audio.GetMute() {
                    Ok(muted) => {
                        json!({"state":"ready","level":level,"muted":muted.as_bool(),"endpoint":id})
                    }
                    Err(_) => json!({"state":"unavailable"}),
                };
                cache.value["timestamp"] = json!(now());
            }
        }
        Ok(())
    }
}
fn volume() -> Value {
    let Ok((audio, id)) = endpoint() else {
        return json!({"state":"unavailable"});
    };
    unsafe {
        match (audio.GetMasterVolumeLevelScalar(), audio.GetMute()) {
            (Ok(level), Ok(muted)) if level.is_finite() => {
                json!({"state":"ready","level":(level.clamp(0.0,1.0)*100.0).round() as u8,"muted":muted.as_bool(),"endpoint":id})
            }
            _ => json!({"state":"unavailable"}),
        }
    }
}

fn read_cover(reference: &IRandomAccessStreamReference, deadline: Instant) -> Option<Artwork> {
    if Instant::now() >= deadline {
        return None;
    }
    let stream = wait(reference.OpenReadAsync().ok()?, deadline).ok()?;
    let size = usize::try_from(stream.Size().ok()?).ok()?;
    if !(1..=8 * 1024 * 1024).contains(&size) {
        return None;
    }
    let input: IRandomAccessStream = stream.cast().ok()?;
    let decoder = wait(BitmapDecoder::CreateAsync(&input).ok()?, deadline).ok()?;
    let width = decoder.PixelWidth().ok()?;
    let height = decoder.PixelHeight().ok()?;
    if width == 0
        || height == 0
        || width.max(height) > 8192
        || u64::from(width) * u64::from(height) > 16_777_216
    {
        return None;
    }
    let edge = width.max(height);
    let bytes = if size <= MAX_ARTWORK
        && edge <= 224
        && decoder.DecoderInformation().ok()?.CodecId().ok()?
            == BitmapDecoder::PngDecoderId().ok()?
    {
        let reader = DataReader::CreateDataReader(&stream.GetInputStreamAt(0).ok()?).ok()?;
        if wait(reader.LoadAsync(size as u32).ok()?, deadline).ok()? != size as u32 {
            return None;
        }
        let mut bytes = vec![0; size];
        reader.ReadBytes(&mut bytes).ok()?;
        bytes
    } else {
        let scale = |length: u32| ((length * edge.min(224) + edge / 2) / edge).max(1);
        let (w, h) = (scale(width), scale(height));
        let transform = BitmapTransform::new().ok()?;
        transform.SetScaledWidth(w).ok()?;
        transform.SetScaledHeight(h).ok()?;
        let swapped = decoder.OrientedPixelWidth().ok()? != width;
        let pixels = wait(
            decoder
                .GetPixelDataTransformedAsync(
                    BitmapPixelFormat::Rgba8,
                    BitmapAlphaMode::Straight,
                    &transform,
                    ExifOrientationMode::RespectExifOrientation,
                    ColorManagementMode::ColorManageToSRgb,
                )
                .ok()?,
            deadline,
        )
        .ok()?
        .DetachPixelData()
        .ok()?;
        if pixels.len() != (w * h * 4) as usize || Instant::now() >= deadline {
            return None;
        }
        let mut bytes = Vec::new();
        let (w, h) = if swapped { (h, w) } else { (w, h) };
        let mut encoder = png::Encoder::new(&mut bytes, w, h);
        encoder.set_color(png::ColorType::Rgba);
        encoder.set_depth(png::BitDepth::Eight);
        encoder.set_compression(png::Compression::Fastest);
        encoder
            .write_header()
            .ok()?
            .write_image_data(&pixels)
            .ok()?;
        bytes
    };
    if bytes.len() > MAX_ARTWORK {
        return None;
    }
    Some(Artwork {
        key: digest(&bytes),
        mime: "image/png",
        bytes: Arc::new(bytes),
    })
}

struct MediaItem {
    title: String,
    artist: String,
    album: String,
    fingerprint: [u8; 32],
}
impl MediaItem {
    fn from_metadata(title: &str, artist: &str, album: &str, subtitle: &str, number: i32) -> Self {
        let mut hash = Sha256::new();
        for field in [title, artist, album, subtitle] {
            hash.update((field.len() as u64).to_le_bytes());
            hash.update(field.as_bytes());
        }
        hash.update(number.to_le_bytes());
        Self {
            title: media_text(title, 160),
            artist: media_text(artist, 96),
            album: media_text(album, 96),
            fingerprint: hash.finalize().into(),
        }
    }

    fn read(
        properties: &windows::Media::Control::GlobalSystemMediaTransportControlsSessionMediaProperties,
    ) -> Self {
        Self::from_metadata(
            &properties.Title().unwrap_or_default().to_string(),
            &properties.Artist().unwrap_or_default().to_string(),
            &properties.AlbumTitle().unwrap_or_default().to_string(),
            &properties.Subtitle().unwrap_or_default().to_string(),
            properties.TrackNumber().unwrap_or_default(),
        )
    }
}

#[derive(Default)]
struct Probe {
    identity: Option<IUnknown>,
    session_key: String,
    item_fingerprint: Option<[u8; 32]>,
    item_key: String,
    item_revision: u64,
    generation: u64,
    manager: Option<Manager>,
    artwork: Option<Artwork>,
    art_signature: String,
    art_at: Option<Instant>,
    retry_at: Option<Instant>,
    unsupported: bool,
}
impl Probe {
    fn identify(
        &mut self,
        session: &windows::Media::Control::GlobalSystemMediaTransportControlsSession,
    ) {
        let identity = session.cast::<IUnknown>().ok();
        if identity != self.identity || self.session_key.is_empty() {
            self.generation = self.generation.wrapping_add(1);
            self.session_key =
                digest(format!("{}:{}:{}", std::process::id(), now(), self.generation).as_bytes());
            self.identity = identity;
            self.item_fingerprint = None;
            self.item_key.clear();
            self.art_signature.clear();
            self.artwork = None;
            self.art_at = None;
        }
    }
    fn observe_item(&mut self, item: &MediaItem) {
        if self.item_fingerprint != Some(item.fingerprint) {
            self.item_fingerprint = Some(item.fingerprint);
            self.item_revision = self.item_revision.wrapping_add(1);
            self.item_key =
                digest(format!("{}:{}", self.session_key, self.item_revision).as_bytes());
        }
    }

    fn control(
        &mut self,
        expected: &str,
        item: Option<&str>,
        action: &str,
        deadline: Instant,
        authorize: &dyn Fn() -> Result<(), String>,
    ) -> Result<(), String> {
        if Instant::now() >= deadline {
            return Err("媒体操作超时，请检查电脑播放状态".into());
        }
        authorize()?;
        let manager = self.manager.as_ref().ok_or("媒体信息暂不可用")?;
        let session = manager.GetCurrentSession().map_err(|_| "媒体会话已改变")?;
        self.identify(&session);
        if expected != self.session_key {
            return Err("媒体会话已改变".into());
        }
        if let Some(key) = item {
            let properties = session
                .TryGetMediaPropertiesAsync()
                .and_then(|op| wait(op, deadline))
                .map_err(|_| "媒体信息暂不可用")?;
            self.observe_item(&MediaItem::read(&properties));
            if self.item_key != key {
                return Err("媒体曲目已改变".into());
            }
            let current = self
                .manager
                .as_ref()
                .and_then(|m| m.GetCurrentSession().ok())
                .ok_or("媒体会话已改变")?;
            self.identify(&current);
            if expected != self.session_key {
                return Err("媒体会话已改变".into());
            }
        }
        let info = session.GetPlaybackInfo().map_err(|_| "媒体信息暂不可用")?;
        let controls = info.Controls().map_err(|_| "媒体信息暂不可用")?;
        let playing = info.PlaybackStatus().ok() == Some(Playback::Playing);
        authorize()?;
        if Instant::now() >= deadline {
            return Err("媒体操作超时，请检查电脑播放状态".into());
        }
        if action == "play" && playing || action == "pause" && !playing {
            return Ok(());
        }
        let operation = match action {
            "previous" if controls.IsPreviousEnabled().unwrap_or(false) => {
                session.TrySkipPreviousAsync()
            }
            "next" if controls.IsNextEnabled().unwrap_or(false) => session.TrySkipNextAsync(),
            "playpause" | "pause" if playing && controls.IsPauseEnabled().unwrap_or(false) => {
                session.TryPauseAsync()
            }
            "playpause" | "play" if !playing && controls.IsPlayEnabled().unwrap_or(false) => {
                session.TryPlayAsync()
            }
            "playpause" | "play" | "pause"
                if controls.IsPlayPauseToggleEnabled().unwrap_or(false) =>
            {
                session.TryTogglePlayPauseAsync()
            }
            _ => return Err("当前播放器不支持此操作".into()),
        }
        .map_err(|_| "媒体操作未能完成")?;
        match wait(operation, deadline) {
            Ok(true) => Ok(()),
            Ok(false) => Err("当前播放器拒绝了此操作".into()),
            Err(_) => Err("媒体操作超时，请检查电脑播放状态".into()),
        }
    }
    fn media(&mut self, deadline: Instant) -> Value {
        if self.unsupported {
            return json!({"state":"unsupported"});
        }
        if self.retry_at.is_some_and(|at| Instant::now() < at) {
            return json!({"state":"unavailable"});
        }
        if self.manager.is_none() {
            match Manager::RequestAsync().and_then(|operation| wait(operation, deadline)) {
                Ok(manager) => {
                    self.manager = Some(manager);
                    self.retry_at = None;
                }
                Err(error) => {
                    self.artwork = None;
                    self.unsupported =
                        matches!(error.code().0 as u32, 0x80040154 | 0x80004001 | 0x80004002);
                    self.retry_at = Some(Instant::now() + Duration::from_secs(5));
                    return json!({"state":if self.unsupported{"unsupported"}else{"unavailable"}});
                }
            }
        }
        let manager = self.manager.as_ref().unwrap();
        let session = match manager.GetCurrentSession() {
            Ok(session) => session,
            Err(error) => {
                self.identity = None;
                self.session_key.clear();
                self.artwork = None;
                self.art_signature.clear();
                let empty = error.code().is_ok();
                if !empty {
                    self.manager = None;
                    self.retry_at = Some(Instant::now() + Duration::from_secs(5));
                }
                return json!({"state":if empty{"empty"}else{"unavailable"}});
            }
        };
        self.identify(&session);
        let properties = match session
            .TryGetMediaPropertiesAsync()
            .and_then(|operation| wait(operation, deadline))
        {
            Ok(value) => value,
            Err(_) => {
                self.manager = None;
                self.retry_at = Some(Instant::now() + Duration::from_secs(5));
                self.artwork = None;
                return json!({"state":"unavailable"});
            }
        };
        let source = session
            .SourceAppUserModelId()
            .map(|v| v.to_string())
            .unwrap_or_default();
        let item = MediaItem::read(&properties);
        self.observe_item(&item);
        let thumbnail = properties.Thumbnail().ok();
        if thumbnail.is_none() {
            self.artwork = None;
            self.art_at = None;
            self.art_signature.clear();
        } else if self.item_key != self.art_signature
            || self.art_at.is_none_or(|at| {
                at.elapsed() > Duration::from_secs(if self.artwork.is_some() { 30 } else { 5 })
            })
        {
            self.artwork = None;
            self.art_signature.clone_from(&self.item_key);
            self.art_at = Some(Instant::now());
            self.artwork = thumbnail
                .as_ref()
                .and_then(|reference| read_cover(reference, deadline));
        }
        let info = session.GetPlaybackInfo().ok();
        let playing =
            info.as_ref().and_then(|i| i.PlaybackStatus().ok()) == Some(Playback::Playing);
        let controls = info.as_ref().and_then(|i| i.Controls().ok());
        let mut position = None;
        let mut duration = None;
        if let Ok(timeline) = session.GetTimelineProperties() {
            if let (Ok(start), Ok(end), Ok(point)) = (
                timeline.StartTime(),
                timeline.EndTime(),
                timeline.Position(),
            ) {
                let updated = timeline
                    .LastUpdatedTime()
                    .map(|v| v.UniversalTime / 10000 - 11_644_473_600_000)
                    .unwrap_or(0);
                let rate = info
                    .as_ref()
                    .and_then(|value| value.PlaybackRate().ok())
                    .and_then(|value| value.Value().ok());
                if let Some((value, length)) = timeline_position(
                    start.Duration / 10000,
                    end.Duration / 10000,
                    point.Duration / 10000,
                    updated,
                    now() as i64,
                    playing,
                    rate,
                ) {
                    position = Some(value);
                    duration = Some(length);
                }
            }
        }
        json!({"state":"ready","session":self.session_key,"app":app_name(&source),"item":self.item_key,"title":item.title,"artist":item.artist,"album":item.album,"playing":playing,
            "positionMs":position,"durationMs":duration,"artwork":self.artwork.as_ref().map(|art|art.key.clone()),
            "controls":{"playpause":controls.as_ref().is_some_and(|c|c.IsPlayPauseToggleEnabled().unwrap_or(false)||if playing{c.IsPauseEnabled().unwrap_or(false)}else{c.IsPlayEnabled().unwrap_or(false)}),
            "previous":controls.as_ref().is_some_and(|c|c.IsPreviousEnabled().unwrap_or(false)),"next":controls.as_ref().is_some_and(|c|c.IsNextEnabled().unwrap_or(false))}})
    }
}
static SHARED: OnceLock<Monitor> = OnceLock::new();
impl Default for Monitor {
    fn default() -> Self {
        SHARED.get_or_init(Self::start).clone()
    }
}
impl Monitor {
    fn start() -> Self {
        let cache = Arc::new(Mutex::new(Cache {
            value: json!({"version":1,"timestamp":now(),"media":{"state":"loading"},"volume":{"state":"loading"}}),
            artwork: None,
            requested: None,
            updated: Instant::now(),
            volume_revision: 0,
        }));
        let (refresh, receiver) = mpsc::sync_channel(8);
        let shared = cache.clone();
        let spawned = std::thread::Builder::new()
            .name("plumelink-hub-av".into())
            .spawn(move || {
                let initialized = unsafe { RoInitialize(RO_INIT_MULTITHREADED) }.is_ok();
                let mut probe = Probe::default();
                while let Ok(work) = receiver.recv() {
                    if let Work::Control {
                        session,
                        item,
                        action,
                        deadline,
                        authorize,
                        reply,
                    } = work
                    {
                        if reply.is_closed() {
                            continue;
                        }
                        let result = if initialized {
                            probe.control(
                                &session,
                                item.as_deref(),
                                &action,
                                deadline,
                                authorize.as_ref(),
                            )
                        } else {
                            Err("媒体信息暂不可用".into())
                        };
                        let _ = reply.send(result);
                    }
                    let revision = shared
                        .lock()
                        .map(|state| state.volume_revision)
                        .unwrap_or(0);
                    let audio = if initialized {
                        volume()
                    } else {
                        json!({"state":"unavailable"})
                    };
                    if let Ok(mut state) = shared.lock() {
                        if state.volume_revision == revision {
                            state.value["volume"] = audio;
                        }
                        state.value["timestamp"] = json!(now());
                    }
                    let media = if initialized {
                        probe.media(Instant::now() + Duration::from_millis(1800))
                    } else {
                        json!({"state":"unsupported"})
                    };
                    let revision = shared
                        .lock()
                        .map(|state| state.volume_revision)
                        .unwrap_or(0);
                    let audio = if initialized {
                        volume()
                    } else {
                        json!({"state":"unavailable"})
                    };
                    if let Ok(mut state) = shared.lock() {
                        let audio = if state.volume_revision == revision {
                            audio
                        } else {
                            state.value["volume"].clone()
                        };
                        state.value =
                            json!({"version":1,"timestamp":now(),"media":media,"volume":audio});
                        state.artwork = probe.artwork.clone();
                        state.requested = Some(Instant::now());
                        state.updated = Instant::now();
                    }
                }
                drop(probe);
                if initialized {
                    unsafe { RoUninitialize() };
                }
            });
        if spawned.is_err() {
            cache.lock().unwrap().value = json!({"version":1,"media":{"state":"unavailable"},"volume":{"state":"unavailable"}});
        }
        Self { cache, refresh }
    }
}
impl Monitor {
    pub async fn control(
        &self,
        session: String,
        action: String,
        authorize: impl Fn() -> Result<(), String> + Send + 'static,
    ) -> Result<(), String> {
        self.control_item(session, None, action, authorize).await
    }
    pub async fn control_item(
        &self,
        session: String,
        item: Option<String>,
        action: String,
        authorize: impl Fn() -> Result<(), String> + Send + 'static,
    ) -> Result<(), String> {
        if session.len() != 32
            || !session.bytes().all(|b| b.is_ascii_hexdigit())
            || !["previous", "playpause", "play", "pause", "next"].contains(&action.as_str())
        {
            return Err("媒体请求无效".into());
        }
        let (reply, result) = tokio::sync::oneshot::channel();
        let deadline = Instant::now() + Duration::from_millis(2500);
        self.refresh
            .try_send(Work::Control {
                session,
                item,
                action,
                deadline,
                authorize: Box::new(authorize),
                reply,
            })
            .map_err(|_| "媒体操作繁忙")?;
        tokio::time::timeout(Duration::from_millis(2600), result)
            .await
            .map_err(|_| "媒体操作超时，请检查电脑播放状态")?
            .map_err(|_| "媒体信息暂不可用")?
    }
    pub fn snapshot(&self) -> Value {
        let mut cache = self.cache.lock().unwrap_or_else(|e| e.into_inner());
        if cache
            .requested
            .is_none_or(|at| at.elapsed() >= Duration::from_millis(650))
            && self.refresh.try_send(Work::Refresh).is_ok()
        {
            cache.requested = Some(Instant::now());
        }
        cache.snapshot()
    }
    pub fn artwork(&self, key: &str) -> Option<Artwork> {
        let cache = self.cache.lock().ok()?;
        if !cache.fresh() {
            return None;
        }
        cache.artwork.as_ref().filter(|art| art.key == key).cloned()
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn timeline_respects_speed_pause_and_relative_start() {
        assert_eq!(
            timeline_position(5000, 65000, 15000, 10000, 12000, true, Some(2.0)),
            Some((14000, 60000))
        );
        assert_eq!(
            timeline_position(0, 60000, 10000, 10000, 12000, true, Some(0.5)),
            Some((11000, 60000))
        );
        assert_eq!(
            timeline_position(0, 60000, 10000, 10000, 12000, false, Some(2.0)),
            Some((10000, 60000))
        );
        assert_eq!(
            timeline_position(0, 60000, 10000, 10000, 12000, true, Some(-1.0)),
            Some((8000, 60000))
        );
    }
    #[test]
    fn timeline_rejects_missing_ranges_and_bounds_bad_timestamps() {
        assert!(timeline_position(10, 10, 10, 100, 200, true, None).is_none());
        assert!(timeline_position(0, 604800001, 10, 100, 200, true, None).is_none());
        assert_eq!(
            timeline_position(0, 60000, 59000, 10000, 12000, true, Some(2.0)),
            Some((60000, 60000))
        );
        assert_eq!(
            timeline_position(0, 60000, 10000, 20000, 10000, true, Some(f64::NAN)),
            Some((10000, 60000))
        );
        assert_eq!(
            timeline_position(0, 60000, 10000, 10000, 12000, true, None),
            Some((12000, 60000))
        );
    }
    #[test]
    fn stale_worker_results_are_not_presented_as_current() {
        let mut cache = Cache {
            value: json!({"version":1,"media":{"state":"ready","title":"Old track"},"volume":{"state":"ready","level":40}}),
            artwork: None,
            requested: None,
            updated: Instant::now(),
            volume_revision: 0,
        };
        assert_eq!(cache.snapshot()["media"]["title"], "Old track");
        cache.updated = Instant::now() - Duration::from_secs(11);
        let result = cache.snapshot();
        assert_eq!(result["media"]["state"], "unavailable");
        assert_eq!(result["volume"]["state"], "unavailable");
        assert!(result["media"].get("title").is_none());
    }
    #[test]
    #[ignore = "briefly writes and restores the current Windows output volume"]
    fn live_absolute_volume_roundtrip() {
        struct Apartment;
        impl Drop for Apartment {
            fn drop(&mut self) {
                unsafe { RoUninitialize() };
            }
        }
        struct Restore(IAudioEndpointVolume, f32);
        impl Drop for Restore {
            fn drop(&mut self) {
                let _ = unsafe { self.0.SetMasterVolumeLevelScalar(self.1, &GUID::zeroed()) };
            }
        }
        unsafe { RoInitialize(RO_INIT_MULTITHREADED) }.expect("COM initialization failed");
        let _apartment = Apartment;
        let (audio, id) = endpoint().expect("no playback endpoint");
        let original = unsafe { audio.GetMasterVolumeLevelScalar() }.expect("volume read failed");
        let _restore = Restore(audio.clone(), original);
        let target = (original.clamp(0.0, 1.0) * 100.0).round() as u8;
        assert!(set_volume(target, &"0".repeat(32)).is_err());
        set_volume(target, &id).expect("device-bound volume write failed");
        let actual = unsafe { audio.GetMasterVolumeLevelScalar() }.expect("volume readback failed");
        assert!((actual - f32::from(target) / 100.0).abs() < 0.0001);
    }
    #[test]
    fn track_actions_follow_observed_items_with_identical_display_metadata() {
        let mut probe = Probe::default();
        let first = MediaItem::from_metadata(r"C:\First\Track.wav", "", "", "", 1);
        let other = MediaItem::from_metadata(r"C:\Second\Track.wav", "", "", "", 1);
        assert_eq!(first.title, other.title);
        probe.observe_item(&first);
        let first_key = probe.item_key.clone();
        probe.observe_item(&first);
        assert_eq!(probe.item_key, first_key);
        probe.observe_item(&other);
        assert_ne!(probe.item_key, first_key);
        probe.observe_item(&first);
        assert_ne!(probe.item_key, first_key);

        let prefix = "曲".repeat(160);
        let a = MediaItem::from_metadata(&format!("{prefix} A"), "", "", "", 0);
        let b = MediaItem::from_metadata(&format!("{prefix} B"), "", "", "", 0);
        assert_eq!(a.title, b.title);
        assert_ne!(a.fingerprint, b.fingerprint);
    }

    #[test]
    fn identifiers_are_opaque_and_display_names_are_bounded() {
        assert_eq!(app_name("C:\\Apps\\Player.exe"), "Player.exe");
        assert_eq!(app_name("Company.Player_abc!App"), "Company.Player_abc");
        assert_eq!(clean("a\nb\0c", 2), "ab");
        assert_eq!(digest(b"endpoint").len(), 32);
        assert_eq!(media_text("C:\\Private\\song.mp3", 160), "song.mp3");
        assert_eq!(media_text("file:///C:/Private/song.mp3", 160), "song.mp3");
    }
    #[test]
    fn native_reads_are_bounded_and_do_not_block_the_caller() {
        let monitor = Monitor::default();
        let start = Instant::now();
        let first = monitor.snapshot();
        assert!(start.elapsed() < Duration::from_millis(100));
        assert!(first.to_string().len() < 4096);
        let until = Instant::now() + Duration::from_secs(5);
        loop {
            std::thread::sleep(Duration::from_millis(50));
            let sample = monitor.snapshot();
            if sample["media"]["state"] != "loading" {
                assert!(sample.to_string().len() < 4096);
                assert!(!sample.to_string().contains(":\\\\"));
                break;
            }
            assert!(Instant::now() < until);
        }
    }
}
