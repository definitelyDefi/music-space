"""Tests for filter helpers in endpoints/recommendations.py."""
import pytest
from datetime import datetime
from endpoints.recommendations import _year_ok, _parse_year_filter


# ── _year_ok ─────────────────────────────────────────────────────────────────

def test_year_ok_no_filter():
    assert _year_ok({"year": "1994"}, None) is True
    assert _year_ok({}, None) is True


def test_year_ok_min_year_pass():
    assert _year_ok({"year": "2020"}, 2019) is True


def test_year_ok_min_year_fail():
    assert _year_ok({"year": "2018"}, 2019) is False


def test_year_ok_exact_min_year():
    assert _year_ok({"year": "2019"}, 2019) is True


def test_year_ok_with_max_year_inside_range():
    assert _year_ok({"year": "1985"}, 1980, 1989) is True


def test_year_ok_with_max_year_outside_range():
    assert _year_ok({"year": "1990"}, 1980, 1989) is False


def test_year_ok_missing_year_when_filter_set():
    assert _year_ok({}, 2000) is False
    assert _year_ok({"year": None}, 2000) is False
    assert _year_ok({"year": ""}, 2000) is False


def test_year_ok_non_numeric_year():
    assert _year_ok({"year": "unknown"}, 2000) is False


# ── _parse_year_filter ────────────────────────────────────────────────────────

def test_parse_no_filter():
    min_y, max_y = _parse_year_filter(False, None)
    assert min_y is None
    assert max_y is None


def test_parse_decade():
    min_y, max_y = _parse_year_filter(False, "1980")
    assert min_y == 1980
    assert max_y == 1989


def test_parse_decade_2000s():
    min_y, max_y = _parse_year_filter(False, "2000")
    assert min_y == 2000
    assert max_y == 2009


def test_parse_decade_overrides_new_releases():
    min_y, max_y = _parse_year_filter(True, "1990")
    assert min_y == 1990
    assert max_y == 1999


def test_parse_new_releases_only():
    min_y, max_y = _parse_year_filter(True, None)
    expected_min = datetime.now().year - 3
    assert min_y == expected_min
    assert max_y is None


def test_parse_invalid_decade_falls_through():
    min_y, max_y = _parse_year_filter(False, "not-a-year")
    # Invalid decade → no filter
    assert min_y is None
    assert max_y is None
