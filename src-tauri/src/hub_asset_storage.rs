use serde::Serialize;
use std::{
    collections::{HashMap, HashSet},
    path::Path,
    time::Duration,
};
#[derive(Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Stats {
    pub bytes: u64,
    pub count: usize,
    pub reclaimable_bytes: u64,
    pub reclaimable_count: usize,
    pub removed_bytes: u64,
}
pub fn maintain(
    directory: Option<&Path>,
    memory: &mut HashMap<String, Vec<u8>>,
    protected: &HashSet<String>,
    remove: bool,
    age: Duration,
) -> Stats {
    let mut result = Stats::default();
    if let Some(directory) = directory {
        if let Ok(entries) = std::fs::read_dir(directory) {
            for entry in entries.flatten() {
                let Some(name) = entry.file_name().to_str().map(str::to_owned) else {
                    continue;
                };
                let Some(id) = name
                    .strip_suffix(".bin")
                    .filter(|id| crate::pet_assets::valid_id(id))
                else {
                    continue;
                };
                if !entry
                    .file_type()
                    .is_ok_and(|kind| kind.is_file() && !kind.is_symlink())
                {
                    continue;
                }
                let Ok(info) = entry.metadata() else { continue };
                result.bytes = result.bytes.saturating_add(info.len());
                result.count += 1;
                if !protected.contains(id)
                    && info
                        .modified()
                        .ok()
                        .and_then(|t| t.elapsed().ok())
                        .is_some_and(|elapsed| elapsed >= age)
                {
                    result.reclaimable_bytes += info.len();
                    result.reclaimable_count += 1;
                    if remove && std::fs::remove_file(entry.path()).is_ok() {
                        result.removed_bytes += info.len();
                    }
                }
            }
        }
    } else {
        for (id, bytes) in memory.iter() {
            result.count += 1;
            result.bytes += bytes.len() as u64;
            if !protected.contains(id) {
                result.reclaimable_bytes += bytes.len() as u64;
                result.reclaimable_count += 1;
            }
        }
        if remove && age.is_zero() {
            memory.retain(|id, _| protected.contains(id));
            result.removed_bytes = result.reclaimable_bytes;
        }
    }
    result
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn cleanup_preserves_references_recent_files_and_unrelated_files() {
        let dir = tempfile::tempdir().unwrap();
        let keep = "a".repeat(64);
        let old = "b".repeat(64);
        let recent = "c".repeat(64);
        for id in [&keep, &old, &recent] {
            std::fs::write(dir.path().join(format!("{id}.bin")), [0; 128]).unwrap();
        }
        std::fs::write(dir.path().join("unrelated.bin"), [0; 128]).unwrap();
        let file = std::fs::File::options()
            .write(true)
            .open(dir.path().join(format!("{old}.bin")))
            .unwrap();
        file.set_times(
            std::fs::FileTimes::new()
                .set_modified(std::time::SystemTime::now() - Duration::from_secs(600)),
        )
        .unwrap();
        let protected = HashSet::from([keep.clone()]);
        let mut memory = HashMap::new();
        let stats = maintain(
            Some(dir.path()),
            &mut memory,
            &protected,
            true,
            Duration::from_secs(300),
        );
        assert_eq!(stats.count, 3);
        assert_eq!(stats.removed_bytes, 128);
        assert!(dir.path().join(format!("{keep}.bin")).exists());
        assert!(dir.path().join(format!("{recent}.bin")).exists());
        assert!(dir.path().join("unrelated.bin").exists());
        assert!(!dir.path().join(format!("{old}.bin")).exists());
    }
}
