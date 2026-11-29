import type { Diagram, PatternInstance } from '../model/answer';
import { attributesOf, childrenOf, classById, dependsOn, linked, methodsOf, parentsOf, type DiagramBuilder } from '../model/diagram';
import type { Rng } from '../generator/rng';
import type { BuildResult, PatternTemplate, Theme } from './types';
import { Reasons, isAbstractType, lowerFirst, newInstance, parentKind, pickN, withRole } from './util';

interface CollectionSpec { name: string; storage: string; iterator: string }

export interface IteratorTheme extends Theme {
  client: string;
  aggregate: string;
  item: string;
  iterator: string;
  collections: CollectionSpec[];
}

const T = (t: IteratorTheme) => t;

const themes: IteratorTheme[] = [
  T({ id: 'canonical', domains: [], client: 'Client', aggregate: 'IterableCollection', item: 'Object', iterator: 'Iterator',
    collections: [{ name: 'ConcreteCollection', storage: '-items: Object[]', iterator: 'ConcreteIterator' }] }),
  T({ id: 'it-menu', domains: ['restaurant', 'coffee'], client: 'Waitress', aggregate: 'Menu', item: 'MenuItem', iterator: 'MenuIterator',
    collections: [{ name: 'DinerMenu', storage: '-items: MenuItem[]', iterator: 'DinerMenuIterator' },
      { name: 'PancakeHouseMenu', storage: '-items: ArrayList<MenuItem>', iterator: 'PancakeMenuIterator' },
      { name: 'CafeMenu', storage: '-items: HashMap<String, MenuItem>', iterator: 'CafeMenuIterator' }] }),
  T({ id: 'it-playlist', domains: ['smarthome'], client: 'SpeakerController', aggregate: 'Playlist', item: 'Song', iterator: 'SongIterator',
    collections: [{ name: 'LocalPlaylist', storage: '-songs: Song[]', iterator: 'LocalPlaylistIterator' },
      { name: 'StreamingPlaylist', storage: '-songs: LinkedList<Song>', iterator: 'StreamingPlaylistIterator' }] }),
  T({ id: 'it-fleet', domains: ['vehicles'], client: 'FleetReport', aggregate: 'Fleet', item: 'Vehicle', iterator: 'FleetIterator',
    collections: [{ name: 'CityFleet', storage: '-vehicles: Set<Vehicle>', iterator: 'CityFleetIterator' },
      { name: 'RentalFleet', storage: '-vehicles: Vehicle[]', iterator: 'RentalFleetIterator' }] }),
  T({ id: 'it-maze', domains: ['maze'], client: 'MapRenderer', aggregate: 'RoomCollection', item: 'Room', iterator: 'RoomIterator',
    collections: [{ name: 'GridMaze', storage: '-cells: Room[][]', iterator: 'GridMazeIterator' },
      { name: 'GraphMaze', storage: '-rooms: Map<Integer, Room>', iterator: 'GraphMazeIterator' }] }),
  T({ id: 'it-survey', domains: ['survey'], client: 'SurveyPrinter', aggregate: 'QuestionBank', item: 'Question', iterator: 'QuestionIterator',
    collections: [{ name: 'PaperSurvey', storage: '-questions: Question[]', iterator: 'PaperSurveyIterator' },
      { name: 'OnlineSurvey', storage: '-questions: ArrayList<Question>', iterator: 'OnlineSurveyIterator' }] }),
  T({ id: 'it-catalog', domains: ['shopping'], client: 'SearchPage', aggregate: 'Catalog', item: 'Product', iterator: 'CatalogIterator',
    collections: [{ name: 'WarehouseCatalog', storage: '-skus: HashMap<String, Product>', iterator: 'WarehouseCatalogIterator' },
      { name: 'ClearanceCatalog', storage: '-items: Product[]', iterator: 'ClearanceCatalogIterator' }] }),
  T({ id: 'it-shelf', domains: ['publishing', 'documents'], client: 'Librarian', aggregate: 'Bookshelf', item: 'Book', iterator: 'BookIterator',
    collections: [{ name: 'ArchiveShelf', storage: '-books: Book[]', iterator: 'ArchiveShelfIterator' },
      { name: 'DigitalShelf', storage: '-books: List<Book>', iterator: 'DigitalShelfIterator' }] }),
  T({ id: 'it-log', domains: ['weather'], client: 'TrendAnalyzer', aggregate: 'ReadingLog', item: 'Reading', iterator: 'ReadingIterator',
    collections: [{ name: 'RingBufferLog', storage: '-buffer: Reading[]', iterator: 'RingBufferIterator' },
      { name: 'DatabaseLog', storage: '-rows: List<Reading>', iterator: 'DatabaseLogIterator' }] }),
];

function build(b: DiagramBuilder, theme: IteratorTheme, rng: Rng, variant: string): BuildResult {
  const inst = newInstance(b, 'Iterator', variant, theme.id);
  const ipk = parentKind(rng, 0.5);
  const iterOps = [`+hasNext(): boolean`, `+next(): ${theme.item}`];
  const iter = b.addClass(theme.iterator, ipk.kind, [], iterOps.map((o) => (ipk.kind === 'interface' ? o : `abstract ${o}`)));
  inst.roles[iter] = 'Iterator';
  const apk = parentKind(rng, 0.5);
  const createSig = `+createIterator(): ${theme.iterator}`;
  const agg = b.addClass(theme.aggregate, apk.kind, [], [apk.kind === 'interface' ? createSig : `abstract ${createSig}`]);
  inst.roles[agg] = 'Aggregate';
  const cols = variant === 'twoCollections' ? pickN(rng, theme.collections, 2, 2) : [rng.pick(theme.collections)];
  for (const [i, col] of cols.entries()) {
    const ca = b.addClass(col.name, 'class', [col.storage], [createSig, `+add(item: ${theme.item}): void`]);
    b.relate(apk.rel, ca, agg);
    inst.roles[ca] = 'Concrete Aggregate';
    const ci = b.addClass(col.iterator, 'class', [`-${lowerFirst(col.name)}: ${col.name}`, '-position: int'], iterOps);
    b.relate(ipk.rel, ci, iter);
    b.relate('dependency', ca, ci);
    inst.roles[ci] = 'Concrete Iterator';
    if (i === 0) b.note(`return new ${col.iterator}(this)`, ca);
  }
  const cl = b.addClass(theme.client, 'class', [`-${lowerFirst(theme.aggregate)}: ${theme.aggregate}`], ['+printAll(): void']);
  b.relate('dependency', cl, agg);
  b.relate('dependency', cl, iter);
  inst.roles[cl] = 'Client';
  return { instance: inst, ports: { Client: cl } };
}

function validate(d: Diagram, inst: PatternInstance): string[] {
  const r = new Reasons();
  const iters = withRole(inst, 'Iterator');
  const aggs = withRole(inst, 'Aggregate');
  const cis = withRole(inst, 'Concrete Iterator');
  const cas = withRole(inst, 'Concrete Aggregate');
  r.check(iters.length === 1, 'Iterator needs exactly one abstract Iterator');
  r.check(aggs.length === 1, 'Iterator needs exactly one Aggregate (IterableCollection)');
  const [iter, agg] = [iters[0], aggs[0]];
  if (!iter || !agg) return r.list;
  const iterName = classById(d, iter)?.name;
  const im = methodsOf(d, iter).map((m) => m.name);
  r.check(isAbstractType(d, iter), 'the Iterator must be abstract or an interface');
  r.check(im.includes('hasNext') && (im.includes('next') || im.includes('getNext')), 'the Iterator needs hasNext() and next()/getNext()');
  r.check(isAbstractType(d, agg), 'the Aggregate must be abstract or an interface');
  r.check(methodsOf(d, agg).some((m) => m.type === iterName), 'the Aggregate needs createIterator() returning an Iterator');
  r.check(cas.length >= 1 && cis.length >= 1, 'Iterator needs concrete collections and concrete iterators');
  for (const ca of cas) {
    r.check(parentsOf(d, ca).includes(agg), `${classById(d, ca)?.name} must derive from the Aggregate`);
    r.check(cis.some((ci) => linked(d, ca, ci)), `${classById(d, ca)?.name} must create its own Concrete Iterator`);
  }
  for (const ci of cis) r.check(childrenOf(d, iter).includes(ci), `${classById(d, ci)?.name} must derive from the Iterator`);
  if (cas.length >= 2) {
    const storage = cas.map((ca) => attributesOf(d, ca).map((a) => a.type).sort().join('|'));
    r.check(new Set(storage).size === storage.length, 'each concrete collection should use a different internal storage (that is why the iterator hides it)');
  }
  for (const cl of withRole(inst, 'Client')) r.check(dependsOn(d, cl).includes(iter), 'the Client must traverse through the Iterator');
  return r.list;
}

export const iteratorPattern: PatternTemplate<IteratorTheme> = {
  name: 'Iterator',
  variants: ['oneCollection', 'twoCollections'],
  themes,
  variantsFor: (t) => (t.collections.length >= 2 ? ['oneCollection', 'twoCollections'] : ['oneCollection']),
  build,
  validate,
};
