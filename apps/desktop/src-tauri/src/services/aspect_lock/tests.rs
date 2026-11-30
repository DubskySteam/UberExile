use super::*;

const FRAME: (i32, i32) = (16, 39);
const MIN: i32 = 960;

fn rect(left: i32, top: i32, cw: i32, ch: i32) -> Rect {
    Rect {
        left,
        top,
        right: left + cw + FRAME.0,
        bottom: top + ch + FRAME.1,
    }
}

fn client(r: Rect) -> (i32, i32) {
    (r.right - r.left - FRAME.0, r.bottom - r.top - FRAME.1)
}

#[test]
fn bottom_right_keeps_top_left_and_16_9() {
    // Dragged wider than tall: width leads.
    let out = constrain_sizing(rect(100, 50, 1600, 700), Grip::BottomRight, FRAME, MIN);
    assert_eq!(client(out), (1600, 900));
    assert_eq!((out.left, out.top), (100, 50));
}

#[test]
fn top_left_keeps_bottom_right() {
    let start = rect(100, 50, 1280, 1000);
    let out = constrain_sizing(start, Grip::TopLeft, FRAME, MIN);
    // Taller than 16:9: height leads.
    assert_eq!(client(out), (1778, 1000));
    assert_eq!((out.right, out.bottom), (start.right, start.bottom));
}

#[test]
fn top_right_and_bottom_left_anchor_the_opposite_corner() {
    let start = rect(0, 0, 1600, 800);
    let tr = constrain_sizing(start, Grip::TopRight, FRAME, MIN);
    assert_eq!((tr.left, tr.bottom), (start.left, start.bottom));
    assert_eq!(client(tr), (1600, 900));
    let bl = constrain_sizing(start, Grip::BottomLeft, FRAME, MIN);
    assert_eq!((bl.right, bl.top), (start.right, start.top));
    assert_eq!(client(bl), (1600, 900));
}

#[test]
fn sides_keep_their_own_dimension() {
    let right = constrain_sizing(rect(0, 0, 1440, 500), Grip::Right, FRAME, MIN);
    assert_eq!(client(right), (1440, 810));
    let bottom = constrain_sizing(rect(0, 0, 2000, 720), Grip::Bottom, FRAME, MIN);
    assert_eq!(client(bottom), (1280, 720));
    let left = constrain_sizing(rect(300, 0, 1440, 500), Grip::Left, FRAME, MIN);
    assert_eq!(left.right, rect(300, 0, 1440, 500).right);
}

#[test]
fn never_below_the_minimum_width() {
    let out = constrain_sizing(rect(0, 0, 400, 200), Grip::BottomRight, FRAME, MIN);
    assert_eq!(client(out), (960, 540));
}

#[test]
fn fit_inside_never_grows() {
    assert_eq!(fit_inside(1600, 1200), (1600, 900));
    assert_eq!(fit_inside(2560, 700), (1244, 700));
    assert_eq!(fit_inside(1280, 720), (1280, 720));
}

#[test]
fn fit_inside_stays_at_or_above_the_minimum_for_allowed_sizes() {
    // Any size the window can have (≥ 960×540 at 150 %) fits to ≥ that minimum.
    for (w, h) in [(1440, 810), (1440, 2000), (3000, 810), (1500, 900)] {
        let (fw, fh) = fit_inside(w, h);
        assert!(fw >= 1440 && fh >= 810, "{w}×{h} → {fw}×{fh}");
    }
}
