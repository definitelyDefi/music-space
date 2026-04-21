"""Tests for utils/make.py — make_track() pure function."""
import pytest
from utils.make import make_track

DEFAULT_COVER = "https://lastfm.freetls.fastly.net/i/u/300x300/2a96cbd8b46e442fc41c2b86b821562f.png"


def test_make_track_basic():
    t = make_track({"title": "Creep", "artist": "Radiohead"})
    assert t["title"] == "Creep"
    assert t["artist"] == "Radiohead"


def test_make_track_strips_whitespace():
    t = make_track({"title": "  Creep  ", "artist": "  Radiohead  "})
    assert t["title"] == "Creep"
    assert t["artist"] == "Radiohead"


def test_make_track_empty_title_and_artist():
    t = make_track({})
    assert t["title"] == ""
    assert t["artist"] == ""


def test_make_track_duration_from_duration_ms():
    t = make_track({"title": "x", "artist": "y", "duration_ms": 240000})
    assert t["duration_ms"] == 240000


def test_make_track_duration_from_duration_sec():
    t = make_track({"title": "x", "artist": "y", "duration_sec": 120})
    assert t["duration_ms"] == 120_000


def test_make_track_duration_sec_float():
    t = make_track({"title": "x", "artist": "y", "duration_sec": 90.5})
    assert t["duration_ms"] == 90_500


def test_make_track_duration_ms_takes_priority():
    t = make_track({"title": "x", "artist": "y", "duration_ms": 999, "duration_sec": 60})
    assert t["duration_ms"] == 999


def test_make_track_uses_cover_url():
    t = make_track({"title": "x", "artist": "y", "cover_url": "http://a.com/img.jpg"})
    assert t["cover_url"] == "http://a.com/img.jpg"


def test_make_track_falls_back_to_cover():
    t = make_track({"title": "x", "artist": "y", "cover": "http://b.com/img.jpg"})
    assert t["cover_url"] == "http://b.com/img.jpg"


def test_make_track_default_cover_when_missing():
    t = make_track({"title": "x", "artist": "y"})
    assert t["cover_url"] == DEFAULT_COVER


def test_make_track_preview_url():
    t = make_track({"title": "x", "artist": "y", "preview_url": "http://p.com/p.mp3"})
    assert t["preview_url"] == "http://p.com/p.mp3"


def test_make_track_preview_url_none_when_missing():
    t = make_track({"title": "x", "artist": "y"})
    assert t["preview_url"] is None


def test_make_track_platform_urls():
    t = make_track({
        "title": "x", "artist": "y",
        "spotify_url": "https://open.spotify.com/track/1",
        "deezer_url": "https://www.deezer.com/track/1",
        "lastfm_url": "https://www.last.fm/music/x/_/y",
    })
    assert t["spotify_url"] == "https://open.spotify.com/track/1"
    assert t["deezer_url"] == "https://www.deezer.com/track/1"
    assert t["lastfm_url"] == "https://www.last.fm/music/x/_/y"


def test_make_track_genre_style_label_format():
    t = make_track({
        "title": "x", "artist": "y",
        "genre": ["rock"], "style": ["grunge"],
        "label": ["Sub Pop"], "format": ["CD"],
    })
    assert t["genre"] == ["rock"]
    assert t["style"] == ["grunge"]
    assert t["label"] == ["Sub Pop"]
    assert t["format"] == ["CD"]


def test_make_track_empty_lists_by_default():
    t = make_track({"title": "x", "artist": "y"})
    assert t["genre"] == []
    assert t["style"] == []
    assert t["label"] == []
    assert t["format"] == []
    assert t["source"] == []


def test_make_track_year_and_popularity():
    t = make_track({"title": "x", "artist": "y", "year": "1994", "popularity": 72})
    assert t["year"] == "1994"
    assert t["popularity"] == 72


def test_make_track_none_year_when_missing():
    t = make_track({"title": "x", "artist": "y"})
    assert t["year"] is None


def test_make_track_duration_zero_when_missing():
    t = make_track({"title": "x", "artist": "y"})
    assert t["duration_ms"] == 0
