//! Windows LAN discovery used to publish reachable pairing endpoints.
use serde::Serialize;
use std::net::Ipv4Addr;
use windows::Win32::{
    Foundation::{ERROR_BUFFER_OVERFLOW, NO_ERROR},
    NetworkManagement::{IpHelper::*, Ndis::IfOperStatusUp},
    Networking::WinSock::{AF_INET, SOCKADDR_IN},
};
#[derive(Debug, Clone, Serialize)]
pub struct Address {
    pub name: String,
    pub address: String,
    #[serde(rename = "virtual")]
    pub virtual_adapter: bool,
    #[serde(skip)]
    mac: Vec<u8>,
    #[serde(skip)]
    prefix: u8,
    #[serde(skip)]
    wired: bool,
}
pub fn addresses() -> Result<Vec<Address>, String> {
    unsafe {
        let flags = GAA_FLAG_SKIP_ANYCAST | GAA_FLAG_SKIP_MULTICAST | GAA_FLAG_SKIP_DNS_SERVER;
        let mut size = 15_000u32;
        for _ in 0..3 {
            // The SDK structure includes u64 fields; byte vectors alone do not guarantee alignment.
            let mut storage = vec![0u64; size as usize / 8 + 1];
            let head = storage.as_mut_ptr().cast::<IP_ADAPTER_ADDRESSES_LH>();
            let result = GetAdaptersAddresses(AF_INET.0 as u32, flags, None, Some(head), &mut size);
            if result == ERROR_BUFFER_OVERFLOW.0 {
                continue;
            }
            if result != NO_ERROR.0 {
                return Err(format!("无法枚举 Windows 网卡：{result}"));
            }
            let mut result = vec![];
            let mut adapter = head;
            while !adapter.is_null() {
                let item = &*adapter;
                if item.OperStatus == IfOperStatusUp && item.IfType != 24 {
                    let name = item
                        .FriendlyName
                        .to_string()
                        .unwrap_or_else(|_| "未知网卡".into());
                    let mut row = MIB_IF_ROW2 {
                        InterfaceLuid: item.Luid,
                        ..Default::default()
                    };
                    let physical = GetIfEntry2(&mut row) == NO_ERROR
                        && row.InterfaceAndOperStatusFlags._bitfield & 1 != 0;
                    let lower = name.to_lowercase();
                    let virtual_adapter = !physical
                        || [
                            "virtual", "vpn", "wsl", "docker", "tun", "tap", "vmware", "vbox",
                        ]
                        .iter()
                        .any(|part| lower.contains(part));
                    let mut unicast = item.FirstUnicastAddress;
                    while !unicast.is_null() {
                        let address = &*unicast;
                        if !address.Address.lpSockaddr.is_null()
                            && (*address.Address.lpSockaddr).sa_family == AF_INET
                        {
                            let socket = &*(address.Address.lpSockaddr.cast::<SOCKADDR_IN>());
                            let ip = Ipv4Addr::from(socket.sin_addr.S_un.S_addr.to_ne_bytes());
                            if !ip.is_loopback() && !ip.is_link_local() && !ip.is_unspecified() {
                                result.push(Address {
                                    name: name.clone(),
                                    address: ip.to_string(),
                                    virtual_adapter,
                                    mac: item.PhysicalAddress[..(item.PhysicalAddressLength as usize).min(item.PhysicalAddress.len())].to_vec(),
                                    prefix: address.OnLinkPrefixLength,
                                    wired: item.IfType == 6,
                                });
                            }
                        }
                        unicast = address.Next;
                    }
                }
                adapter = item.Next;
            }
            result.sort_by_key(|a| a.virtual_adapter);
            return Ok(result);
        }
        Err("网卡地址持续变化，请稍后重试".into())
    }
}

pub fn connection_info(identity: &str, port: u16, binding: &str) -> Result<serde_json::Value, String> {
    let rows = addresses()?;
    let mut wireless = Vec::new();
    let mut wake = Vec::new();
    for row in rows {
        let Ok(ip) = row.address.parse::<Ipv4Addr>() else { continue };
        if !ip.is_private() || row.virtual_adapter && binding != row.address { continue; }
        if binding.is_empty() || binding == "0.0.0.0" || binding == row.address {
            let url = format!("https://{ip}:{port}");
            if !wireless.contains(&url) && wireless.len() < 8 { wireless.push(url); }
        }
        if wake.len() < 8 && !row.virtual_adapter && wake_eligible(ip, &row.mac, row.prefix, row.wired) {
            let mac = row.mac.iter().map(|v| format!("{v:02X}")).collect::<Vec<_>>().join(":");
            wake.push(serde_json::json!({"address":ip.to_string(),"prefix":row.prefix,"mac":mac}));
        }
    }
    Ok(serde_json::json!({"identity":identity,"wireless":wireless,"wake":wake}))
}

fn wake_eligible(ip: Ipv4Addr, mac: &[u8], prefix: u8, wired: bool) -> bool {
    ip.is_private() && wired && (8..=30).contains(&prefix) && mac.len() == 6
        && mac[0] & 1 == 0 && mac.iter().any(|v| *v != 0)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn wake_targets_require_a_wired_private_broadcast_network_and_unicast_mac() {
        let ip = Ipv4Addr::new(192,168,1,5);
        assert!(wake_eligible(ip, &[2,1,2,3,4,5], 24, true));
        assert!(!wake_eligible(ip, &[2,1,2,3,4,5], 24, false));
        assert!(!wake_eligible(ip, &[2,1,2,3,4,5], 32, true));
        assert!(!wake_eligible(ip, &[0;6], 24, true));
        assert!(!wake_eligible(ip, &[255;6], 24, true));
        assert!(!wake_eligible(Ipv4Addr::new(8,8,8,8), &[2,1,2,3,4,5],24,true));
        let row=Address{name:"LAN".into(),address:ip.to_string(),virtual_adapter:false,mac:vec![2,1,2,3,4,5],prefix:24,wired:true};
        let json=serde_json::to_value(row).unwrap();
        assert_eq!(json.as_object().unwrap().len(),3);
        assert!(json.get("mac").is_none());
    }
}
