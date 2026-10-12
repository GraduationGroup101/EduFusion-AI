const contract = require('../../schema/production-contract.json');
const { failure } = require('./migrationManifest');
const normalize = (value) => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : value;
const assertProductionSchema = async (query, { integrity=false }={}) => {
  const extra=integrity?require('../../schema/integrity-contract.json'):{columns:[],constraints:[]};
  const columns = (await query("SELECT table_name,column_name,data_type,udt_name,is_nullable,column_default,character_maximum_length,numeric_precision,numeric_scale FROM information_schema.columns WHERE table_schema='public'")).rows;
  const fields = ['data_type','udt_name','is_nullable','column_default','character_maximum_length','numeric_precision','numeric_scale'];
  for (const expected of [...contract.columns,...extra.columns]) {
    const actual = columns.find((row) => row.table_name === expected.table_name && row.column_name === expected.column_name);
    if (!actual || fields.some((key) => normalize(actual[key]) !== normalize(expected[key]))) throw failure('SCHEMA_COLUMN_DRIFT');
  }
  const constraints = (await query("SELECT c.conrelid::regclass::text AS table, c.conname AS name, pg_get_constraintdef(c.oid) AS definition, c.convalidated AS validated FROM pg_constraint c JOIN pg_namespace n ON n.oid=c.connamespace WHERE n.nspname='public'")).rows;
  for (const expected of [...contract.constraints,...extra.constraints]) {
    const actual = constraints.find((row) => row.table === expected.table && row.name === expected.name);
    if (!actual || !actual.validated || normalize(actual.definition) !== normalize(expected.definition)) throw failure('SCHEMA_CONSTRAINT_DRIFT');
  }
  const indexes = (await query("SELECT tablename,indexname,indexdef FROM pg_indexes WHERE schemaname='public'")).rows;
  for (const expected of contract.indexes) {
    const actual = indexes.find((row) => row.tablename === expected.tablename && row.indexname === expected.indexname);
    if (!actual || normalize(actual.indexdef) !== normalize(expected.indexdef)) throw failure('SCHEMA_INDEX_DRIFT');
  }
  const invalid = (await query("SELECT count(*)::int AS n FROM pg_index i JOIN pg_class c ON c.oid=i.indrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND (NOT i.indisvalid OR NOT i.indisready)")).rows[0].n;
  if (invalid) throw failure('SCHEMA_INVALID_INDEX');
  const views = (await query("SELECT viewname AS name, definition FROM pg_views WHERE schemaname='public'")).rows;
  for (const expected of contract.views) {
    if (normalize(views.find((row) => row.name === expected.name)?.definition) !== normalize(expected.definition)) throw failure('SCHEMA_VIEW_DRIFT');
  }
  const sequences = (await query("SELECT sequencename AS name, data_type AS type, increment_by::text AS increment, cache_size::text AS cache, cycle FROM pg_sequences WHERE schemaname='public'")).rows;
  for (const expected of contract.sequences) {
    const actual = sequences.find((row) => row.name === expected.name);
    if (!actual || Object.keys(expected).some((key) => actual[key] !== expected[key])) throw failure('SCHEMA_SEQUENCE_DRIFT');
  }
};
module.exports = { assertProductionSchema };
