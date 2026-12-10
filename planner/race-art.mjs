// Released LMU venues through v1.5. Aliases select art only. The card's
// circuit name and schedule identity still come from the published event.
const venues = [
  ['Bahrain', 'bahrain-circuit', 'Bahrain International Circuit', 'Sakhir'],
  ['Barcelona', 'barcelona-circuit', 'Circuit de Barcelona-Catalunya', 'Barcelona-Catalunya', 'Catalunya'],
  ['COTA', 'cota-circuit', 'Circuit of the Americas'],
  ['Daytona', 'daytona-circuit', 'Daytona International Speedway'],
  ['Fuji', 'fuji-circuit', 'Fuji Speedway'],
  ['Imola', 'imola-circuit', 'Autodromo Internazionale Enzo e Dino Ferrari', 'Autodromo Enzo e Dino Ferrari'],
  ['Indianapolis', 'indianapolis-circuit', 'Indianapolis Motor Speedway', 'Indianapolis Road Course', 'Indianapolis_2026'],
  ['Interlagos', 'interlagos-circuit', 'Autódromo José Carlos Pace', 'Autódromo de Interlagos'],
  ['Laguna Seca', 'laguna-seca-circuit', 'WeatherTech Raceway Laguna Seca', 'LagunaSeca_2026'],
  ['Le Mans', 'le-mans-circuit', 'Circuit de la Sarthe', '24 Heures du Mans'],
  ['Long Beach', 'long-beach-circuit', 'Streets of Long Beach', 'Long Beach Street Circuit', 'LongBeach_2026'],
  ['Lusail', 'lusail-circuit', 'Losail', 'Qatar', 'Lusail International Circuit', 'Losail International Circuit'],
  ['Monza', 'monza-circuit', 'Autodromo Nazionale Monza'],
  ['Paul Ricard', 'paul-ricard-circuit', 'Circuit Paul Ricard', 'Le Castellet'],
  ['Portimão', 'portimao-circuit', 'Algarve International Circuit', 'Autódromo Internacional do Algarve'],
  ['Road Atlanta', 'road-atlanta-corner', 'Michelin Raceway Road Atlanta', 'RoadAtlanta_2026'],
  ['Sebring', 'sebring-circuit', 'Sebring International Raceway'],
  ['Silverstone', 'silverstone-circuit', 'Silverstone Circuit', 'Silverstone International'],
  ['Spa', 'spa', 'Spa-Francorchamps', 'Circuit de Spa-Francorchamps'],
  ['Watkins Glen', 'watkins-glen', 'Watkins Glen International', 'Watkins Glen Short', 'WatkinsGlen_2026']
];
const venueKey = name => typeof name === 'string' ? name.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase() : '';
const venueByName = new Map(venues.flatMap(([name, file, ...aliases]) =>
  [name, ...aliases].map(alias => [venueKey(alias), { name, file }])
));

const classPhotos = new Map([
  ['Daytona', [{ file: 'daytona-hypercar', classes: ['Hypercar'] }]],
  ['Le Mans', [
    { file: 'le-mans-lmp3', classes: ['LMP3'] },
    { file: 'le-mans-hypercar', classes: ['Hypercar'] }
  ]],
  ['Monza', [{ file: 'monza-lmp2', classes: ['LMP2', 'LMP2 (ELMS)'] }]],
  ['Spa', [{ file: 'spa-gte', classes: ['GTE'] }]],
  ['Watkins Glen', [
    { file: 'watkins-hypercar', classes: ['Hypercar'] },
    { file: 'watkins-gt3', classes: ['LMGT3'] }
  ]]
]);

const countries = {
  Bahrain: 'bh', Barcelona: 'es', COTA: 'us', Daytona: 'us', Fuji: 'jp',
  Imola: 'it', Indianapolis: 'us', Interlagos: 'br', 'Laguna Seca': 'us',
  'Le Mans': 'fr', 'Long Beach': 'us', Lusail: 'qa', Monza: 'it',
  'Paul Ricard': 'fr', 'Portimão': 'pt', 'Road Atlanta': 'us', Sebring: 'us',
  Silverstone: 'gb', Spa: 'be', 'Watkins Glen': 'us'
};

export function circuitCountry(track) {
  return countries[venueByName.get(venueKey(track))?.name];
}

export function racePhoto(track, classes, usedImages = new Set()) {
  const venue = venueByName.get(venueKey(track));
  if (!venue) return;
  const photo = classPhotos.get(venue.name)?.find(candidate =>
    !usedImages.has(candidate.file) && candidate.classes.some(name => classes.includes(name))
  );
  if (photo) usedImages.add(photo.file);
  return `race-art/${photo?.file ?? venue.file}.webp`;
}
