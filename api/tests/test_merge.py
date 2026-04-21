"""Tests for utils/merge.py — combine_and_deduplicate_tracks()."""
import pytest
from utils.merge import combine_and_deduplicate_tracks


def _t(title, artist, **kw):
    return {"title": title, "artist": artist, **kw}


def test_empty_list():
    assert combine_and_deduplicate_tracks([]) == []


def test_single_track():
    result = combine_and_deduplicate_tracks([_t("Creep", "Radiohead")])
    assert len(result) == 1
    assert result[0]["title"] == "Creep"
    assert result[0]["artist"] == "Radiohead"


def test_deduplication_case_insensitive():
    result = combine_and_deduplicate_tracks([
        _t("Creep", "Radiohead"),
        _t("creep", "radiohead"),
        _t("CREEP", "RADIOHEAD"),
    ])
    assert len(result) == 1


def test_deduplication_strips_whitespace():
    result = combine_and_deduplicate_tracks([
        _t("  Creep  ", "  Radiohead  "),
        _t("Creep", "Radiohead"),
    ])
    assert len(result) == 1


def test_different_tracks_kept():
    result = combine_and_deduplicate_tracks([
        _t("Creep", "Radiohead"),
        _t("Karma Police", "Radiohead"),
    ])
    assert len(result) == 2


def test_merges_urls_from_duplicates():
    result = combine_and_deduplicate_tracks([
        _t("Creep", "Radiohead", spotify_url="https://spotify.com/1"),
        _t("Creep", "Radiohead", deezer_url="https://deezer.com/1"),
    ])
    assert result[0]["spotify_url"] == "https://spotify.com/1"
    assert result[0]["deezer_url"] == "https://deezer.com/1"


def test_existing_url_not_overwritten():
    result = combine_and_deduplicate_tracks([
        _t("Creep", "Radiohead", spotify_url="first"),
        _t("Creep", "Radiohead", spotify_url="second"),
    ])
    assert result[0]["spotify_url"] == "first"


def test_merges_sources():
    result = combine_and_deduplicate_tracks([
        _t("Creep", "Radiohead", source=["spotify"]),
        _t("Creep", "Radiohead", source=["deezer"]),
    ])
    assert set(result[0]["source"]) == {"spotify", "deezer"}


def test_source_deduplicated():
    result = combine_and_deduplicate_tracks([
        _t("Creep", "Radiohead", source=["spotify"]),
        _t("Creep", "Radiohead", source=["spotify"]),
    ])
    assert result[0]["source"].count("spotify") == 1


def test_source_is_list_not_set():
    result = combine_and_deduplicate_tracks([_t("X", "Y", source=["lastfm"])])
    assert isinstance(result[0]["source"], list)


def test_merges_cover():
    result = combine_and_deduplicate_tracks([
        _t("Creep", "Radiohead"),
        _t("Creep", "Radiohead", cover="http://c.com/img.jpg"),
    ])
    assert result[0]["cover"] == "http://c.com/img.jpg"


def test_merges_preview_url():
    result = combine_and_deduplicate_tracks([
        _t("Creep", "Radiohead"),
        _t("Creep", "Radiohead", preview_url="http://p.mp3"),
    ])
    assert result[0]["preview_url"] == "http://p.mp3"


def test_duration_ms_from_first_track():
    result = combine_and_deduplicate_tracks([
        _t("Creep", "Radiohead", duration_ms=240000),
        _t("Creep", "Radiohead"),
    ])
    assert result[0]["duration_ms"] == 240000


def test_duration_from_duration_sec_when_ms_missing():
    result = combine_and_deduplicate_tracks([
        _t("Creep", "Radiohead", duration_sec=120),
    ])
    assert result[0]["duration_ms"] == 120_000


def test_titles_list_tracks_alternate_casings():
    result = combine_and_deduplicate_tracks([
        _t("Creep", "Radiohead"),
        _t("creep", "radiohead"),
    ])
    assert "creep" in result[0]["titles"] or "Creep" in result[0]["titles"]
