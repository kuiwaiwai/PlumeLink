use crate::hub_layout::{Library, Plan};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    collections::{HashMap, HashSet},
    io::{Read, Write},
    sync::{Arc, Mutex},
    time::{Duration, Instant},
};

pub type Shared = Arc<Mutex<Exchange>>;
const MAX_TRANSFER: usize = 128 * 1024 * 1024;
#[derive(Clone, Deserialize, Serialize, PartialEq, Eq, Hash)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct AssetKey {
    pub kind: String,
    pub id: String,
}
impl AssetKey {
    pub fn valid(&self) -> bool {
        ["image", "pet"].contains(&self.kind.as_str()) && crate::pet_assets::valid_id(&self.id)
    }
    pub fn limit(&self) -> usize {
        if self.kind == "image" {
            crate::image_assets::MAX_ASSET_BYTES
        } else {
            crate::pet_assets::MAX_ASSET_BYTES
        }
    }
}
pub fn assets(plans: &[Plan]) -> Vec<AssetKey> {
    let mut result = HashSet::new();
    for plan in plans {
        for pages in [
            plan.document.get("pages"),
            plan.document.get("backup").and_then(|b| b.get("pages")),
        ]
        .into_iter()
        .flatten()
        {
            for page in pages.as_array().into_iter().flatten() {
                for widget in page["widgets"].as_array().into_iter().flatten() {
                    for (field, kind) in [("imageAsset", "image"), ("petAsset", "pet")] {
                        if let Some(id) = widget["options"][field].as_str() {
                            result.insert(AssetKey {
                                kind: kind.into(),
                                id: id.into(),
                            });
                        }
                    }
                }
            }
        }
    }
    let mut result: Vec<_> = result.into_iter().collect();
    result.sort_by(|a, b| (&a.kind, &a.id).cmp(&(&b.kind, &b.id)));
    result
}

struct Peer {
    seen: Instant,
    count: usize,
}
struct Partial {
    key: AssetKey,
    file: std::fs::File,
    path: std::path::PathBuf,
    size: usize,
    written: usize,
}
struct Job {
    owner: String,
    touched: Instant,
    library: Option<Library>,
    selected: Vec<String>,
    requested: Vec<AssetKey>,
    received: HashSet<AssetKey>,
    partial: Option<Partial>,
    bytes: usize,
    error: String,
    directory: tempfile::TempDir,
}
pub struct Exchange {
    peers: HashMap<String, Peer>,
    jobs: HashMap<String, Job>,
    next: u64,
}
impl Exchange {
    pub fn prune(&mut self, permitted: &HashSet<String>) {
        self.expire();
        self.jobs.retain(|_, job| permitted.contains(&job.owner));
        self.peers.retain(|owner, _| permitted.contains(owner));
    }
    pub fn clear(&mut self) { self.jobs.clear(); self.peers.clear(); }
    pub fn new() -> Shared {
        Arc::new(Mutex::new(Self {
            peers: HashMap::new(),
            jobs: HashMap::new(),
            next: 0,
        }))
    }
    fn expire(&mut self) {
        self.jobs
            .retain(|_, job| job.touched.elapsed() < Duration::from_secs(120));
        self.peers
            .retain(|_, peer| peer.seen.elapsed() < Duration::from_secs(300));
    }
    pub fn peers(&mut self) -> HashMap<String, (bool, usize)> {
        self.expire();
        self.peers
            .iter()
            .map(|(id, p)| {
                (
                    id.clone(),
                    (p.seen.elapsed() < Duration::from_secs(15), p.count),
                )
            })
            .collect()
    }
    pub fn begin(&mut self, owner: &str) -> Result<String, String> {
        self.expire();
        if !self
            .peers
            .get(owner)
            .is_some_and(|p| p.seen.elapsed() < Duration::from_secs(15))
        {
            return Err("请在所选 Android 设备上打开羽连后重试。".into());
        }
        self.jobs.retain(|_, job| job.owner != owner);
        if self.jobs.len() >= 2 {
            return Err("已有方案传输正在进行，请稍后重试。".into());
        }
        self.next = self.next.wrapping_add(1);
        let key = hex::encode(Sha256::digest(format!(
            "{owner}:{}:{:?}",
            self.next,
            Instant::now()
        )))[..16]
            .to_owned();
        let directory = tempfile::Builder::new()
            .prefix("plumelink-hub-")
            .tempdir()
            .map_err(|_| "无法创建方案传输缓存")?;
        self.jobs.insert(
            key.clone(),
            Job {
                owner: owner.into(),
                touched: Instant::now(),
                library: None,
                selected: vec![],
                requested: vec![],
                received: HashSet::new(),
                partial: None,
                bytes: 0,
                error: String::new(),
                directory,
            },
        );
        Ok(key)
    }
    pub fn owner(&self, key: &str) -> Option<&str> {
        self.jobs.get(key).map(|job| job.owner.as_str())
    }
    pub fn cancel(&mut self, key: &str) {
        self.jobs.remove(key);
    }
    pub fn tasks(&mut self, owner: &str, count: usize) -> serde_json::Value {
        self.expire();
        if self.peers.len() < 32 || self.peers.contains_key(owner) {
            self.peers.insert(
                owner.into(),
                Peer {
                    seen: Instant::now(),
                    count: count.min(16),
                },
            );
        }
        if let Some((id, job)) = self.jobs.iter_mut().find(|(_, job)| job.owner == owner) {
            if !job.error.is_empty() {
                return serde_json::json!({});
            }
            if job.library.is_none() {
                return serde_json::json!({"id":id,"action":"catalog"});
            }
            if let Some(asset) = job
                .requested
                .iter()
                .find(|asset| !job.received.contains(*asset))
            {
                let offset = job
                    .partial
                    .as_ref()
                    .filter(|p| p.key == *asset)
                    .map_or(0, |p| p.written);
                return serde_json::json!({"id":id,"action":"asset","asset":asset,"offset":offset});
            }
        }
        serde_json::json!({})
    }
    fn job(&mut self, key: &str, owner: Option<&str>) -> Result<&mut Job, String> {
        self.expire();
        let job = self
            .jobs
            .get_mut(key)
            .ok_or("方案传输已结束，请重新选择设备。")?;
        if owner.is_some_and(|owner| owner != job.owner) {
            return Err("此设备无权访问该方案传输".into());
        }
        job.touched = Instant::now();
        Ok(job)
    }
    pub fn catalog(&mut self, key: &str, owner: &str, library: Library) -> Result<(), String> {
        if !library.valid() {
            return Err("HuB 方案超出限制或包含无效内容".into());
        }
        let job = self.job(key, Some(owner))?;
        if job.library.is_none() {
            job.library = Some(library);
        }
        Ok(())
    }
    pub fn status(&mut self, key: &str) -> Result<serde_json::Value, String> {
        let job = self.job(key, None)?;
        Ok(
            serde_json::json!({"plans":job.library.as_ref().map(|l|l.plans.iter().map(|p|serde_json::json!({"id":p.id,"name":p.name})).collect::<Vec<_>>()),"error":job.error,"ready":!job.selected.is_empty()&&job.requested.iter().all(|asset|job.received.contains(asset)),"received":job.received.len(),"total":job.requested.len()}),
        )
    }
    pub fn prepare(
        &mut self,
        key: &str,
        ids: Vec<String>,
        present: &HashSet<AssetKey>,
    ) -> Result<(), String> {
        let job = self.job(key, None)?;
        let library = job
            .library
            .as_ref()
            .ok_or("尚未收到手机方案，请稍后重试。")?;
        if ids.is_empty()
            || ids.len() > 16
            || ids.iter().collect::<HashSet<_>>().len() != ids.len()
            || ids
                .iter()
                .any(|id| !library.plans.iter().any(|p| &p.id == id))
        {
            return Err("请选择需要导入的方案".into());
        }
        let plans: Vec<_> = library
            .plans
            .iter()
            .filter(|p| ids.contains(&p.id))
            .cloned()
            .collect();
        job.requested = assets(&plans);
        job.received = job
            .requested
            .iter()
            .filter(|asset| present.contains(*asset))
            .cloned()
            .collect();
        job.selected = ids;
        job.partial = None;
        job.bytes = 0;
        job.error.clear();
        Ok(())
    }
    pub fn plan_assets(&mut self, key: &str, ids: &[String]) -> Result<Vec<AssetKey>, String> {
        let job = self.job(key, None)?;
        Ok(assets(
            &job.library
                .as_ref()
                .ok_or("尚未收到手机方案，请稍后重试。")?
                .plans
                .iter()
                .filter(|p| ids.contains(&p.id))
                .cloned()
                .collect::<Vec<_>>(),
        ))
    }
    pub fn fail(&mut self, key: &str, owner: &str, message: String) -> Result<(), String> {
        let job = self.job(key, Some(owner))?;
        job.error = message
            .chars()
            .filter(|c| !c.is_control())
            .take(180)
            .collect();
        job.partial = None;
        Ok(())
    }
    pub fn chunk(
        &mut self,
        key: &str,
        owner: &str,
        asset: AssetKey,
        offset: usize,
        size: usize,
        bytes: &[u8],
    ) -> Result<Option<(AssetKey, Vec<u8>)>, String> {
        let job = self.job(key, Some(owner))?;
        if !asset.valid()
            || !job.requested.contains(&asset)
            || size == 0
            || size > asset.limit()
            || bytes.is_empty()
            || bytes.len() > 256 * 1024
        {
            return Err("方案素材分块无效".into());
        }
        if job.received.contains(&asset) {
            return Ok(None);
        }
        if offset == 0 && job.partial.is_none() {
            let path = job.directory.path().join("asset.part");
            let file = std::fs::OpenOptions::new()
                .create(true)
                .truncate(true)
                .write(true)
                .read(true)
                .open(&path)
                .map_err(|_| "无法写入方案素材缓存")?;
            job.partial = Some(Partial {
                key: asset.clone(),
                file,
                path,
                size,
                written: 0,
            });
        }
        let part = job.partial.as_mut().ok_or("方案素材分块顺序无效")?;
        if part.key != asset
            || part.size != size
            || part.written != offset
            || bytes.len() > size - offset
            || job
                .bytes
                .checked_add(bytes.len())
                .is_none_or(|n| n > MAX_TRANSFER)
        {
            return Err("方案素材分块顺序无效或超过传输限制".into());
        }
        part.file
            .write_all(bytes)
            .map_err(|_| "无法写入方案素材缓存")?;
        part.written += bytes.len();
        job.bytes += bytes.len();
        if part.written != size {
            return Ok(None);
        }
        let mut part = job.partial.take().unwrap();
        part.file.flush().map_err(|_| "无法写入方案素材缓存")?;
        drop(part.file);
        let file = std::fs::File::open(&part.path).map_err(|_| "无法读取方案素材缓存")?;
        let mut result = Vec::with_capacity(size);
        file.take((size + 1) as u64)
            .read_to_end(&mut result)
            .map_err(|_| "无法读取方案素材缓存")?;
        if result.len() != size || hex::encode(Sha256::digest(&result)) != asset.id {
            return Err("方案素材校验失败，请重试。".into());
        }
        Ok(Some((asset, result)))
    }
    pub fn accepted(&mut self, key: &str, asset: AssetKey) -> Result<(), String> {
        self.job(key, None)?.received.insert(asset);
        Ok(())
    }
    pub fn finish(&mut self, key: &str) -> Result<Vec<Plan>, String> {
        let job = self.job(key, None)?;
        if !job.error.is_empty() {
            return Err(job.error.clone());
        }
        if job.selected.is_empty()
            || job
                .requested
                .iter()
                .any(|asset| !job.received.contains(asset))
        {
            return Err("方案素材尚未接收完成".into());
        }
        let plans = job
            .library
            .as_ref()
            .unwrap()
            .plans
            .iter()
            .filter(|p| job.selected.contains(&p.id))
            .cloned()
            .collect();
        self.jobs.remove(key);
        Ok(plans)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn library() -> Library {
        Library {
            version: 1,
            revision: 1,
            plans: vec![Plan {
                id: "1111111111111111".into(),
                name: "Phone".into(),
                document: serde_json::from_str::<serde_json::Value>(include_str!(
                    "../../shared/hub/cases.json"
                ))
                .unwrap()[0]["document"]
                    .clone(),
            }],
            sync: None,
        }
    }
    #[test]
    fn selected_device_ownership_and_expiry() {
        let shared = Exchange::new();
        let mut e = shared.lock().unwrap();
        assert!(e.begin("a").is_err());
        e.tasks("a", 3);
        let job = e.begin("a").unwrap();
        assert!(e.catalog(&job, "b", library()).is_err());
        e.catalog(&job, "a", library()).unwrap();
        e.prepare(&job, vec!["1111111111111111".into()], &HashSet::new())
            .unwrap();
        assert_eq!(e.finish(&job).unwrap().len(), 1);
        assert!(e.owner(&job).is_none());
        let job = e.begin("a").unwrap();
        e.jobs.get_mut(&job).unwrap().touched = Instant::now() - Duration::from_secs(121);
        assert_eq!(e.tasks("a", 3), serde_json::json!({}));
        assert!(e.owner(&job).is_none());
    }
    #[test]
    fn chunked_assets_validate_hash_sequence_and_release_temporary_files() {
        let shared = Exchange::new();
        let mut e = shared.lock().unwrap();
        e.tasks("a", 1);
        let job = e.begin("a").unwrap();
        e.catalog(&job, "a", library()).unwrap();
        let bytes = vec![42; 300_000];
        let asset = AssetKey {
            kind: "image".into(),
            id: hex::encode(Sha256::digest(&bytes)),
        };
        let path = e.jobs[&job].directory.path().to_path_buf();
        e.jobs.get_mut(&job).unwrap().requested = vec![asset.clone()];
        e.jobs.get_mut(&job).unwrap().selected = vec!["1111111111111111".into()];
        assert!(e
            .chunk(&job, "b", asset.clone(), 0, bytes.len(), &bytes[..100])
            .is_err());
        assert!(e
            .chunk(&job, "a", asset.clone(), 0, bytes.len(), &bytes[..200_000])
            .unwrap()
            .is_none());
        assert!(e
            .chunk(&job, "a", asset.clone(), 1, bytes.len(), &bytes[..100])
            .is_err());
        let (_, received) = e
            .chunk(
                &job,
                "a",
                asset.clone(),
                200_000,
                bytes.len(),
                &bytes[200_000..],
            )
            .unwrap()
            .unwrap();
        assert_eq!(received, bytes);
        assert!(e.finish(&job).is_err());
        e.accepted(&job, asset).unwrap();
        assert_eq!(e.finish(&job).unwrap().len(), 1);
        assert!(!path.exists());
    }
    #[test]
    fn bounded_jobs_and_failed_hashes_do_not_complete() {
        let shared = Exchange::new();
        let mut e = shared.lock().unwrap();
        for id in ["a", "b", "c"] {
            e.tasks(id, 1);
        }
        let job = e.begin("a").unwrap();
        e.begin("b").unwrap();
        assert!(e.begin("c").is_err());
        e.catalog(&job, "a", library()).unwrap();
        let asset = AssetKey {
            kind: "image".into(),
            id: "a".repeat(64),
        };
        e.jobs.get_mut(&job).unwrap().requested = vec![asset.clone()];
        assert!(e.chunk(&job, "a", asset, 0, 1, &[0]).is_err());
        e.fail(&job, "a", "bad image".into()).unwrap();
        assert!(e.finish(&job).is_err());
        e.cancel(&job);
        assert!(e.begin("c").is_ok());
    }
}
