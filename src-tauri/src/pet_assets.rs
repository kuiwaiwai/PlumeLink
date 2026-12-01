use base64::{engine::general_purpose::STANDARD, Engine};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{collections::HashMap, path::PathBuf};

pub const MAX_ASSET_BYTES: usize = 20 * 1024 * 1024;
const MAX_STORE_BYTES: u64 = 256 * 1024 * 1024;

#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct AssetInfo {
    pub id: String,
    pub width: u32,
    pub height: u32,
    pub version: u8,
    pub mime: String,
    pub size: usize,
}
pub struct Asset {
    pub info: AssetInfo,
    pub bytes: Vec<u8>,
}
pub struct Store {
    directory: Option<PathBuf>,
    memory: HashMap<String, Vec<u8>>,
}
pub fn valid_id(id: &str) -> bool {
    id.len() == 64 && id.bytes().all(|v| v.is_ascii_digit() || (b'a'..=b'f').contains(&v))
}
fn dimensions(bytes: &[u8]) -> Option<(&'static str, u32, u32)> {
    if bytes.starts_with(b"\x89PNG\r\n\x1a\n") && bytes.get(12..16)? == b"IHDR" {
        let width = u32::from_be_bytes(bytes.get(16..20)?.try_into().ok()?);
        let height = u32::from_be_bytes(bytes.get(20..24)?.try_into().ok()?);
        return Some(("image/png", width, height));
    }
    if bytes.get(0..4)? != b"RIFF" || bytes.get(8..12)? != b"WEBP" { return None; }
    let total = u32::from_le_bytes(bytes.get(4..8)?.try_into().ok()?) as usize;
    if total.checked_add(8)? != bytes.len() { return None; }
    let mut offset = 12usize;
    while offset.checked_add(8)? <= bytes.len() {
        let tag = bytes.get(offset..offset + 4)?;
        let size = u32::from_le_bytes(bytes.get(offset + 4..offset + 8)?.try_into().ok()?) as usize;
        let data = bytes.get(offset + 8..offset.checked_add(8)?.checked_add(size)?)?;
        let (width, height) = match tag {
            b"VP8X" if data.len() >= 10 && data[0] & 2 == 0 => {
                let word = |v: &[u8]| u32::from(v[0]) | u32::from(v[1]) << 8 | u32::from(v[2]) << 16;
                (word(&data[4..7]) + 1, word(&data[7..10]) + 1)
            }
            b"VP8L" if data.len() >= 5 && data[0] == 0x2f => (
                1 + u32::from(data[1]) + (u32::from(data[2] & 0x3f) << 8),
                1 + u32::from(data[2] >> 6) + (u32::from(data[3]) << 2) + (u32::from(data[4] & 15) << 10),
            ),
            b"VP8 " if data.len() >= 10 && data[3..6] == [0x9d, 1, 0x2a] => (
                u32::from(u16::from_le_bytes([data[6], data[7]]) & 0x3fff),
                u32::from(u16::from_le_bytes([data[8], data[9]]) & 0x3fff),
            ),
            _ => { offset = offset.checked_add(8)?.checked_add(size)?.checked_add(size & 1)?; continue; }
        };
        return Some(("image/webp", width, height));
    }
    None
}
pub fn inspect(bytes: &[u8]) -> Result<AssetInfo, String> {
    if bytes.is_empty() || bytes.len() > MAX_ASSET_BYTES { return Err("伙伴素材超过大小限制".into()); }
    let (mime, width, height) = dimensions(bytes).ok_or("伙伴素材无法读取")?;
    if !(384..=1536).contains(&width) || width % 192 != 0 { return Err("伙伴动画图尺寸无效".into()); }
    let version = if u64::from(height) * 1536 == u64::from(width) * 1872 { 1 }
        else if u64::from(height) * 1536 == u64::from(width) * 2288 { 2 }
        else { return Err("伙伴动画图尺寸无效".into()); };
    Ok(AssetInfo { id: hex::encode(Sha256::digest(bytes)), width, height, version, mime: mime.into(), size: bytes.len() })
}
impl Store {
    pub fn maintain(&mut self,protected:&std::collections::HashSet<String>,remove:bool,age:std::time::Duration)->crate::hub_asset_storage::Stats{crate::hub_asset_storage::maintain(self.directory.as_deref(),&mut self.memory,protected,remove,age)}
    pub fn new(directory: Option<PathBuf>) -> Self { Self { directory, memory: HashMap::new() } }
    pub fn put(&mut self, source: &str) -> Result<AssetInfo, String> {
        if source.len() > MAX_ASSET_BYTES.div_ceil(3) * 4 + 32 { return Err("伙伴素材超过大小限制".into()); }
        let (prefix, data) = source.split_once(',').ok_or("伙伴素材无法读取")?;
        if !["data:image/png;base64", "data:image/webp;base64"].contains(&prefix) { return Err("伙伴素材无法读取".into()); }
        let bytes = STANDARD.decode(data).map_err(|_| "伙伴素材无法读取")?;
        self.put_bytes(bytes)
    }
    pub fn put_bytes(&mut self,bytes:Vec<u8>)->Result<AssetInfo,String>{
        let info = inspect(&bytes)?;
        if let Some(directory) = &self.directory {
            std::fs::create_dir_all(directory).map_err(|_| "伙伴素材无法保存")?;
            let target = directory.join(format!("{}.bin", info.id));
            if self.read(&info.id).is_ok() { return Ok(info); }
            let total = std::fs::read_dir(directory).map_err(|_| "伙伴素材无法读取")?
                .filter_map(Result::ok).filter_map(|entry| entry.metadata().ok())
                .filter(|metadata| metadata.is_file()).map(|metadata| metadata.len()).sum::<u64>();
            if total.saturating_add(bytes.len() as u64) > MAX_STORE_BYTES { return Err("伙伴素材存储空间不足".into()); }
            use std::io::Write;
            let mut temporary = tempfile::NamedTempFile::new_in(directory).map_err(|_| "伙伴素材无法保存")?;
            temporary.write_all(&bytes).map_err(|_| "伙伴素材无法保存")?;
            temporary.as_file().sync_all().map_err(|_| "伙伴素材无法保存")?;
            temporary.persist(target).map_err(|_| "伙伴素材无法保存")?;
        } else {
            if self.memory.contains_key(&info.id) { return Ok(info); }
            let total: usize = self.memory.values().map(Vec::len).sum();
            if total.saturating_add(bytes.len()) as u64 > MAX_STORE_BYTES { return Err("伙伴素材存储空间不足".into()); }
            self.memory.insert(info.id.clone(), bytes);
        }
        Ok(info)
    }
    pub fn read(&self, id: &str) -> Result<Asset, String> {
        if !valid_id(id) { return Err("伙伴素材标识无效".into()); }
        let bytes = if let Some(directory) = &self.directory {
            use std::io::Read;
            let file = std::fs::File::open(directory.join(format!("{id}.bin"))).map_err(|_| "伙伴素材不存在，请重新导入")?;
            let mut bytes = Vec::new();
            file.take((MAX_ASSET_BYTES + 1) as u64).read_to_end(&mut bytes).map_err(|_| "伙伴素材无法读取")?;
            bytes
        } else { self.memory.get(id).cloned().ok_or("伙伴素材不存在，请重新导入")? };
        let info = inspect(&bytes)?;
        if info.id != id { return Err("伙伴素材校验失败，请重新导入".into()); }
        Ok(Asset { info, bytes })
    }
    pub fn data_url(&self, id: &str) -> Result<String, String> {
        let asset = self.read(id)?;
        Ok(format!("data:{};base64,{}", asset.info.mime, STANDARD.encode(asset.bytes)))
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    fn png(width:u32,height:u32)->Vec<u8>{
        let mut result=Vec::new();
        {let mut encoder=png::Encoder::new(&mut result,width,height);encoder.set_color(png::ColorType::Rgba);
        let mut writer=encoder.write_header().unwrap();writer.write_image_data(&vec![127;width as usize*height as usize*4]).unwrap();}
        result
    }
    fn source(bytes:&[u8])->String{format!("data:image/png;base64,{}",STANDARD.encode(bytes))}
    #[test]
    fn preserves_original_bytes_and_dimensions_across_reopening(){
        let directory=tempfile::tempdir().unwrap();let bytes=png(1536,2288);let input=source(&bytes);
        let info=Store::new(Some(directory.path().to_owned())).put(&input).unwrap();
        assert_eq!((info.width,info.height,info.version),(1536,2288,2));
        let reopened=Store::new(Some(directory.path().to_owned()));
        assert_eq!(reopened.read(&info.id).unwrap().bytes,bytes);
        assert_eq!(reopened.data_url(&info.id).unwrap(),input);
        std::fs::write(directory.path().join(format!("{}.bin",info.id)),png(768,1144)).unwrap();
        assert!(reopened.read(&info.id).is_err());
    }
    #[test]
    fn bounds_imports_and_reuses_identical_assets(){
        let bytes=png(384,468);let mut store=Store::new(None);let a=store.put(&source(&bytes)).unwrap();
        let b=store.put(&source(&bytes)).unwrap();assert_eq!(a.id,b.id);assert_eq!(store.memory.len(),1);
        assert!(store.read("../asset").is_err());assert!(store.read(&"F".repeat(64)).is_err());
        assert!(store.put("data:image/jpeg;base64,AA==").is_err());assert!(inspect(&png(192,208)).is_err());
        assert!(inspect(&vec![0;MAX_ASSET_BYTES+1]).is_err());
    }
    #[test]
    fn inspects_lossless_webp_without_reencoding(){
        let width=1535u32;let height=1871u32;
        let bits=width|(height<<14)|(1<<28);
        let mut bytes=b"RIFF".to_vec();bytes.extend_from_slice(&18u32.to_le_bytes());bytes.extend_from_slice(b"WEBPVP8L");
        bytes.extend_from_slice(&5u32.to_le_bytes());bytes.push(0x2f);bytes.extend_from_slice(&bits.to_le_bytes());bytes.push(0);
        let info=inspect(&bytes).unwrap();assert_eq!((info.width,info.height,info.version),(1536,1872,1));
    }
}
