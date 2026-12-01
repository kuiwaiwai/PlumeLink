use serde_json::{json, Value};
use std::{
    collections::BTreeMap,
    sync::Mutex,
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};
use windows::{
    core::PCWSTR,
    Win32::{
        Foundation::FILETIME,
        NetworkManagement::IpHelper::{FreeMibTable, GetIfTable2, MIB_IF_TABLE2},
        Storage::FileSystem::GetDiskFreeSpaceExW,
        System::{
            Performance::{
                PdhAddEnglishCounterW, PdhCloseQuery, PdhCollectQueryData,
                PdhGetFormattedCounterValue, PdhOpenQueryW, PDH_CSTATUS_NEW_DATA,
                PDH_CSTATUS_VALID_DATA, PDH_FMT_COUNTERVALUE, PDH_FMT_DOUBLE, PDH_HCOUNTER,
                PDH_HQUERY,
            },
            SystemInformation::{GetTickCount64, GlobalMemoryStatusEx, MEMORYSTATUSEX},
            Threading::GetSystemTimes,
        },
    },
};

#[derive(Default)]
struct Sample {
    counters: Option<CpuCounter>,
    at: Option<Instant>,
    cpu: Option<(u64, u64)>,
    network: Option<NetworkSample>,
    value: Value,
}
impl Sample {
    fn is_fresh(&self, now: Instant) -> bool {
        self.at
            .is_some_and(|at| now.duration_since(at) < Duration::from_secs(1))
    }
}

#[derive(Default)]
pub struct Monitor {
    sample: Mutex<Sample>,
}
fn ticks(time: FILETIME) -> u64 {
    (u64::from(time.dwHighDateTime) << 32) | u64::from(time.dwLowDateTime)
}
fn percent(part: u64, total: u64) -> Option<f64> {
    (total > 0).then(|| (part.min(total) as f64 / total as f64 * 100.0).clamp(0.0, 100.0))
}
fn delta(previous: Option<(u64, u64)>, current: (u64, u64)) -> Option<(u64, u64)> {
    let old = previous?;
    Some((current.0.checked_sub(old.0)?, current.1.checked_sub(old.1)?))
}
#[derive(Clone, Copy)]
struct LinkReading {
    id: u64,
    received: u64,
    sent: u64,
    physical: bool,
}
struct NetworkSample {
    at: Instant,
    links: BTreeMap<u64, (u64, u64)>,
}
impl NetworkSample {
    fn capture(readings: &[LinkReading], at: Instant) -> Self {
        let physical = readings.iter().any(|link| link.physical);
        Self {
            at,
            links: readings
                .iter()
                .filter(|link| !physical || link.physical)
                .map(|link| (link.id, (link.received, link.sent)))
                .collect(),
        }
    }
    fn rate(&self, previous: &Self) -> Option<(f64, f64)> {
        let seconds = self.at.checked_duration_since(previous.at)?.as_secs_f64();
        if self.links.is_empty()
            || !(0.5..=15.0).contains(&seconds)
            || self.links.keys().ne(previous.links.keys())
        {
            return None;
        }
        let (received, sent) =
            self.links
                .iter()
                .try_fold((0u64, 0u64), |(rx, tx), (id, current)| {
                    let old = previous.links.get(id)?;
                    Some((
                        rx.checked_add(current.0.checked_sub(old.0)?)?,
                        tx.checked_add(current.1.checked_sub(old.1)?)?,
                    ))
                })?;
        Some((received as f64 / seconds, sent as f64 / seconds))
    }
}
fn standard_cpu(build: u32) -> bool {
    build >= 26100
}
struct CpuCounter {
    query: PDH_HQUERY,
    counter: PDH_HCOUNTER,
}
// PDH queries can move between threads; Monitor serializes collection with its mutex.
unsafe impl Send for CpuCounter {}
impl CpuCounter {
    fn new() -> Option<Self> {
        let build = winreg::RegKey::predef(winreg::enums::HKEY_LOCAL_MACHINE)
            .open_subkey("SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion")
            .ok()
            .and_then(|key| key.get_value::<String, _>("CurrentBuildNumber").ok())
            .and_then(|value| value.parse().ok())
            .unwrap_or(0);
        let path = if standard_cpu(build) {
            windows::core::w!("\\Processor Information(_Total)\\% Processor Time")
        } else {
            windows::core::w!("\\Processor Information(_Total)\\% Processor Utility")
        };
        unsafe {
            let mut query = PDH_HQUERY::default();
            if PdhOpenQueryW(PCWSTR::null(), 0, &mut query) != 0 {
                return None;
            }
            let mut counter = PDH_HCOUNTER::default();
            if PdhAddEnglishCounterW(query, path, 0, &mut counter) != 0 {
                PdhCloseQuery(query);
                return None;
            }
            let result = Self { query, counter };
            if PdhCollectQueryData(query) != 0 {
                return None;
            }
            Some(result)
        }
    }
    fn sample(&self) -> Option<f64> {
        unsafe {
            if PdhCollectQueryData(self.query) != 0 {
                return None;
            }
            let mut value = PDH_FMT_COUNTERVALUE::default();
            if PdhGetFormattedCounterValue(self.counter, PDH_FMT_DOUBLE, None, &mut value) != 0
                || !matches!(value.CStatus, PDH_CSTATUS_VALID_DATA | PDH_CSTATUS_NEW_DATA)
            {
                return None;
            }
            let number = value.Anonymous.doubleValue;
            (number.is_finite() && number >= 0.0).then(|| number.clamp(0.0, 100.0))
        }
    }
}
impl Drop for CpuCounter {
    fn drop(&mut self) {
        unsafe {
            PdhCloseQuery(self.query);
        }
    }
}
impl Monitor {
    pub(crate) fn cached(&self) -> Option<Value> {
        let sample = self.sample.try_lock().ok()?;
        sample
            .is_fresh(Instant::now())
            .then(|| sample.value.clone())
    }

    pub fn snapshot(&self) -> Result<Value, String> {
        let mut sample = self.sample.lock().map_err(|_| "无法读取电脑状态")?;
        let now = Instant::now();
        if sample.is_fresh(now) {
            return Ok(sample.value.clone());
        }
        let elapsed = sample.at.map(|at| now.duration_since(at).as_secs_f64());
        if elapsed.is_some_and(|seconds| seconds > 15.0) {
            sample.cpu = None;
            sample.network = None;
            sample.counters = None;
        }
        let utility = if let Some(counter) = &sample.counters {
            counter.sample()
        } else {
            sample.counters = CpuCounter::new();
            None
        };
        let mut cpu = None;
        let mut memory = None;
        let mut memory_used = None;
        let mut memory_total = None;
        let mut disk = None;
        let mut disk_free = None;
        let mut incoming = None;
        let mut outgoing = None;
        unsafe {
            let (mut idle, mut kernel, mut user) = (
                FILETIME::default(),
                FILETIME::default(),
                FILETIME::default(),
            );
            if GetSystemTimes(Some(&mut idle), Some(&mut kernel), Some(&mut user)).is_ok() {
                let current = (ticks(idle), ticks(kernel).saturating_add(ticks(user)));
                cpu = delta(sample.cpu, current)
                    .and_then(|(idle, total)| percent(total.saturating_sub(idle), total));
                sample.cpu = Some(current);
            } else {
                sample.cpu = None;
            }
            cpu = utility.or(cpu);
            let mut mem = MEMORYSTATUSEX {
                dwLength: std::mem::size_of::<MEMORYSTATUSEX>() as u32,
                ..Default::default()
            };
            if GlobalMemoryStatusEx(&mut mem).is_ok() {
                let used = mem.ullTotalPhys.saturating_sub(mem.ullAvailPhys);
                memory = percent(used, mem.ullTotalPhys);
                memory_used = Some(used);
                memory_total = Some(mem.ullTotalPhys);
            }
            let drive = std::env::var("SystemDrive").unwrap_or_else(|_| "C:".into());
            if drive.len() == 2 && drive.as_bytes()[0].is_ascii_alphabetic() && drive.ends_with(':')
            {
                let path: Vec<u16> = format!("{drive}\\").encode_utf16().chain(Some(0)).collect();
                let (mut total, mut free) = (0, 0);
                if GetDiskFreeSpaceExW(
                    PCWSTR(path.as_ptr()),
                    None,
                    Some(&mut total),
                    Some(&mut free),
                )
                .is_ok()
                {
                    disk = percent(total.saturating_sub(free), total);
                    disk_free = Some(free);
                }
            }
            let mut table: *mut MIB_IF_TABLE2 = std::ptr::null_mut();
            if GetIfTable2(&mut table).is_ok() && !table.is_null() {
                if (*table).NumEntries <= 4096 {
                    let rows = std::slice::from_raw_parts(
                        (*table).Table.as_ptr(),
                        (*table).NumEntries as usize,
                    );
                    let readings: Vec<_> = rows
                        .iter()
                        .filter(|row| {
                            matches!(row.Type, 6 | 71 | 237 | 243 | 244)
                                && row.OperStatus.0 == 1
                                && row.InterfaceAndOperStatusFlags._bitfield & 0x82 == 0
                        })
                        .map(|row| LinkReading {
                            id: row.InterfaceLuid.Value,
                            received: row.InOctets,
                            sent: row.OutOctets,
                            physical: row.InterfaceAndOperStatusFlags._bitfield & 1 != 0,
                        })
                        .collect();
                    let current = NetworkSample::capture(&readings, Instant::now());
                    if let Some((rx, tx)) =
                        sample.network.as_ref().and_then(|old| current.rate(old))
                    {
                        incoming = Some(rx);
                        outgoing = Some(tx);
                    }
                    sample.network = Some(current);
                } else {
                    sample.network = None;
                }

                FreeMibTable(table.cast());
            } else {
                sample.network = None;
            }
            sample.value = json!({"version":1,"timestamp":SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_millis() as u64,
                "metrics":{"cpu":cpu,"memory":memory,"memoryUsed":memory_used,"memoryTotal":memory_total,"disk":disk,"diskFree":disk_free,"networkIn":incoming,"networkOut":outgoing,"uptime":GetTickCount64()/1000}});
        }
        sample.at = Some(now);
        Ok(sample.value.clone())
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn counters_never_wrap_and_zero_totals_are_unknown() {
        assert_eq!(delta(Some((9, 10)), (8, 12)), None);
        assert_eq!(percent(1, 0), None);
        assert_eq!(percent(10, 5), Some(100.0));
    }
    #[test]
    fn cpu_accounting_tracks_the_windows_generation() {
        assert!(!standard_cpu(19045));
        assert!(!standard_cpu(22631));
        assert!(standard_cpu(26100));
        assert!(standard_cpu(26200));
    }
    #[test]
    fn memory_usage_and_percentage_share_the_same_capacity() {
        let value = Monitor::default().snapshot().unwrap();
        let m = &value["metrics"];
        if let (Some(total), Some(used), Some(percent)) = (
            m["memoryTotal"].as_u64(),
            m["memoryUsed"].as_u64(),
            m["memory"].as_f64(),
        ) {
            assert!(total > 0 && used <= total);
            assert!((used as f64 / total as f64 * 100.0 - percent).abs() < 0.001);
        }
    }
    #[test]
    fn network_prefers_physical_links_and_handles_virtual_only_hosts() {
        let at = Instant::now();
        let link = |id, received, physical| LinkReading {
            id,
            received,
            sent: received / 2,
            physical,
        };
        let before = NetworkSample::capture(&[link(1, 100, true), link(2, 100, false)], at);
        let after = NetworkSample::capture(
            &[link(1, 1100, true), link(2, 9000, false)],
            at + Duration::from_secs(2),
        );
        assert_eq!(after.rate(&before), Some((500.0, 250.0)));
        let before = NetworkSample::capture(&[link(2, 100, false)], at);
        let after = NetworkSample::capture(&[link(2, 2100, false)], at + Duration::from_secs(2));
        assert_eq!(after.rate(&before), Some((1000.0, 500.0)));
    }
    #[test]
    fn network_rebaselines_after_switches_resets_and_long_gaps() {
        let at = Instant::now();
        let link = |id, received| LinkReading {
            id,
            received,
            sent: received,
            physical: true,
        };
        let before = NetworkSample::capture(&[link(1, 1000), link(2, 1000)], at);
        for readings in [
            vec![link(1, 500), link(2, 10000)],
            vec![link(3, 5000)],
            vec![link(1, 2000)],
        ] {
            assert!(
                NetworkSample::capture(&readings, at + Duration::from_secs(2))
                    .rate(&before)
                    .is_none()
            );
        }
        assert!(NetworkSample::capture(
            &[link(1, 5000), link(2, 5000)],
            at + Duration::from_secs(20)
        )
        .rate(&before)
        .is_none());
        let empty = NetworkSample::capture(&[], at);
        assert_eq!(
            NetworkSample::capture(&[], at + Duration::from_secs(1)).rate(&empty),
            None
        );
        let idle =
            NetworkSample::capture(&[link(1, 1000), link(2, 1000)], at + Duration::from_secs(1));
        assert_eq!(idle.rate(&before), Some((0.0, 0.0)));
    }
    #[test]
    fn cold_and_resumed_snapshots_wait_for_cpu_and_network_baselines() {
        let monitor = Monitor::default();
        for _ in 0..2 {
            let value = monitor.snapshot().unwrap();
            for key in ["cpu", "networkIn", "networkOut"] {
                assert!(value["metrics"][key].is_null(), "{key}");
            }
            assert!(value["metrics"]["uptime"].is_number());
            assert_eq!(value, monitor.snapshot().unwrap());
            monitor.sample.lock().unwrap().at = Some(Instant::now() - Duration::from_secs(16));
        }
    }
    #[test]
    fn native_snapshot_is_bounded_cached_and_has_no_paths() {
        let monitor = Monitor::default();
        let value = monitor.snapshot().unwrap();
        assert_eq!(value, monitor.snapshot().unwrap());
        assert_eq!(value["version"], 1);
        assert!(value.to_string().len() < 2048);
        assert!(!value.to_string().contains(":\\"));
        for key in ["cpu", "memory", "disk"] {
            if let Some(n) = value["metrics"][key].as_f64() {
                assert!((0.0..=100.0).contains(&n));
            }
        }
    }
}
