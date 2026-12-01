use base64::{engine::general_purpose::STANDARD, Engine};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{collections::HashMap, path::PathBuf};

pub const MAX_STATIC_BYTES: usize = 5 * 1024 * 1024 / 2;
pub const MAX_ASSET_BYTES: usize = 7 * 1024 * 1024 / 2;
const MAX_STORE_BYTES: u64 = 1024 * 1024 * 1024;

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
fn inspect(bytes: &[u8]) -> Result<AssetInfo, String> {
    let gif=bytes.starts_with(b"GIF87a")||bytes.starts_with(b"GIF89a");
    if bytes.is_empty() || bytes.len() > if gif {MAX_ASSET_BYTES}else{MAX_STATIC_BYTES} { return Err(if gif {"GIF 文件不能超过 3.5 MB。"}else{"图片文件不能超过 2.5 MB。"}.into()); }
    let (mime, width, height) = if bytes.starts_with(b"\x89PNG\r\n\x1a\n") && bytes.get(12..16)==Some(b"IHDR") {
        let width=u32::from_be_bytes(bytes.get(16..20).ok_or("图片无法读取，请重新选择。")?.try_into().unwrap());
        let height=u32::from_be_bytes(bytes.get(20..24).ok_or("图片无法读取，请重新选择。")?.try_into().unwrap());
        ("image/png",width,height)
    } else if bytes.starts_with(b"GIF87a") || bytes.starts_with(b"GIF89a") {
        let (width,height)=inspect_gif(bytes).ok_or("GIF 无效或超过尺寸、动画负载限制。")?;
        ("image/gif",width,height)
    } else { return Err("图片无法读取，请重新选择。".into()); };
    if width==0 || height==0 || width>1000 || height>1000 {
        return Err("图片宽度和高度均不能超过 1000 像素。".into());
    }
    Ok(AssetInfo{id:hex::encode(Sha256::digest(bytes)),width,height,version:1,mime:mime.into(),size:bytes.len()})
}
fn inspect_gif(bytes:&[u8])->Option<(u32,u32)>{
    let word=|p:usize|Some(u32::from(u16::from_le_bytes(bytes.get(p..p+2)?.try_into().ok()?)));
    let (width,height)=(word(6)?,word(8)?);
    if width==0||height==0||width>1000||height>1000{return None;}
    let table=|v:u8|if v&128!=0 {3usize*(1usize<<((v&7)+1))}else{0};
    let mut p=13+table(*bytes.get(10)?);let mut frames=0u64;
    let skip=|p:&mut usize|->Option<()> {loop{let n=usize::from(*bytes.get(*p)?);*p+=1;if n==0{return Some(());}bytes.get(*p..(*p).checked_add(n)?)?;*p+=n;}};
    loop{let tag=*bytes.get(p)?;p+=1;match tag{
        59 if frames>0=>return Some((width,height)),
        33=>{p+=1;skip(&mut p)?;},
        44=>{let(x,y,w,h)=(word(p)?,word(p+2)?,word(p+4)?,word(p+6)?);if w==0||h==0||x+w>width||y+h>height{return None;}
            frames+=1;if frames>600||frames*u64::from(width)*u64::from(height)>512*1024*1024{return None;}
            p+=9+table(*bytes.get(p+8)?);p+=1;skip(&mut p)?;},
        _=>return None,
    }}
}
impl Store {
    pub fn maintain(&mut self,protected:&std::collections::HashSet<String>,remove:bool,age:std::time::Duration)->crate::hub_asset_storage::Stats{crate::hub_asset_storage::maintain(self.directory.as_deref(),&mut self.memory,protected,remove,age)}
    pub fn new(directory: Option<PathBuf>) -> Self { Self { directory, memory: HashMap::new() } }
    pub fn put(&mut self, source: &str) -> Result<AssetInfo, String> {
        if source.len() > MAX_ASSET_BYTES.div_ceil(3) * 4 + 32 { return Err("图片素材超过大小限制".into()); }
        let (prefix, data) = source.split_once(',').ok_or("图片素材无法读取")?;
        if !["data:image/png;base64", "data:image/gif;base64"].contains(&prefix) { return Err("图片素材无法读取".into()); }
        let bytes = STANDARD.decode(data).map_err(|_| "图片素材无法读取")?;
        self.put_bytes(bytes)
    }
    pub fn put_bytes(&mut self,bytes:Vec<u8>)->Result<AssetInfo,String>{
        let info = inspect(&bytes)?;
        if let Some(directory) = &self.directory {
            std::fs::create_dir_all(directory).map_err(|_| "图片素材无法保存")?;
            let target = directory.join(format!("{}.bin", info.id));
            if self.read(&info.id).is_ok() { return Ok(info); }
            let total = std::fs::read_dir(directory).map_err(|_| "图片素材无法读取")?
                .filter_map(Result::ok).filter_map(|entry| entry.metadata().ok())
                .filter(|metadata| metadata.is_file()).map(|metadata| metadata.len()).sum::<u64>();
            if total.saturating_add(bytes.len() as u64) > MAX_STORE_BYTES { return Err("图片素材存储空间不足".into()); }
            use std::io::Write;
            let mut temporary = tempfile::NamedTempFile::new_in(directory).map_err(|_| "图片素材无法保存")?;
            temporary.write_all(&bytes).map_err(|_| "图片素材无法保存")?;
            temporary.as_file().sync_all().map_err(|_| "图片素材无法保存")?;
            temporary.persist(target).map_err(|_| "图片素材无法保存")?;
        } else {
            if self.memory.contains_key(&info.id) { return Ok(info); }
            let total: usize = self.memory.values().map(Vec::len).sum();
            if total.saturating_add(bytes.len()) as u64 > MAX_STORE_BYTES { return Err("图片素材存储空间不足".into()); }
            self.memory.insert(info.id.clone(), bytes);
        }
        Ok(info)
    }
    pub fn read(&self, id: &str) -> Result<Asset, String> {
        if !valid_id(id) { return Err("图片素材标识无效".into()); }
        let bytes = if let Some(directory) = &self.directory {
            use std::io::Read;
            let file = std::fs::File::open(directory.join(format!("{id}.bin"))).map_err(|_| "图片素材不存在，请重新导入")?;
            let mut bytes = Vec::new();
            file.take((MAX_ASSET_BYTES + 1) as u64).read_to_end(&mut bytes).map_err(|_| "图片素材无法读取")?;
            bytes
        } else { self.memory.get(id).cloned().ok_or("图片素材不存在，请重新导入")? };
        let info = inspect(&bytes)?;
        if info.id != id { return Err("图片素材校验失败，请重新导入".into()); }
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
    fn gif()->Vec<u8>{STANDARD.decode("R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==").unwrap()}
    #[test]
    fn accepts_exact_image_limits_and_rejects_each_overflow(){
        let png=|w:u32,h:u32|{let mut result=b"\x89PNG\r\n\x1a\n\0\0\0\rIHDR".to_vec();result.extend_from_slice(&w.to_be_bytes());result.extend_from_slice(&h.to_be_bytes());result};
        assert_eq!(MAX_STATIC_BYTES,2_621_440);assert_eq!(MAX_ASSET_BYTES,3_670_016);assert!(inspect(&png(1000,1000)).is_ok());assert!(inspect(&png(1001,1000)).is_err());assert!(inspect(&png(1000,1001)).is_err());assert!(inspect(&png(2000,500)).is_err());
        let mut bytes=png(1000,1000);bytes.resize(MAX_STATIC_BYTES,0);assert!(inspect(&bytes).is_ok());bytes.push(0);assert!(inspect(&bytes).is_err());
        let mut bytes=gif();bytes.resize(MAX_ASSET_BYTES,0);assert!(inspect(&bytes).is_ok());bytes.push(0);assert!(inspect(&bytes).is_err());
    }
    #[test]
    fn preserves_gif_bytes_and_validates_stored_hash(){
        let directory=tempfile::tempdir().unwrap();let bytes=gif();let source=format!("data:image/gif;base64,{}",STANDARD.encode(&bytes));
        let info=Store::new(Some(directory.path().into())).put(&source).unwrap();assert_eq!((info.width,info.height),(1,1));assert_eq!(info.mime,"image/gif");
        let store=Store::new(Some(directory.path().into()));assert_eq!(store.read(&info.id).unwrap().bytes,bytes);assert_eq!(store.data_url(&info.id).unwrap(),source);
        std::fs::write(directory.path().join(format!("{}.bin",info.id)),b"corrupt").unwrap();assert!(store.read(&info.id).is_err());
    }
    #[test]
    fn rejects_invalid_and_excessive_images_before_decoding(){
        let mut bytes=gif();bytes.pop();assert!(inspect(&bytes).is_err());
        let mut bytes=gif();bytes[7]=127;assert!(inspect(&bytes).is_err());
        assert!(inspect(&vec![0;MAX_ASSET_BYTES+1]).is_err());assert!(Store::new(None).read("../image").is_err());
        let mut png=b"\x89PNG\r\n\x1a\n\0\0\0\rIHDR".to_vec();png.extend_from_slice(&1001u32.to_be_bytes());png.extend_from_slice(&1u32.to_be_bytes());assert!(inspect(&png).is_err());
    }
}
