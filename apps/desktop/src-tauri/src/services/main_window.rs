//! Main window start size: 16:9, sized to the monitor under the cursor. The window is
//! created hidden (`tauri.conf.json`) with a dark background, sized here, then shown, so the user
//! never sees a white or wrongly sized frame.

use tauri::{AppHandle, LogicalSize, Manager, Monitor, PhysicalPosition, WebviewWindow};

use super::MAIN_WINDOW;

/// Smallest window the user can resize to (keep in sync with `minWidth`/`minHeight`).
pub const MIN_W: f64 = 960.0;
pub const MIN_H: f64 = 540.0;
/// Start size bounds, logical px.
const START_MIN_W: f64 = 1280.0;
const START_MAX_W: f64 = 1920.0;
/// Share of the work area the window may cover.
const SHARE: f64 = 2.0 / 3.0;
const MAX_SHARE: f64 = 0.9;

/// 16:9 start size (logical px) for a work area: 2/3 of its width within 1280..=1920, never more
/// than 90 % of the work area in either direction, never below the minimum window size.
pub fn fit_16_9(work_w: f64, work_h: f64) -> (f64, f64) {
    let w = (work_w * SHARE)
        .clamp(START_MIN_W, START_MAX_W)
        .min(work_w * MAX_SHARE)
        .min(work_h * MAX_SHARE * 16.0 / 9.0)
        .max(MIN_W);
    (w.round(), (w * 9.0 / 16.0).round().max(MIN_H))
}

/// Sizes and centres the hidden main window on the cursor's monitor, then shows it. Always shows
/// it, even when sizing fails (the window keeps its config size then).
pub fn init(app: &AppHandle) {
    let Some(window) = app.get_webview_window(MAIN_WINDOW) else {
        log::error!("main window: not found");
        return;
    };
    if let Err(e) = fit_to_monitor(app, &window) {
        log::warn!("main window: fit to monitor failed: {e}");
    }
    if let Err(e) = window.show() {
        log::error!("main window: show failed: {e}");
    }
}

fn target_monitor(app: &AppHandle) -> tauri::Result<Option<Monitor>> {
    let under_cursor = app
        .cursor_position()
        .ok()
        .and_then(|p| app.monitor_from_point(p.x, p.y).ok().flatten());
    match under_cursor {
        Some(m) => Ok(Some(m)),
        None => app.primary_monitor(),
    }
}

fn fit_to_monitor(app: &AppHandle, window: &WebviewWindow) -> tauri::Result<()> {
    let Some(monitor) = target_monitor(app)? else {
        return Ok(());
    };
    let area = monitor.work_area();
    let scale = monitor.scale_factor();
    let (w, h) = fit_16_9(
        f64::from(area.size.width) / scale,
        f64::from(area.size.height) / scale,
    );
    // Move onto the target monitor first, so the logical size uses that monitor's scale factor.
    window.set_position(PhysicalPosition::new(area.position.x, area.position.y))?;
    window.set_size(LogicalSize::new(w, h))?;
    // Centre the outer frame (title bar included) in the work area.
    let outer = window.outer_size()?;
    let x =
        area.position.x + (i64::from(area.size.width) - i64::from(outer.width)).max(0) as i32 / 2;
    let y =
        area.position.y + (i64::from(area.size.height) - i64::from(outer.height)).max(0) as i32 / 2;
    window.set_position(PhysicalPosition::new(x, y))?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ratio((w, h): (f64, f64)) -> f64 {
        w / h
    }

    #[test]
    fn full_hd_gets_1280x720() {
        // 1920×1080 with a 40 px taskbar.
        assert_eq!(fit_16_9(1920.0, 1040.0), (1280.0, 720.0));
    }

    #[test]
    fn qhd_and_4k_at_150_percent_get_two_thirds() {
        // 2560×1440 at 100 % and 3840×2160 at 150 % have the same logical work area.
        assert_eq!(fit_16_9(2560.0, 1400.0), (1707.0, 960.0));
    }

    #[test]
    fn uhd_at_100_percent_is_capped_at_1920() {
        assert_eq!(fit_16_9(3840.0, 2120.0), (1920.0, 1080.0));
    }

    #[test]
    fn ultrawide_is_capped_by_width_bounds() {
        assert_eq!(fit_16_9(3440.0, 1400.0), (1920.0, 1080.0));
    }

    #[test]
    fn small_laptop_fits_inside_the_work_area() {
        // 1366×768 with a 40 px taskbar: height limits it (0.9 × 728 = 655).
        let (w, h) = fit_16_9(1366.0, 728.0);
        assert_eq!((w, h), (1165.0, 655.0));
        assert!(w <= 1366.0 * MAX_SHARE && h <= 728.0 * MAX_SHARE + 0.5);
    }

    #[test]
    fn never_below_the_minimum_window_size() {
        assert_eq!(fit_16_9(1024.0, 728.0), (MIN_W, MIN_H));
        assert_eq!(fit_16_9(800.0, 600.0), (MIN_W, MIN_H));
    }

    #[test]
    fn always_16_9() {
        for (w, h) in [
            (1920.0, 1040.0),
            (2560.0, 1400.0),
            (1366.0, 728.0),
            (5120.0, 1400.0),
        ] {
            assert!((ratio(fit_16_9(w, h)) - 16.0 / 9.0).abs() < 0.01, "{w}×{h}");
        }
    }
}
