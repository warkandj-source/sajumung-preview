/*
 * Korean lunar <-> solar calendar conversion (KARI data, 1000-2050).
 * Ported from korean_lunar_calendar 0.4.0 (MIT License, usingsky@gmail.com).
 * Data table: js/korean-lunar-data.js (window.KOREAN_LUNAR_DATA)
 *
 * Supported range: solar 1000-02-13 ~ 2050-12-31, lunar 1000-01-01 ~ 2050-11-18.
 */
(function (global) {
  'use strict';

  var BASE_YEAR = 1000;
  var SOLAR_LUNAR_DAY_DIFF = 43;
  var SOLAR_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31, 29];
  var MIN_SOLAR = 10000213;
  var MAX_SOLAR = 20501231;
  var MIN_LUNAR = 10000101;
  var MAX_LUNAR = 20501118;

  var DATA = global.KOREAN_LUNAR_DATA;

  // ---- cumulative day counts (index = year - BASE_YEAR) ----
  var cumLunar = []; // days in lunar years BASE_YEAR..year
  var cumSolar = []; // days in solar years BASE_YEAR..year

  function lunarData(year) {
    return DATA[year - BASE_YEAR] >>> 0;
  }

  function intercalationMonth(year) {
    return (lunarData(year) >>> 12) & 0x0f;
  }

  function solarLeapYear(year) {
    return ((lunarData(year) >>> 30) & 0x01) > 0;
  }

  // Days in a lunar month. isIntercalation must be boolean when month given.
  function lunarMonthDays(year, month, isIntercalation) {
    var d = lunarData(year);
    if (month !== undefined && month !== null && isIntercalation !== undefined && isIntercalation !== null) {
      if (isIntercalation === true && intercalationMonth(year) === month) {
        return ((d >>> 16) & 0x01) > 0 ? 30 : 29;
      }
      return ((d >>> (12 - month)) & 0x01) > 0 ? 30 : 29;
    }
    return (d >>> 17) & 0x1ff; // total days in the lunar year
  }

  function solarMonthDays(year, month) {
    if (month === 2 && solarLeapYear(year)) return 29;
    return SOLAR_DAYS[month - 1];
  }

  function solarYearDays(year) {
    return solarLeapYear(year) ? 366 : 365;
  }

  function initCumulative() {
    if (cumLunar.length) return;
    var l = 0, s = 0;
    for (var y = BASE_YEAR; y <= 2050; y++) {
      l += lunarMonthDays(y);
      s += solarYearDays(y);
      cumLunar[y - BASE_YEAR] = l;
      cumSolar[y - BASE_YEAR] = s;
    }
  }

  function lunarDaysBeforeYear(year) { // through `year`
    initCumulative();
    if (year < BASE_YEAR) return 0;
    return cumLunar[year - BASE_YEAR];
  }

  function solarDaysBeforeYear(year) { // through `year`
    initCumulative();
    if (year < BASE_YEAR) return 0;
    return cumSolar[year - BASE_YEAR];
  }

  function lunarDaysBeforeMonth(year, month, isIntercalation) {
    var days = 0;
    if (year >= BASE_YEAR && month > 0) {
      for (var m = 1; m <= month; m++) days += lunarMonthDays(year, m, false);
      if (isIntercalation === true) {
        var im = intercalationMonth(year);
        if (im > 0 && im < month + 1) days += lunarMonthDays(year, im, true);
      }
    }
    return days;
  }

  function lunarAbsDays(year, month, day, isIntercalation) {
    var days = lunarDaysBeforeYear(year - 1) + lunarDaysBeforeMonth(year, month - 1, true) + day;
    if (isIntercalation === true && intercalationMonth(year) === month) {
      days += lunarMonthDays(year, month, false);
    }
    return days;
  }

  function solarDaysBeforeMonth(year, month) {
    var days = 0;
    for (var m = 1; m <= month; m++) days += solarMonthDays(year, m);
    return days;
  }

  function solarAbsDays(year, month, day) {
    return solarDaysBeforeYear(year - 1) + solarDaysBeforeMonth(year, month - 1) + day - SOLAR_LUNAR_DAY_DIFF;
  }

  function isValidLunarDate(year, month, day, isIntercalation) {
    if (!(year >= BASE_YEAR && year <= 2050) || month < 1 || month > 12 || day < 1) return false;
    var v = year * 10000 + month * 100 + day;
    if (v < MIN_LUNAR || v > MAX_LUNAR) return false;
    if (isIntercalation && intercalationMonth(year) !== month) return false;
    return day <= lunarMonthDays(year, month, !!isIntercalation);
  }

  function isValidSolarDate(year, month, day) {
    if (!(year >= BASE_YEAR && year <= 2050) || month < 1 || month > 12 || day < 1) return false;
    var v = year * 10000 + month * 100 + day;
    if (v < MIN_SOLAR || v > MAX_SOLAR) return false;
    return day <= solarMonthDays(year, month);
  }

  // lunar -> solar. Returns {year, month, day, lunarYear, lunarMonth, lunarDay, isIntercalation} or null.
  function lunarToSolar(lunarYear, lunarMonth, lunarDay, isIntercalation) {
    isIntercalation = !!isIntercalation;
    if (!isValidLunarDate(lunarYear, lunarMonth, lunarDay, isIntercalation)) return null;
    var absDays = lunarAbsDays(lunarYear, lunarMonth, lunarDay, isIntercalation);
    var solarYear = absDays < solarAbsDays(lunarYear + 1, 1, 1) ? lunarYear : lunarYear + 1;
    var solarMonth = 0, solarDay = 0;
    for (var m = 12; m >= 1; m--) {
      var absByMonth = solarAbsDays(solarYear, m, 1);
      if (absDays >= absByMonth) {
        solarMonth = m;
        solarDay = absDays - absByMonth + 1;
        break;
      }
    }
    return {
      year: solarYear, month: solarMonth, day: solarDay,
      lunarYear: lunarYear, lunarMonth: lunarMonth, lunarDay: lunarDay,
      isIntercalation: isIntercalation
    };
  }

  // solar -> lunar. Returns {year, month, day (lunar), isIntercalation, solarYear, solarMonth, solarDay} or null.
  function solarToLunar(solarYear, solarMonth, solarDay) {
    if (!isValidSolarDate(solarYear, solarMonth, solarDay)) return null;
    var absDays = solarAbsDays(solarYear, solarMonth, solarDay);
    var lunarYear = absDays >= lunarAbsDays(solarYear, 1, 1, false) ? solarYear : solarYear - 1;
    var lunarMonth = 0, lunarDay = 0, isInter = false;
    for (var m = 12; m >= 1; m--) {
      var absByMonth = lunarAbsDays(lunarYear, m, 1, false);
      if (absDays >= absByMonth) {
        lunarMonth = m;
        if (intercalationMonth(lunarYear) === m) {
          isInter = absDays >= lunarAbsDays(lunarYear, m, 1, true);
        }
        lunarDay = absDays - lunarAbsDays(lunarYear, lunarMonth, 1, isInter) + 1;
        break;
      }
    }
    return {
      year: lunarYear, month: lunarMonth, day: lunarDay, isIntercalation: isInter,
      solarYear: solarYear, solarMonth: solarMonth, solarDay: solarDay
    };
  }

  global.KoreanLunar = {
    BASE_YEAR: BASE_YEAR,
    MIN_SOLAR: MIN_SOLAR,
    MAX_SOLAR: MAX_SOLAR,
    MIN_LUNAR: MIN_LUNAR,
    MAX_LUNAR: MAX_LUNAR,
    intercalationMonth: intercalationMonth,
    lunarMonthDays: lunarMonthDays,
    solarMonthDays: solarMonthDays,
    lunarToSolar: lunarToSolar,
    solarToLunar: solarToLunar,
    isValidLunarDate: isValidLunarDate,
    isValidSolarDate: isValidSolarDate
  };
})(typeof window !== 'undefined' ? window : globalThis);
