/**
 * Schema barrel — Node module resolution finds this file first when
 * code does `import * as schema from "./schema"`. We forward to the
 * split definitions in `./schema/`.
 *
 * Each table lives in its own file under `./schema/<table-name>.ts`.
 * See `./schema/index.ts` for the workflow when Laravel migrates.
 */

export * from "./schema/index";
