import { findNamedQuery } from "./common_hooks/findNamedQuery.js";

import { KnexServiceExtended as KnexService } from "#backend/postgresql.js";


// `created` and `last_modified` count each item once. `edited` counts the distinct items with at least one edit
// saved in version_history that year, so an item can be counted in several years.
const itemsByYear = (type) => `
        SELECT
          year,
          SUM(created)::int AS created,
          SUM(last_modified)::int AS last_modified,
          SUM(edited)::int AS edited
        FROM (
          SELECT EXTRACT(YEAR FROM date_created)::int AS year, COUNT(*) AS created, 0 AS last_modified, 0 AS edited
          FROM ${type}s
          GROUP BY 1
          UNION ALL
          SELECT EXTRACT(YEAR FROM date_modified)::int, 0, COUNT(*), 0
          FROM ${type}s
          GROUP BY 1
          UNION ALL
          SELECT EXTRACT(YEAR FROM superseded_at)::int, 0, 0, COUNT(DISTINCT item_id)
          FROM version_history
          WHERE type = '${type}'
          GROUP BY 1
        ) counts
        GROUP BY year
        ORDER BY year DESC NULLS LAST
      `;

// To add a statistic, add its query here and a matching entry to STATISTICS in frontend/src/views/Statistics.jsx
const queries = {
  records_by_year: itemsByYear("record"),
  collections_by_year: itemsByYear("collection"),
  digitized_by_year: `
        SELECT
          EXTRACT(YEAR FROM date_digitized)::int AS year,
          COUNT(*)::int AS digitized
        FROM records r
        WHERE
          date_digitized IS NOT NULL
          OR EXISTS (SELECT 1 FROM media m WHERE m.record_id = r.record_id AND m.url <> '')
        GROUP BY 1
        ORDER BY 1 DESC NULLS LAST
      `,
};

class StatisticsService extends KnexService {
  constructor(options) {
    super({
      ...options,
      name: "statistics",
    });
  }
}

export default function (app) {
  app.use("/api/statistics", new StatisticsService({ Model: app.get("postgresqlClient") }), {
    methods: ["find"],
  });

  app.service("api/statistics").hooks({
    before: {
      find: [findNamedQuery(queries)],
    },
  });
}
