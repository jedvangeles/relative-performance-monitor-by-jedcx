'use strict';
importScripts('../assets/bot1-engine.js', '../Exhaustion/engine.js', 'engine.js');
onmessage = ({ data: { bars, settings } }) => {
  try {


    // Each group of six numbers holds the time, four prices and volume. -jedcx
    const candles = [];
    for (let i = 0; i < bars.length; i += 6) {
      const openTime = bars[i];
      candles.push({
        openTime,
        closeTime: openTime + 59000,
        open: bars[i + 1],
        high: bars[i + 2],
        low: bars[i + 3],
        close: bars[i + 4],
        volume: bars[i + 5],
      });
    }
    const result = self.MasterizingBot.analyze(candles, settings);


    // The page already has the candles. No need to send them back. -jedcx
    delete result.candles;
    postMessage({ result });
  } catch (e) {
    postMessage({ error: e.message });
  }
};
