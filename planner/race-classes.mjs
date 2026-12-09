// The Dec 8 schedule also includes the Garage 56 Camaro in One Stint Sprint.
// ACO classifies the Camaro as an Innovative Car.
// https://www.speedracing.com.br/le-mans-ultimate-calendario-corridas-8-dezembro-2026/
// https://www.24h-lemans.com/en/news/mission-accomplished-for-the-hendrick-motorsports-chevrolet-camaro-zl1-57685
const GARAGE_56_SERIES = new Set([
  'fef8d51b-c86c-5eb6-aa1d-68f966846af2', // Garage 56 Sprint
  'ab450244-707a-5cc1-aa7c-025b518e71c7'  // NASCAR to Le Mans
]);
const ONE_STINT_SPRINT = 'caae5a73-45ae-543c-9613-d4710343db5e';

export function displayClasses(race) {
  const published = race.classes.filter(value => value !== '?');
  if (race.week !== '2026-12-08') return published;
  if (!published.length && GARAGE_56_SERIES.has(race.id)) return ['Innovative'];
  if (race.id === ONE_STINT_SPRINT && published.length === 1 && published[0] === 'Hypercar') {
    return [...published, 'Innovative'];
  }
  return published;
}
