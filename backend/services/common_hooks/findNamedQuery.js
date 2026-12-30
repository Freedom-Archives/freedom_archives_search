/**
 * Creates a `find` before hook that runs one of a set of predefined SQL queries, selected by `query.type`.
 * Each entry in `queries` is either a SQL string or a function that takes the hook context and returns one.
 */
export const findNamedQuery = (queries) => async (context) => {
  const { query = {} } = context.params;
  const { type, $limit = 100, $skip = 0 } = query;

  if (!type) {
    throw new Error("Query type is required");
  }

  const typeQuery = queries[type];
  if (!typeQuery) {
    throw new Error(`Unknown query type: ${type}`);
  }
  const querySQL = typeof typeQuery === "function" ? await typeQuery(context) : typeQuery;

  const knex = context.service.options.Model;

  // Get total count
  const countQuery = `SELECT COUNT(*) as total FROM (${querySQL}) as subquery`;
  const [{ total }] = await knex.raw(countQuery).then((result) => result.rows);

  // Get paginated data
  const dataQuery = `${querySQL} LIMIT :limit OFFSET :skip`;
  const limit = parseInt($limit, 10);
  const skip = parseInt($skip, 10);
  const { rows: data } = await knex.raw(dataQuery, { limit, skip });
  context.result = {
    total: parseInt(total),
    limit,
    skip,
    data,
  };
  return context;
};
