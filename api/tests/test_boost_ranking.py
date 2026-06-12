"""Tests for _apply_boost_sort — pure function, no HTTP mocking needed."""
from endpoints.recommendations import _apply_boost_sort


def test_no_change_when_boost_scores_empty():
    tracks = [{"artist": "A"}, {"artist": "B"}, {"artist": "C"}]
    assert _apply_boost_sort(tracks, {}) == tracks


def test_no_change_when_track_list_empty():
    assert _apply_boost_sort([], {"Radiohead": 0.8}) == []


def test_strongly_boosted_last_place_artist_moves_to_front():
    # 2 tracks: Alpha base=1.0 (score=0.60), Gamma base=0.5 (score=0.5*0.6+0.95*0.4=0.68)
    tracks = [{"artist": "Alpha"}, {"artist": "Gamma"}]
    result = _apply_boost_sort(tracks, {"Gamma": 0.95})
    assert result[0]["artist"] == "Gamma"


def test_small_boost_does_not_displace_original_leader():
    tracks = [
        {"artist": "Alpha"},   # base=1.0 → score=0.6+0.0=0.60
        {"artist": "Beta"},    # base=0.0 → score=0.0+0.05*0.4=0.02
    ]
    result = _apply_boost_sort(tracks, {"Beta": 0.05})
    assert result[0]["artist"] == "Alpha"


def test_blends_position_and_boost():
    # 4 tracks: Delta is last (base=0.25) but gets boost=0.9
    # Delta: 0.25*0.6 + 0.9*0.4 = 0.15 + 0.36 = 0.51
    # Gamma: 0.5*0.6  + 0.0*0.4 = 0.30 + 0.00 = 0.30
    # → Delta should rank above Gamma
    tracks = [
        {"artist": "Alpha"},
        {"artist": "Beta"},
        {"artist": "Gamma"},
        {"artist": "Delta"},
    ]
    result = _apply_boost_sort(tracks, {"Delta": 0.9})
    delta_pos = next(i for i, t in enumerate(result) if t["artist"] == "Delta")
    gamma_pos = next(i for i, t in enumerate(result) if t["artist"] == "Gamma")
    assert delta_pos < gamma_pos


def test_preserves_all_tracks():
    tracks = [{"artist": "A"}, {"artist": "B"}, {"artist": "C"}]
    result = _apply_boost_sort(tracks, {"B": 0.7})
    assert len(result) == 3
    assert {t["artist"] for t in result} == {"A", "B", "C"}


def test_unknown_artist_gets_zero_boost():
    tracks = [{"artist": "Known"}, {"artist": "Unknown"}]
    result = _apply_boost_sort(tracks, {"Known": 0.5})
    # Known: base=1.0*0.6 + 0.5*0.4 = 0.80; Unknown: base=0.0*0.6 + 0.0 = 0.0
    assert result[0]["artist"] == "Known"


def test_multiple_artists_all_ranked_by_blend():
    tracks = [{"artist": "A"}, {"artist": "B"}, {"artist": "C"}, {"artist": "D"}]
    # Give C a big boost — should jump over B (which is closer to front)
    # C base = 0.5*0.6 = 0.30, boost = 0.95*0.4 = 0.38 → total 0.68
    # B base = (2/3)*0.6 = 0.40, boost = 0.1*0.4  = 0.04 → total 0.44
    # → C should rank above B
    result = _apply_boost_sort(tracks, {"C": 0.95, "B": 0.1})
    c_pos = next(i for i, t in enumerate(result) if t["artist"] == "C")
    b_pos = next(i for i, t in enumerate(result) if t["artist"] == "B")
    assert c_pos < b_pos


def test_missing_artist_key_handled_gracefully():
    tracks = [{"title": "Track with no artist field"}]
    result = _apply_boost_sort(tracks, {"Radiohead": 0.9})
    assert len(result) == 1
