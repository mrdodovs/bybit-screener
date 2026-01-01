const axios = require("axios");
const { RSI, EMA } = require("technicalindicators");

const BASE = "https://api.bybit.com";

const TIMEFRAMES = {
  scalp: ["5", "15"],
  swing: ["30", "60", "240"]
};

async function getTopPerpetuals(limit = 30) {
  const res = await axios.get(`${BASE}/v5/market/tickers`, {
    params: { category: "linear" }
  });

  return res.data.result.list
    .filter(p => p.symbol.endsWith("USDT"))
    .sort((a, b) => Number(b.turnover24h) - Number(a.turnover24h))
    .slice(0, limit)
    .map(p => p.symbol);
}

async function getCandles(symbol, interval) {
  const res = await axios.get(`${BASE}/v5/market/kline`, {
    params: {
      category: "linear",
      symbol,
      interval,
      limit: 120
    }
  });

  return res.data.result.list.map(c => ({
    open: Number(c[1]),
    high: Number(c[2]),
    low: Number(c[3]),
    close: Number(c[4])
  })).reverse();
}

function analyze(symbol, tf, candles, type) {
  const closes = candles.map(c => c.close);
  const highs = candles.map(c => c.high);
  const lows = candles.map(c => c.low);

  const rsi = RSI.calculate({ values: closes, period: 14 });
  const ema8 = EMA.calculate({ values: closes, period: 8 });
  const ema21 = EMA.calculate({ values: closes, period: 21 });

  if (rsi.length < 2) return null;

  const lastRsi = rsi[rsi.length - 1];
  const prevRsi = rsi[rsi.length - 2];

  const lastEma8 = ema8[ema8.length - 1];
  const lastEma21 = ema21[ema21.length - 1];

  if (!(lastRsi < 40 && prevRsi < lastRsi && lastEma8 > lastEma21)) {
    return null;
  }

  const entry = closes.at(-1);
  const stop = type === "SWING"
    ? Math.min(...lows.slice(-10))
    : Math.min(...lows.slice(-5));

  const risk = entry - stop;
  const tp = entry + risk * 2;

  return {
    symbol,
    tf,
    type,
    entry: entry.toFixed(4),
    stop: stop.toFixed(4),
    tp: tp.toFixed(4)
  };
}

async function scan() {
  const results = [];
  const symbols = await getTopPerpetuals(30);

  for (const symbol of symbols) {
    for (const [type, tfs] of Object.entries(TIMEFRAMES)) {
      for (const tf of tfs) {
        try {
          const candles = await getCandles(symbol, tf);
          const signal = analyze(
            symbol,
            tf,
            candles,
            type.toUpperCase()
          );
          if (signal) results.push(signal);
        } catch (_) {}
      }
    }
  }

  return results;
}

module.exports = scan;
