use std::sync::atomic::{AtomicBool, Ordering};
use windows::{
    core::w,
    Win32::{
        Foundation::{HINSTANCE, HWND, LPARAM, LRESULT, POINT, WPARAM},
        Graphics::Gdi::*,
        System::LibraryLoader::GetModuleHandleW,
        UI::{
            HiDpi::{SetThreadDpiAwarenessContext, DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2},
            Input::KeyboardAndMouse::SetFocus,
            WindowsAndMessaging::*,
        },
    },
};

static PICKING: AtomicBool = AtomicBool::new(false);
const FAILED: &str = "屏幕取色失败，请重试。";

struct Snapshot {
    dc: HDC,
    bitmap: HBITMAP,
    previous: HGDIOBJ,
    x: i32,
    y: i32,
    width: i32,
    height: i32,
}
impl Snapshot {
    unsafe fn capture() -> Result<Self, String> {
        let (x, y, width, height) = unsafe {
            (
                GetSystemMetrics(SM_XVIRTUALSCREEN),
                GetSystemMetrics(SM_YVIRTUALSCREEN),
                GetSystemMetrics(SM_CXVIRTUALSCREEN),
                GetSystemMetrics(SM_CYVIRTUALSCREEN),
            )
        };
        if width <= 0 || height <= 0 || i64::from(width) * i64::from(height) > 64 * 1024 * 1024 {
            return Err(FAILED.into());
        }
        unsafe {
            let desktop = GetDC(None);
            if desktop.is_invalid() {
                return Err(FAILED.into());
            }
            let dc = CreateCompatibleDC(Some(desktop));
            let bitmap = CreateCompatibleBitmap(desktop, width, height);
            if dc.is_invalid() || bitmap.is_invalid() {
                if !bitmap.is_invalid() {
                    let _ = DeleteObject(bitmap.into());
                }
                if !dc.is_invalid() {
                    let _ = DeleteDC(dc);
                }
                ReleaseDC(None, desktop);
                return Err(FAILED.into());
            }
            let previous = SelectObject(dc, bitmap.into());
            let result = BitBlt(
                dc,
                0,
                0,
                width,
                height,
                Some(desktop),
                x,
                y,
                SRCCOPY | CAPTUREBLT,
            );
            ReleaseDC(None, desktop);
            let snapshot = Self {
                dc,
                bitmap,
                previous,
                x,
                y,
                width,
                height,
            };
            result.map_err(|_| FAILED.to_string())?;
            Ok(snapshot)
        }
    }
}
impl Drop for Snapshot {
    fn drop(&mut self) {
        unsafe {
            SelectObject(self.dc, self.previous);
            let _ = DeleteObject(self.bitmap.into());
            let _ = DeleteDC(self.dc);
        }
    }
}
struct Session {
    snapshot: Snapshot,
    result: Result<Option<String>, String>,
}

fn hex_color(pixel: u32) -> String {
    format!(
        "#{:02x}{:02x}{:02x}",
        pixel & 255,
        (pixel >> 8) & 255,
        (pixel >> 16) & 255
    )
}
fn local_point(x: i32, y: i32, left: i32, top: i32, width: i32, height: i32) -> Option<(i32, i32)> {
    let x = x.checked_sub(left)?;
    let y = y.checked_sub(top)?;
    (x >= 0 && y >= 0 && x < width && y < height).then_some((x, y))
}

unsafe extern "system" fn procedure(
    hwnd: HWND,
    message: u32,
    wparam: WPARAM,
    lparam: LPARAM,
) -> LRESULT {
    unsafe {
        if message == WM_NCCREATE {
            let create = &*(lparam.0 as *const CREATESTRUCTW);
            SetWindowLongPtrW(hwnd, GWLP_USERDATA, create.lpCreateParams as isize);
        }
        let pointer = GetWindowLongPtrW(hwnd, GWLP_USERDATA) as *mut Session;
        if !pointer.is_null() {
            match message {
                WM_PAINT => {
                    let mut paint = PAINTSTRUCT::default();
                    let dc = BeginPaint(hwnd, &mut paint);
                    let s = &(*pointer).snapshot;
                    let _ = BitBlt(dc, 0, 0, s.width, s.height, Some(s.dc), 0, 0, SRCCOPY);
                    let _ = EndPaint(hwnd, &paint);
                    return LRESULT(0);
                }
                WM_ERASEBKGND => return LRESULT(1),
                WM_LBUTTONUP => {
                    let mut point = POINT::default();
                    let s = &(*pointer).snapshot;
                    let result = GetCursorPos(&mut point)
                        .map_err(|_| FAILED.to_string())
                        .and_then(|_| {
                            let (x, y) = local_point(point.x, point.y, s.x, s.y, s.width, s.height)
                                .ok_or_else(|| FAILED.to_string())?;
                            let color = GetPixel(s.dc, x, y).0;
                            if color == u32::MAX {
                                Err(FAILED.into())
                            } else {
                                Ok(Some(hex_color(color)))
                            }
                        });
                    (*pointer).result = result;
                    let _ = DestroyWindow(hwnd);
                    return LRESULT(0);
                }
                WM_RBUTTONUP | WM_KILLFOCUS | WM_DISPLAYCHANGE => {
                    let _ = DestroyWindow(hwnd);
                    return LRESULT(0);
                }
                WM_KEYDOWN if wparam.0 == 27 => {
                    let _ = DestroyWindow(hwnd);
                    return LRESULT(0);
                }
                _ => {}
            }
        }
        DefWindowProcW(hwnd, message, wparam, lparam)
    }
}

pub fn pick() -> Result<Option<String>, String> {
    if PICKING.swap(true, Ordering::AcqRel) {
        return Err("屏幕取色已在进行中。".into());
    }
    struct Guard;
    impl Drop for Guard {
        fn drop(&mut self) {
            PICKING.store(false, Ordering::Release);
        }
    }
    let _guard = Guard;
    unsafe {
        let previous = SetThreadDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
        let result = pick_inner();
        if !previous.0.is_null() {
            SetThreadDpiAwarenessContext(previous);
        }
        result
    }
}
unsafe fn pick_inner() -> Result<Option<String>, String> {
    unsafe {
        let instance = HINSTANCE(GetModuleHandleW(None).map_err(|_| FAILED.to_string())?.0);
        let class = w!("PlumeLink.ScreenColor");
        let cursor = LoadCursorW(None, IDC_CROSS).map_err(|_| FAILED.to_string())?;
        // The class is shared by consecutive sampling sessions in this process.
        RegisterClassW(&WNDCLASSW {
            lpfnWndProc: Some(procedure),
            hInstance: instance,
            lpszClassName: class,
            hCursor: cursor,
            ..Default::default()
        });
        let snapshot = Snapshot::capture()?;
        let mut session = Session {
            snapshot,
            result: Ok(None),
        };
        let s = &session.snapshot;
        let window = CreateWindowExW(
            WS_EX_TOPMOST | WS_EX_TOOLWINDOW,
            class,
            w!("PlumeLink"),
            WS_POPUP,
            s.x,
            s.y,
            s.width,
            s.height,
            None,
            None,
            Some(instance),
            Some((&mut session as *mut Session).cast()),
        )
        .map_err(|_| FAILED.to_string())?;
        let _ = ShowWindow(window, SW_SHOW);
        let _ = SetForegroundWindow(window);
        let _ = SetFocus(Some(window));
        let _ = UpdateWindow(window);
        let started = std::time::Instant::now();
        while IsWindow(Some(window)).as_bool() {
            let mut message = MSG::default();
            while PeekMessageW(&mut message, None, 0, 0, PM_REMOVE).as_bool() {
                let _ = TranslateMessage(&message);
                DispatchMessageW(&message);
            }
            if started.elapsed() > std::time::Duration::from_secs(60) {
                let _ = DestroyWindow(window);
            }
            std::thread::sleep(std::time::Duration::from_millis(8));
        }
        session.result
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn bgr_pixels_are_converted_to_rgb() {
        assert_eq!(hex_color(0x00332211), "#112233");
        assert_eq!(hex_color(0), "#000000");
        assert_eq!(hex_color(0x00ffffff), "#ffffff");
    }
    #[test]
    fn negative_monitor_origins_are_supported() {
        assert_eq!(
            local_point(-1500, -500, -1920, -1080, 3840, 2160),
            Some((420, 580))
        );
        assert_eq!(local_point(-1921, 0, -1920, 0, 3840, 1080), None);
        assert_eq!(local_point(1920, 0, -1920, 0, 3840, 1080), None);
    }
}
