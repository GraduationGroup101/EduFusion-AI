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
  const sequences = (await query(`SELECT s.sequencename AS name, s.data_type AS type, s.increment_by::text AS increment, s.cache_size::text AS cache, s.cycle,
    s.start_value::text AS start,s.min_value::text AS min,s.max_value::text AS max,
    (SELECT n.nspname||'.'||t.relname||'.'||a.attname FROM pg_depend d
      JOIN pg_class t ON t.oid=d.refobjid JOIN pg_namespace n ON n.oid=t.relnamespace
      JOIN pg_attribute a ON a.attrelid=t.oid AND a.attnum=d.refobjsubid
      WHERE d.classid='pg_class'::regclass AND d.refclassid='pg_class'::regclass
        AND d.objid=seq.oid AND d.deptype IN ('a','i')) AS owned_by
    FROM pg_sequences s JOIN pg_namespace sn ON sn.nspname=s.schemaname
      JOIN pg_class seq ON seq.relnamespace=sn.oid AND seq.relname=s.sequencename
    WHERE s.schemaname='public'`)).rows;
  for (const expected of contract.sequences) {
    const actual = sequences.find((row) => row.name === expected.name);
    if (!actual || Object.keys(expected).some((key) => actual[key] !== expected[key])) throw failure('SCHEMA_SEQUENCE_DRIFT');
  }
};
module.exports = { assertProductionSchema };
