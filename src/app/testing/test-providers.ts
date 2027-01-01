import { BUNDLED_DATA } from '../core/data/bundled-data';
import { DATA_SOURCE, DataSource } from '../core/data/data-source';
import rates from './pinned-rates.json';

/**
 * Default providers for every spec (see angular.json). The app's rates.json is rewritten by
 * `npm start` when the SARB figures move, so specs read this fixed copy instead.
 */
const source: DataSource = { ...BUNDLED_DATA, rates: { fileName: 'rates.json', data: rates } };

export default [{ provide: DATA_SOURCE, useValue: source }];
