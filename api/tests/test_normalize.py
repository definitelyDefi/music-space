"""Tests for utils/normalize.py — pure sync functions."""
import pytest
from utils.normalize import normalize, normalize_artist_entry


def test_normalize_lowercases_and_strips():
    result = normalize({"title": "  Creep  ", "artist": "  Radiohead  "})
    assert result == ("creep", "radiohead")


def test_normalize_already_lowercase():
    result = normalize({"title": "karma police", "artist": "radiohead"})
    assert result == ("karma police", "radiohead")


def test_normalize_empty_strings():
    result = normalize({"title": "", "artist": ""})
    assert result == ("", "")


def test_normalize_artist_entry_basic():
    seen = set()
    entry = normalize_artist_entry(
        {"name": "Radiohead", "image_url": "http://img.com", "genres": ["rock"], "spotify_url": "http://s.com", "source": ["spotify"]},
        seen,
    )
    assert entry is not None
    assert entry["name"] == "Radiohead"
    assert entry["links"]["spotify"] == "http://s.com"
    assert "radiohead" in seen


def test_normalize_artist_entry_deduplicates():
    seen = {"radiohead"}
    entry = normalize_artist_entry({"name": "Radiohead"}, seen)
    assert entry is None


def test_normalize_artist_entry_strips_name():
    seen = set()
    entry = normalize_artist_entry({"name": "  Pink Floyd  "}, seen)
    assert entry is not None
    assert "pink floyd" in seen


def test_normalize_artist_entry_missing_fields():
    seen = set()
    entry = normalize_artist_entry({"name": "Artist"}, seen)
    assert entry["image_url"] is None
    assert entry["genres"] == []
    assert entry["links"]["spotify"] is None
    assert entry["links"]["deezer"] is None
    assert entry["links"]["lastfm"] is None
    assert entry["source"] == []


def test_normalize_artist_entry_all_links():
    seen = set()
    entry = normalize_artist_entry({
        "name": "X",
        "spotify_url": "sp",
        "deezer_url": "dz",
        "lastfm_url": "lf",
    }, seen)
    assert entry["links"]["spotify"] == "sp"
    assert entry["links"]["deezer"] == "dz"
    assert entry["links"]["lastfm"] == "lf"
