//! Pure overlay decisions: where the overlay goes and whether the cursor is over a widget.

use serde::{Deserialize, Serialize};
use specta::Type;

use crate::events::{GameWindow, GameWindowStatus};
use crate::types::ClientRect;

/// Upper bound on hit-regions per update (widgets are few; protects the cursor loop).
pub const MAX_REGIONS: usize = 64;

/// A widget rect in physical px, relative to the overlay's top-left corner.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(rename_all = "camelCase")]
pub struct HitRegion {
    pub x: i32,
    pub y: i32,
    pub width: i32,
    pub height: i32,
}

/// The rect the overlay should cover, or `None` = hidden.
/// Shown only when enabled, the game runs with a usable client rect (not minimized), and the
/// foreground window is the game or the overlay itself (`foreground_ok`).
pub fn target_rect(enabled: bool, game: &GameWindow, foreground_ok: bool) -> Option<ClientRect> {
    if !enabled || game.state == GameWindowStatus::NotRunning || !foreground_ok {
        return None;
    }
    game.client_rect.filter(|r| r.width > 0 && r.height > 0)
}

/// Is the screen point (`x`, `y`) inside any region of an overlay placed at `origin`?
pub fn hits(origin: &ClientRect, regions: &[HitRegion], x: i32, y: i32) -> bool {
    let (lx, ly) = (x - origin.x, y - origin.y);
    regions
        .iter()
        .any(|r| lx >= r.x && ly >= r.y && lx < r.x + r.width && ly < r.y + r.height)
}

/// A left click at screen point (`x`, `y`) lands outside every widget (or the overlay is hidden).
pub fn click_is_outside(shown: Option<&ClientRect>, regions: &[HitRegion], x: i32, y: i32) -> bool {
    shown.is_none_or(|origin| !hits(origin, regions, x, y))
}

/// Should focus go back to the game? A click on a widget makes the overlay the active window,
/// and the game then freezes its hover state (an item tooltip stays up). Once the cursor is
/// outside every widget with no button held (never mid-drag), the overlay has no use for focus.
pub fn returns_focus(foreground: isize, overlay: isize, inside: bool, button_held: bool) -> bool {
    overlay != 0 && foreground == overlay && !inside && !button_held
}

/// Drops empty rects and caps the count.
pub fn sanitize(regions: Vec<HitRegion>) -> Vec<HitRegion> {
    regions
        .into_iter()
        .filter(|r| r.width > 0 && r.height > 0)
        .take(MAX_REGIONS)
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::types::GameId;

    const RECT: ClientRect = ClientRect {
        x: 100,
        y: 50,
        width: 1920,
        height: 1080,
    };

    fn game(state: GameWindowStatus, rect: Option<ClientRect>) -> GameWindow {
        GameWindow {
            state,
            game: Some(GameId::Poe1),
            client_rect: rect,
            exe_path: Some("PathOfExile.exe".into()),
        }
    }

    #[test]
    fn shows_over_focused_game_only_when_enabled() {
        let g = game(GameWindowStatus::Focused, Some(RECT));
        assert_eq!(target_rect(true, &g, true), Some(RECT));
        assert_eq!(target_rect(false, &g, true), None);
    }

    #[test]
    fn hides_when_not_running_minimized_or_foreground_elsewhere() {
        assert_eq!(target_rect(true, &GameWindow::NOT_RUNNING, true), None);
        let minimized = game(GameWindowStatus::Background, None);
        assert_eq!(target_rect(true, &minimized, true), None);
        let bg = game(GameWindowStatus::Background, Some(RECT));
        // Background + overlay focused → visible; background + another app → hidden.
        assert_eq!(target_rect(true, &bg, true), Some(RECT));
        assert_eq!(target_rect(true, &bg, false), None);
        let empty = ClientRect { width: 0, ..RECT };
        assert_eq!(
            target_rect(true, &game(GameWindowStatus::Focused, Some(empty)), true),
            None
        );
    }

    #[test]
    fn hit_test_is_relative_to_origin_and_end_exclusive() {
        let regions = [HitRegion {
            x: 10,
            y: 20,
            width: 30,
            height: 40,
        }];
        assert!(hits(&RECT, &regions, 110, 70));
        assert!(hits(&RECT, &regions, 139, 109));
        assert!(!hits(&RECT, &regions, 140, 70));
        assert!(!hits(&RECT, &regions, 110, 110));
        assert!(!hits(&RECT, &regions, 109, 70));
        assert!(!hits(&RECT, &[], 110, 70));
        // Negative origin (game on a monitor left of the primary one).
        let left = ClientRect { x: -1920, ..RECT };
        assert!(hits(&left, &regions, -1900, 70));
    }

    #[test]
    fn a_click_on_a_widget_is_inside_everything_else_outside() {
        let popup = [HitRegion {
            x: 10,
            y: 20,
            width: 30,
            height: 40,
        }];
        assert!(!click_is_outside(Some(&RECT), &popup, 110, 70));
        assert!(click_is_outside(Some(&RECT), &popup, 500, 500));
        assert!(click_is_outside(Some(&RECT), &[], 110, 70));
        // Hidden overlay: no widget can be under the click.
        assert!(click_is_outside(None, &popup, 110, 70));
    }

    #[test]
    fn focus_goes_back_only_from_the_overlay_outside_widgets_and_drags() {
        assert!(returns_focus(9, 9, false, false));
        // Over a widget, or dragging one: keep it.
        assert!(!returns_focus(9, 9, true, false));
        assert!(!returns_focus(9, 9, false, true));
        // Something else is in front, or no overlay yet: nothing to hand back.
        assert!(!returns_focus(5, 9, false, false));
        assert!(!returns_focus(0, 0, false, false));
    }

    #[test]
    fn sanitize_drops_empty_and_caps() {
        let r = HitRegion {
            x: 0,
            y: 0,
            width: 1,
            height: 1,
        };
        let empty = HitRegion { width: 0, ..r };
        let neg = HitRegion { height: -5, ..r };
        assert_eq!(sanitize(vec![r, empty, neg]), vec![r]);
        assert_eq!(sanitize(vec![r; MAX_REGIONS + 10]).len(), MAX_REGIONS);
    }
}
