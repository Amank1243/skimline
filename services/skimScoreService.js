// Skim score: rates each hour from 0 (bad) to 10 (perfect) for skimboarding.
// Every factor is first scored from 0 to 1, then combined using the weights below.

const WEIGHTS = {
    tide: 0.4,    // Is the tide inside this beach's ideal range?
    waves: 0.3,   // 2-5 ft shorebreak with a short period (half height, half period)
    wind: 0.2,    // As little wind as possible
    weather: 0.1  // Sunny and dry is best
};

// Each ideal tide label is a slice of the day's tide range, from 0 (lowest tide) to 1 (highest).
// The range is split into thirds: low, mid, high.
const TIDE_LABELS = {
    'low':      { from: 0,     to: 1 / 3 },
    'low-mid':  { from: 0,     to: 2 / 3 },
    'mid':      { from: 1 / 3, to: 2 / 3 },
    'mid-high': { from: 1 / 3, to: 1 },
    'high':     { from: 2 / 3, to: 1 }
};

// How far outside the ideal slice (as a fraction of the day's range) before the tide score hits 0
const TIDE_TOLERANCE = 1 / 6;

// Ideal shorebreak height in feet, and where the score hits 0 on either side
const WAVE_HEIGHT = { zeroBelow: 0.5, idealMin: 2, idealMax: 5, zeroAbove: 8 };

// Wave period in seconds: short periods mean waves break close together
const WAVE_PERIOD = { full: 8, zero: 14 };

// Wind in mph
const WIND = { full: 3, zero: 15 };

// A score is "good" at or above this, used to find the best window of the day
const GOOD_SCORE = 7;

// Keep a number between 0 and 1
const clamp01 = (value) => Math.min(1, Math.max(0, value));

// 1 when value <= full, 0 when value >= zero, and a straight line in between
const rampDown = (value, full, zero) => clamp01((zero - value) / (zero - full));

// tideLevel: where the tide is in today's range, 0 = lowest, 1 = highest
const scoreTide = (tideLevel, idealTide) => {
    const { from, to } = TIDE_LABELS[idealTide];

    if (tideLevel >= from && tideLevel <= to) {
        return 1;
    }

    const distance = tideLevel < from
        ? from - tideLevel
        : tideLevel - to;

    return clamp01(1 - distance / TIDE_TOLERANCE);
};

const scoreWaveHeight = (heightFt) => {
    if (heightFt < WAVE_HEIGHT.idealMin) {
        return clamp01((heightFt - WAVE_HEIGHT.zeroBelow) / (WAVE_HEIGHT.idealMin - WAVE_HEIGHT.zeroBelow));
    }

    if (heightFt > WAVE_HEIGHT.idealMax) {
        return rampDown(heightFt, WAVE_HEIGHT.idealMax, WAVE_HEIGHT.zeroAbove);
    }

    return 1;
};

const scoreWaves = (heightFt, periodS) => {
    const height = scoreWaveHeight(heightFt);
    const period = rampDown(periodS, WAVE_PERIOD.full, WAVE_PERIOD.zero);

    return (height + period) / 2;
};

const scoreWind = (windMph) => rampDown(windMph, WIND.full, WIND.zero);

// Clouds and rain each take away up to half the weather score
const scoreWeather = (cloudPercent, chanceOfRain) => {
    return clamp01(1 - 0.5 * (cloudPercent / 100) - 0.5 * (chanceOfRain / 100));
};

const round = (value, decimals) => Number(value.toFixed(decimals));

// Combine the hourly data from all three APIs and score every hour they have in common.
// tides:   { '2026-12-12 07:00': 0.84 }                         (NOAA)
// waves:   { '2026-12-12 07:00': { waveHeightFt, wavePeriodS } } (Open-Meteo)
// weather: { '2026-12-12 07:00': { windMph, cloudPercent, ... } } (WeatherAPI)
// idealTide: one of the TIDE_LABELS, e.g. 'low-mid'
const scoreHours = (tides, waves, weather, idealTide) => {
    const hours = [];

    // Today's lowest and highest tide, so each hour's tide can be placed between them
    const tideHeights = Object.values(tides);
    const lowestTide = Math.min(...tideHeights);
    const tideRange = Math.max(...tideHeights) - lowestTide;

    for (const time of Object.keys(weather).sort()) {
        // Only score hours where all three APIs returned data
        if (tides[time] === undefined || waves[time] === undefined) {
            continue;
        }

        const tideM = tides[time];
        const tideLevel = tideRange > 0 ? (tideM - lowestTide) / tideRange : 0.5;
        const { waveHeightFt, wavePeriodS } = waves[time];
        const { windMph, cloudPercent, chanceOfRain, isDaylight, condition } = weather[time];

        const breakdown = {
            tide: scoreTide(tideLevel, idealTide),
            waves: scoreWaves(waveHeightFt, wavePeriodS),
            wind: scoreWind(windMph),
            weather: scoreWeather(cloudPercent, chanceOfRain)
        };

        const score = 10 * (
            WEIGHTS.tide * breakdown.tide +
            WEIGHTS.waves * breakdown.waves +
            WEIGHTS.wind * breakdown.wind +
            WEIGHTS.weather * breakdown.weather
        );

        hours.push({
            time,
            score: round(score, 1),
            isDaylight,
            tideM: round(tideM, 2),
            tideLevel: round(tideLevel, 2), // 0 = today's low, 1 = today's high
            waveHeightFt: round(waveHeightFt, 1),
            wavePeriodS: round(wavePeriodS, 1),
            windMph,
            cloudPercent,
            chanceOfRain,
            condition,
            // Each factor from 0 to 1, so the frontend can show why an hour scored the way it did
            breakdown: {
                tide: round(breakdown.tide, 2),
                waves: round(breakdown.waves, 2),
                wind: round(breakdown.wind, 2),
                weather: round(breakdown.weather, 2)
            }
        });
    }

    return hours;
};

// Find the best stretch of back-to-back daylight hours that all score GOOD_SCORE or higher.
// Picks the window with the highest average score, or returns null if no hour is good.
const findBestWindow = (hours) => {
    let best = null;
    let current = [];

    const finishWindow = () => {
        if (current.length > 0) {
            const average = current.reduce((sum, hour) => sum + hour.score, 0) / current.length;

            if (!best || average > best.averageScore) {
                best = {
                    start: current[0].time,
                    end: current[current.length - 1].time,
                    hours: current.length,
                    averageScore: round(average, 1)
                };
            }
        }

        current = [];
    };

    for (const hour of hours) {
        if (hour.isDaylight && hour.score >= GOOD_SCORE) {
            current.push(hour);
        } else {
            finishWindow();
        }
    }

    finishWindow();

    return best;
};

module.exports = { scoreHours, findBestWindow, WEIGHTS };
