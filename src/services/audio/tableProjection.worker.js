import { libraryInventory } from '../../domain/audio/tableCompatibility.js';
import { readCatalog } from '../persistence/tableLibrary.js';

let loaded;
self.onmessage = async ({data}) => {
  try {
    if (!loaded || data.refresh) loaded = readCatalog();
    const catalog = await loaded;
    const inventory = libraryInventory(catalog, data.playlist);
    const linked = new Set(catalog.links.map(l=>l.id));
    const pending = catalog.recordings.filter(r=>!linked.has(r.id)).length;
    postMessage({ token:data.token, inventory, total:catalog.recordings.length, pending,
      linked:catalog.recordings.length-pending, waiting:catalog.links.length-catalog.recordings.length+pending });
  } catch (error) {
    loaded = null;
    postMessage({ token:data.token, error:error.message });
  }
};
