import type { ClassKind, RelKind } from '../model/uml';

export type Domain =
  | 'vehicles' | 'restaurant' | 'smarthome' | 'publishing' | 'maze'
  | 'survey' | 'shopping' | 'documents' | 'weather' | 'coffee';

export const DOMAINS: readonly Domain[] = [
  'vehicles', 'restaurant', 'smarthome', 'publishing', 'maze',
  'survey', 'shopping', 'documents', 'weather', 'coffee',
];

export const DOMAIN_LABELS: Record<Domain, string> = {
  vehicles: 'Vehicles & City',
  restaurant: 'Restaurant',
  smarthome: 'Smart Home',
  publishing: 'Publishing',
  maze: 'Maze Game',
  survey: 'Survey & Test',
  shopping: 'Shopping & Payments',
  documents: 'Document Processing',
  weather: 'Weather Station',
  coffee: 'Coffee Shop',
};

export interface EntitySpec {
  name: string;
  kind: ClassKind;
  attrs: string[];
  methods: string[];
  parent?: string;
  serializable: boolean;
}

export interface UtilitySpec { name: string; attrs: string[]; methods: string[] }

/** [from, to, kind, fromMult?, toMult?] — same direction conventions as Relation. */
export type AssocSpec = [string, string, RelKind, string?, string?];

export interface BackboneBank {
  app: { name: string; methods: string[] };
  entities: EntitySpec[];
  utilities: UtilitySpec[];
  associations: AssocSpec[];
}

/**
 * Entity shorthand: plain fields `name: Type` become private attributes with a public getter;
 * fields starting with `#` stay protected; `serialVersionUID` is added like the StudentRepo classes.
 */
function ent(name: string, fields: string[], methods: string[] = [], opts: { kind?: ClassKind; parent?: string; ser?: boolean; ctor?: boolean } = {}): EntitySpec {
  const ser = opts.ser ?? true;
  const attrs: string[] = ser ? ['static -serialVersionUID: long'] : [];
  const getters: string[] = [];
  for (const f of fields) {
    const prot = f.startsWith('#');
    const body = prot ? f.slice(1) : f;
    attrs.push(`${prot ? '#' : '-'}${body}`);
    const [n, t] = body.split(':').map((s) => s.trim());
    getters.push(`+${t === 'boolean' ? 'is' : 'get'}${n.charAt(0).toUpperCase()}${n.slice(1)}(): ${t}`);
  }
  const ctorParams = fields.slice(0, 3).map((f) => (f.startsWith('#') ? f.slice(1) : f).trim()).join(', ');
  const ctor = opts.ctor === false || opts.kind === 'interface' ? [] : [`+${name}(${ctorParams})`];
  return { name, kind: opts.kind ?? 'class', attrs, methods: [...ctor, ...getters.slice(0, 3), ...methods], parent: opts.parent, serializable: ser };
}

const U = {
  FileUtils: { name: 'FileUtils', attrs: [], methods: ['static +appendToFile(file: String, content: String): boolean', 'static +readLineByLine(filePath: String): List<String>', 'static +createDirectory(dirPath: String): boolean', 'static -sortPaths(paths: List<String>): List<String>'] },
  Validation: { name: 'Validation', attrs: [], methods: ['static +isInt(num: String): boolean', 'static +isDouble(num: String): boolean', 'static +isIntBetweenInclusive(start: int, end: int, num: String): boolean'] },
  Input: { name: 'Input', attrs: [], methods: ['static +readIntInRange(start: int, end: int): int', 'static +readLine(prompt: String): String'] },
  TimeHelper: { name: 'TimeHelper', attrs: [], methods: ['static +getUniqueTimeStamp(): String'] },
  SerializationHelper: { name: 'SerializationHelper', attrs: [], methods: ['static +serialize(type: Class<T>, obj: Object, dirPath: String, fileName: String): String', 'static +deserialize(type: Class<T>, path: String): T'] },
  FSConfig: { name: 'FSConfig', attrs: ['static +serialDir: String'], methods: [] },
  Triple: { name: 'Triple', attrs: ['static -serialVersionUID: long', '-val1: T', '-val2: T', '-val3: T'], methods: ['+Triple(val1: T, val2: T, val3: T)', '+getVal1(): T', '+getVal2(): T', '+getVal3(): T', '+equals(obj: Object): boolean'] },
  Pair: { name: 'Pair', attrs: ['-first: K', '-second: V'], methods: ['+Pair(first: K, second: V)', '+getFirst(): K', '+getSecond(): V'] },
  Output: { name: 'Output', attrs: [], methods: ['static +print(text: String): void', 'static +printList(items: List<String>): void'] },
} satisfies Record<string, UtilitySpec>;

const app = (name: string) => ({ name, methods: ['static +main(args: String[]): void', '-menuLoop(): void'] });

export const BACKBONES: Record<Domain, BackboneBank> = {
  vehicles: {
    app: app('CityApp'),
    entities: [
      ent('City', ['cityName: String', 'cityVehicles: Set<Vehicle>'], ['+registerVehicle(v: Vehicle): void', '+deregisterVehicle(v: Vehicle): void', 'static +serialize(city: City): String', 'static +deserialize(path: String): City']),
      ent('Vehicle', ['make: String', 'model: String', 'modelYear: int', 'odometer: int'], ['+move(newXLoc: int, newYLoc: int, newZLoc: int): boolean', 'abstract #moveVehicle(start: Triple<Integer>, end: Triple<Integer>, totalDistance: int): boolean', '+toString(): String'], { kind: 'abstract' }),
      ent('EnginePoweredVehicle', ['#engine: Engine', '#fuelTank: FuelTank'], ['abstract #modifyMPGBasedOnConditions(): double', '+getFuelRemaining(): double', '#determineFuelForDistance(distance: int): double'], { kind: 'abstract', parent: 'Vehicle' }),
      ent('Car', ['trunkCapacity: int'], ['#modifyMPGBasedOnConditions(): double', '#moveVehicle(start: Triple<Integer>, end: Triple<Integer>, totalDistance: int): boolean', 'static +deserializeAllCars(): List<Car>'], { parent: 'EnginePoweredVehicle' }),
      ent('SpeedBoat', ['bilgeRunning: boolean'], ['#modifyMPGBasedOnConditions(): double', '#moveVehicle(start: Triple<Integer>, end: Triple<Integer>, totalDistance: int): boolean', '-checkBilge(): void'], { parent: 'EnginePoweredVehicle' }),
      ent('GliderPlane', ['currentAltitude: int', 'averageDescent: int'], ['#moveVehicle(start: Triple<Integer>, end: Triple<Integer>, totalDist: int): boolean'], { parent: 'Vehicle' }),
      ent('Engine', ['liters: double', 'numCylinders: int', 'engineHP: int'], ['+necessaryFuel(distance: int): double', '+rev(gallons: double): int', '-calcHP(): int']),
      ent('FuelTank', ['maxGallons: double', 'currentGallons: double', 'fuel: Fuel'], ['+withdrawFuel(gallonsToRemove: double): double', '+refill(gallons: double): double', '+getPercentFuelRemaining(): int']),
      ent('Fuel', ['octane: int']),
      ent('FuelStation', [], ['+fill(tank: FuelTank, gallons: double): double'], { ser: false }),
      ent('Driver', ['name: String', 'licenseNumber: String'], ['+drive(v: Vehicle, miles: int): void']),
    ],
    utilities: [U.FileUtils, U.Validation, U.Input, U.TimeHelper, U.SerializationHelper, U.FSConfig, U.Triple],
    associations: [
      ['City', 'Vehicle', 'aggregation', '1', '0..*'], ['EnginePoweredVehicle', 'Engine', 'composition', '1', '1'], ['EnginePoweredVehicle', 'FuelTank', 'composition', '1', '1'],
      ['FuelTank', 'Fuel', 'aggregation', '1', '1'], ['FuelStation', 'FuelTank', 'dependency'], ['Driver', 'Vehicle', 'dependency'],
      ['CityApp', 'City', 'dependency'], ['CityApp', 'Driver', 'dependency'], ['CityApp', 'FuelStation', 'dependency'],
      ['Vehicle', 'Triple', 'dependency'], ['Vehicle', 'TimeHelper', 'dependency'], ['City', 'SerializationHelper', 'dependency'], ['City', 'FileUtils', 'dependency'], ['CityApp', 'Input', 'dependency'], ['Input', 'Validation', 'dependency'], ['SerializationHelper', 'FSConfig', 'dependency'],
    ],
  },
  restaurant: {
    app: app('RestaurantApp'),
    entities: [
      ent('Restaurant', ['name: String', 'tables: List<DiningTable>'], ['+seatParty(size: int): DiningTable', '+openForBusiness(): void']),
      ent('DiningTable', ['number: int', 'seats: int', 'occupied: boolean'], ['+clear(): void']),
      ent('Patron', ['name: String', 'phone: String'], ['+requestTable(size: int): void']),
      ent('GuestCheck', ['checkId: int', 'entries: List<MenuEntry>', 'total: double'], ['+addEntry(e: MenuEntry): void', '+computeTotal(): double']),
      ent('MenuEntry', ['title: String', 'price: double', 'vegetarian: boolean']),
      ent('Employee', ['name: String', 'wage: double'], ['abstract +work(): void'], { kind: 'abstract' }),
      ent('SousChef', ['station: String'], ['+work(): void'], { parent: 'Employee' }),
      ent('Busser', ['section: int'], ['+work(): void'], { parent: 'Employee' }),
      ent('Reservation', ['time: Date', 'partySize: int'], ['+confirm(): boolean']),
      ent('Bill', ['amount: double', 'tip: double'], ['+split(ways: int): double[]']),
    ],
    utilities: [U.FileUtils, U.Validation, U.Input, U.TimeHelper, U.SerializationHelper, U.Pair],
    associations: [
      ['Restaurant', 'DiningTable', 'aggregation', '1', '1..*'], ['Restaurant', 'Employee', 'aggregation', '1', '1..*'], ['DiningTable', 'GuestCheck', 'aggregation', '1', '0..*'],
      ['GuestCheck', 'MenuEntry', 'aggregation', '1', '1..*'], ['GuestCheck', 'Bill', 'composition', '1', '1'], ['Patron', 'Reservation', 'dependency'], ['Reservation', 'DiningTable', 'association', '0..*', '1'],
      ['RestaurantApp', 'Restaurant', 'dependency'], ['RestaurantApp', 'Patron', 'dependency'], ['RestaurantApp', 'Input', 'dependency'], ['Input', 'Validation', 'dependency'],
      ['Reservation', 'TimeHelper', 'dependency'], ['Restaurant', 'SerializationHelper', 'dependency'], ['SerializationHelper', 'FileUtils', 'dependency'], ['Bill', 'Pair', 'dependency'],
    ],
  },
  smarthome: {
    app: app('SmartHomeApp'),
    entities: [
      ent('Home', ['address: String', 'rooms: List<HomeRoom>'], ['+addRoom(r: HomeRoom): void', '+awayMode(): void']),
      ent('HomeRoom', ['name: String', 'floor: int'], ['+addDevice(d: Device): void']),
      ent('Device', ['deviceId: String', 'online: boolean'], ['abstract +powerOn(): void', 'abstract +powerOff(): void'], { kind: 'abstract' }),
      ent('ClimateSensor', ['celsius: double'], ['+powerOn(): void', '+powerOff(): void'], { parent: 'Device' }),
      ent('SmartPlug', ['watts: double'], ['+powerOn(): void', '+powerOff(): void'], { parent: 'Device' }),
      ent('Resident', ['name: String', 'pin: String'], ['+authenticate(pin: String): boolean']),
      ent('Schedule', ['cron: String', 'enabled: boolean'], ['+due(now: Date): boolean']),
      ent('EnergyMeter', ['kwh: double'], ['+record(watts: double): void']),
      ent('WifiRouter', ['ssid: String', 'channel: int'], ['+connect(d: Device): boolean']),
    ],
    utilities: [U.FileUtils, U.Validation, U.Input, U.TimeHelper, U.SerializationHelper, U.Output],
    associations: [
      ['Home', 'HomeRoom', 'composition', '1', '1..*'], ['HomeRoom', 'Device', 'aggregation', '1', '0..*'], ['Resident', 'Home', 'dependency'], ['Schedule', 'Device', 'dependency'],
      ['EnergyMeter', 'Device', 'dependency'], ['Device', 'WifiRouter', 'association', '0..*', '1'], ['SmartHomeApp', 'Home', 'dependency'], ['SmartHomeApp', 'Resident', 'dependency'],
      ['SmartHomeApp', 'Input', 'dependency'], ['Input', 'Validation', 'dependency'], ['Schedule', 'TimeHelper', 'dependency'], ['Home', 'SerializationHelper', 'dependency'],
      ['SerializationHelper', 'FileUtils', 'dependency'], ['EnergyMeter', 'Output', 'dependency'],
    ],
  },
  publishing: {
    app: app('PublishingApp'),
    entities: [
      ent('PublishingHouse', ['name: String', 'imprints: List<Imprint>'], ['+acquire(m: Manuscript): Contract']),
      ent('Imprint', ['name: String', 'focus: String'], ['+addTitle(t: Title): void']),
      ent('Title', ['isbn: String', 'titleText: String', 'year: int'], ['+toString(): String']),
      ent('Author', ['name: String', 'royaltyRate: double'], ['+submit(m: Manuscript): void']),
      ent('Editor', ['name: String', 'genre: String'], ['+review(m: Manuscript): String']),
      ent('Manuscript', ['wordCount: int', 'draft: int'], ['+revise(notes: String): void']),
      ent('Contract', ['advance: double', 'signed: Date'], ['+isActive(): boolean']),
      ent('RoyaltyStatement', ['amount: double', 'quarter: int']),
      ent('Translator', ['name: String', 'languages: List<String>'], ['+translate(m: Manuscript, lang: String): Manuscript']),
    ],
    utilities: [U.FileUtils, U.Validation, U.Input, U.TimeHelper, U.SerializationHelper, U.FSConfig],
    associations: [
      ['PublishingHouse', 'Imprint', 'aggregation', '1', '1..*'], ['Imprint', 'Title', 'aggregation', '1', '0..*'], ['Title', 'Author', 'association', '0..*', '1..*'],
      ['Editor', 'Manuscript', 'dependency'], ['Author', 'Manuscript', 'aggregation', '1', '0..*'], ['Contract', 'Author', 'association', '0..*', '1'], ['Contract', 'RoyaltyStatement', 'composition', '1', '0..*'],
      ['Translator', 'Manuscript', 'dependency'], ['PublishingApp', 'PublishingHouse', 'dependency'], ['PublishingApp', 'Editor', 'dependency'], ['PublishingApp', 'Translator', 'dependency'],
      ['PublishingApp', 'Input', 'dependency'], ['Input', 'Validation', 'dependency'], ['Contract', 'TimeHelper', 'dependency'], ['PublishingHouse', 'SerializationHelper', 'dependency'],
      ['SerializationHelper', 'FileUtils', 'dependency'], ['SerializationHelper', 'FSConfig', 'dependency'],
    ],
  },
  maze: {
    app: app('MazeApp'),
    entities: [
      ent('Maze', ['width: int', 'height: int', 'cells: List<MazeCell>'], ['+cellAt(x: int, y: int): MazeCell', '+isSolvable(): boolean']),
      ent('MazeCell', ['x: int', 'y: int', 'visited: boolean'], ['+neighbors(): List<MazeCell>']),
      ent('Player', ['name: String', 'health: int', 'location: Location'], ['+moveTo(cell: MazeCell): boolean', '+pickUp(i: Item): void']),
      ent('Item', ['name: String', 'weight: int'], ['abstract +use(p: Player): void'], { kind: 'abstract' }),
      ent('TreasureChest', ['value: int'], ['+use(p: Player): void'], { parent: 'Item' }),
      ent('DoorKey', ['doorId: int'], ['+use(p: Player): void'], { parent: 'Item' }),
      ent('Location', ['row: int', 'col: int'], ['+distanceTo(o: Location): int']),
      ent('HighScoreTable', ['scores: List<Integer>'], ['+submit(score: int): void']),
      ent('GameSettings', ['difficulty: String', 'soundOn: boolean'], ['+load(path: String): void']),
    ],
    utilities: [U.FileUtils, U.Validation, U.Input, U.TimeHelper, U.SerializationHelper, U.Pair],
    associations: [
      ['Maze', 'MazeCell', 'composition', '1', '1..*'], ['Player', 'Location', 'composition', '1', '1'], ['Player', 'Item', 'aggregation', '1', '0..*'], ['MazeCell', 'Item', 'aggregation', '1', '0..*'],
      ['MazeApp', 'Maze', 'dependency'], ['MazeApp', 'Player', 'dependency'], ['MazeApp', 'HighScoreTable', 'dependency'], ['MazeApp', 'GameSettings', 'dependency'],
      ['MazeApp', 'Input', 'dependency'], ['Input', 'Validation', 'dependency'], ['HighScoreTable', 'SerializationHelper', 'dependency'], ['SerializationHelper', 'FileUtils', 'dependency'],
      ['HighScoreTable', 'TimeHelper', 'dependency'], ['Maze', 'Pair', 'dependency'],
    ],
  },
  survey: {
    app: app('SurveyApp'),
    entities: [
      ent('Survey', ['surveyName: String', 'questions: List<Question>'], ['+addQuestion(q: Question): void', '+take(p: Participant): void', 'static +serialize(s: Survey): String', 'static +deserialize(path: String): Survey']),
      ent('Exam', ['answerKey: List<Response>'], ['+grade(responses: List<Response>): double'], { parent: 'Survey' }),
      ent('Question', ['prompt: String', 'responses: List<Response>'], ['abstract +display(): void', 'abstract +collectResponse(): Response'], { kind: 'abstract' }),
      ent('TrueFalse', [], ['+display(): void', '+collectResponse(): Response'], { parent: 'Question' }),
      ent('MultipleChoice', ['choices: List<String>', 'numAnswers: int'], ['+display(): void', '+collectResponse(): Response'], { parent: 'Question' }),
      ent('Essay', ['maxWords: int'], ['+display(): void', '+collectResponse(): Response'], { parent: 'Question' }),
      ent('Response', ['text: String'], ['+matches(other: Response): boolean']),
      ent('Participant', ['name: String', 'email: String'], ['+answer(q: Question): Response']),
    ],
    utilities: [U.FileUtils, U.Validation, U.Input, U.TimeHelper, U.SerializationHelper, U.Output],
    associations: [
      ['Survey', 'Question', 'aggregation', '1', '1..*'], ['Question', 'Response', 'aggregation', '1', '0..*'], ['Participant', 'Survey', 'dependency'],
      ['SurveyApp', 'Survey', 'dependency'], ['SurveyApp', 'Participant', 'dependency'], ['SurveyApp', 'Input', 'dependency'], ['Input', 'Validation', 'dependency'],
      ['Survey', 'SerializationHelper', 'dependency'], ['SerializationHelper', 'FileUtils', 'dependency'], ['Survey', 'TimeHelper', 'dependency'], ['Question', 'Output', 'dependency'],
    ],
  },
  shopping: {
    app: app('StoreApp'),
    entities: [
      ent('Store', ['name: String', 'catalog: List<CatalogItem>'], ['+find(sku: String): CatalogItem']),
      ent('Shopper', ['name: String', 'email: String'], ['+checkout(b: Basket): Invoice']),
      ent('Basket', ['lines: List<LineItem>'], ['+add(line: LineItem): void', '+subtotal(): double']),
      ent('LineItem', ['sku: String', 'qty: int', 'unitPrice: double'], ['+lineTotal(): double']),
      ent('CatalogItem', ['sku: String', 'title: String', 'price: double']),
      ent('Address', ['street: String', 'city: String', 'zip: String']),
      ent('Invoice', ['number: int', 'total: double'], ['+markPaid(): void']),
      ent('Shipment', ['tracking: String', 'shipped: Date'], ['+eta(): Date']),
      ent('ProductReview', ['stars: int', 'text: String']),
    ],
    utilities: [U.FileUtils, U.Validation, U.Input, U.TimeHelper, U.SerializationHelper, U.Pair],
    associations: [
      ['Store', 'CatalogItem', 'aggregation', '1', '0..*'], ['Shopper', 'Basket', 'composition', '1', '1'], ['Basket', 'LineItem', 'composition', '1', '0..*'], ['LineItem', 'CatalogItem', 'association', '0..*', '1'],
      ['Shopper', 'Address', 'aggregation', '1', '1..*'], ['Invoice', 'Shipment', 'aggregation', '1', '0..1'], ['CatalogItem', 'ProductReview', 'aggregation', '1', '0..*'], ['Shopper', 'Invoice', 'dependency'],
      ['StoreApp', 'Store', 'dependency'], ['StoreApp', 'Shopper', 'dependency'], ['StoreApp', 'Input', 'dependency'], ['Input', 'Validation', 'dependency'],
      ['Shipment', 'TimeHelper', 'dependency'], ['Store', 'SerializationHelper', 'dependency'], ['SerializationHelper', 'FileUtils', 'dependency'], ['Basket', 'Pair', 'dependency'],
    ],
  },
  documents: {
    app: app('DocumentApp'),
    entities: [
      ent('Workspace', ['name: String', 'owner: AppUser'], ['+share(u: AppUser): void']),
      ent('Directory', ['path: String', 'files: List<DocFile>'], ['+list(): List<DocFile>']),
      ent('DocFile', ['name: String', 'sizeBytes: long'], ['+rename(newName: String): void']),
      ent('Revision', ['number: int', 'author: String'], ['+diff(other: Revision): String']),
      ent('AppUser', ['name: String', 'role: String'], ['+canEdit(f: DocFile): boolean']),
      ent('Permission', ['level: String'], ['+allows(action: String): boolean']),
      ent('DocTemplate', ['templateName: String'], ['+instantiate(): DocFile']),
      ent('ReviewComment', ['text: String', 'resolved: boolean'], ['+resolve(): void']),
      ent('Tag', ['label: String']),
    ],
    utilities: [U.FileUtils, U.Validation, U.Input, U.TimeHelper, U.SerializationHelper, U.FSConfig],
    associations: [
      ['Workspace', 'Directory', 'composition', '1', '1..*'], ['Directory', 'DocFile', 'aggregation', '1', '0..*'], ['DocFile', 'Revision', 'composition', '1', '1..*'], ['Workspace', 'AppUser', 'association', '0..*', '1'],
      ['AppUser', 'Permission', 'aggregation', '1', '1..*'], ['DocTemplate', 'DocFile', 'dependency'], ['DocFile', 'ReviewComment', 'aggregation', '1', '0..*'], ['DocFile', 'Tag', 'aggregation', '0..*', '0..*'],
      ['DocumentApp', 'Workspace', 'dependency'], ['DocumentApp', 'DocTemplate', 'dependency'], ['DocumentApp', 'Input', 'dependency'], ['Input', 'Validation', 'dependency'],
      ['Revision', 'TimeHelper', 'dependency'], ['Workspace', 'SerializationHelper', 'dependency'], ['SerializationHelper', 'FileUtils', 'dependency'], ['SerializationHelper', 'FSConfig', 'dependency'],
    ],
  },
  weather: {
    app: app('WeatherApp'),
    entities: [
      ent('Station', ['stationId: String', 'lat: double', 'lon: double'], ['+record(r: Reading): void']),
      ent('Reading', ['temp: double', 'humidity: double', 'takenAt: Date']),
      ent('Region', ['name: String', 'stations: List<Station>'], ['+average(): double']),
      ent('DailyOutlook', ['high: double', 'low: double', 'precipChance: int']),
      ent('WeatherAlert', ['level: int', 'message: String'], ['+escalate(): void']),
      ent('Satellite', ['name: String', 'orbit: String'], ['+downlink(): byte[]']),
      ent('Meteorologist', ['name: String', 'certified: boolean'], ['+issue(o: DailyOutlook): void']),
      ent('ReadingArchive', ['years: int'], ['+query(from: Date, to: Date): List<Reading>']),
      ent('Instrument', ['serial: String'], ['abstract +sample(): double'], { kind: 'abstract' }),
      ent('RainBucket', ['capacityMm: int'], ['+sample(): double'], { parent: 'Instrument' }),
    ],
    utilities: [U.FileUtils, U.Validation, U.Input, U.TimeHelper, U.SerializationHelper, U.Triple],
    associations: [
      ['Region', 'Station', 'aggregation', '1', '1..*'], ['Station', 'Reading', 'composition', '1', '0..*'], ['Station', 'Instrument', 'aggregation', '1', '1..*'], ['Meteorologist', 'DailyOutlook', 'dependency'],
      ['DailyOutlook', 'WeatherAlert', 'aggregation', '1', '0..*'], ['Satellite', 'Region', 'association', '0..*', '1..*'], ['ReadingArchive', 'Reading', 'aggregation', '1', '0..*'],
      ['WeatherApp', 'Region', 'dependency'], ['WeatherApp', 'Meteorologist', 'dependency'], ['WeatherApp', 'ReadingArchive', 'dependency'], ['WeatherApp', 'Input', 'dependency'], ['Input', 'Validation', 'dependency'],
      ['Reading', 'TimeHelper', 'dependency'], ['ReadingArchive', 'SerializationHelper', 'dependency'], ['SerializationHelper', 'FileUtils', 'dependency'], ['Station', 'Triple', 'dependency'],
    ],
  },
  coffee: {
    app: app('CafeApp'),
    entities: [
      ent('Cafe', ['name: String', 'staff: List<CafeEmployee>'], ['+open(): void', '+close(): void']),
      ent('Regular', ['name: String', 'stars: int'], ['+order(drink: String): void']),
      ent('LoyaltyCard', ['points: int'], ['+redeem(points: int): boolean']),
      ent('BeanLot', ['origin: String', 'roast: String', 'kg: double'], ['+freshness(): int']),
      ent('Supplier', ['name: String', 'leadDays: int'], ['+orderBeans(kg: double): BeanLot']),
      ent('OrderTicket', ['number: int', 'items: List<String>'], ['+print(): void']),
      ent('CafeEmployee', ['name: String', 'hourly: double'], ['abstract +work(): void'], { kind: 'abstract' }),
      ent('ShiftLead', ['keyHolder: boolean'], ['+work(): void'], { parent: 'CafeEmployee' }),
      ent('Trainee', ['weeksIn: int'], ['+work(): void'], { parent: 'CafeEmployee' }),
    ],
    utilities: [U.FileUtils, U.Validation, U.Input, U.TimeHelper, U.SerializationHelper, U.Output],
    associations: [
      ['Cafe', 'CafeEmployee', 'aggregation', '1', '1..*'], ['Regular', 'LoyaltyCard', 'composition', '1', '0..1'], ['Supplier', 'BeanLot', 'dependency'], ['Cafe', 'BeanLot', 'aggregation', '1', '0..*'],
      ['Regular', 'OrderTicket', 'dependency'], ['CafeApp', 'Cafe', 'dependency'], ['CafeApp', 'Regular', 'dependency'], ['CafeApp', 'Supplier', 'dependency'], ['CafeApp', 'Input', 'dependency'],
      ['Input', 'Validation', 'dependency'], ['OrderTicket', 'TimeHelper', 'dependency'], ['Cafe', 'SerializationHelper', 'dependency'], ['SerializationHelper', 'FileUtils', 'dependency'], ['OrderTicket', 'Output', 'dependency'],
    ],
  },
};
