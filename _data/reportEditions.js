// The quarterly editions, newest first (scripts/report-editions.js). Only a default
// export: Eleventy would read named exports as data keys.
import { loadEditions } from '../scripts/report-editions.js';

export default function () {
    return loadEditions();
}
