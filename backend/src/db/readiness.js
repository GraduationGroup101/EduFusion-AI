const { readQuery } = require('./index');
const { loadManifest, failure } = require('./migrationManifest');
const { assertProductionSchema } = require('./schemaContract');
const required = loadManifest().files;
const assertDatabaseReady = async () => {
  const applied = await readQuery("SELECT name, to_jsonb(m)->>'sha256' AS sha256,to_jsonb(m)->>'provenance' AS provenance,to_jsonb(m)->>'verified_at' AS verified_at FROM edufusion_schema_migrations m");
  const names = new Map(applied.rows.map((row) => [row.name, row.sha256]));
  const missing = required.filter((file) => !names.has(file.name));
  if (missing.length) throw Object.assign(failure('MIGRATIONS_PENDING'), { message:'Missing migrations: '+missing.map((file)=>file.name).join(', ') });
  if (applied.rows.some((row) => !required.some((file) => file.name === row.name))) throw failure('MIGRATION_UNKNOWN_APPLIED');
  if (applied.rows.some(row=>!['executed','legacy_attested','baseline_snapshot'].includes(row.provenance)||!row.verified_at)||required.some((file) => names.get(file.name) !== file.sha256)) throw failure('MIGRATION_DATABASE_CHECKSUM');
  await readQuery('SELECT id_student,student_name,pin_hash,pin_format,created_at FROM students LIMIT 0');
  await readQuery('SELECT 1 FROM edufusion_clock_commands LIMIT 0');
  await readQuery('SELECT lease_client_id,lease_client_attempt,core_evaluation,feedback_token FROM edufusion_oral_exam_sessions LIMIT 0');
  await readQuery('SELECT owner_key,job_id,job FROM edufusion_lecture_jobs LIMIT 0');
  await readQuery('SELECT content,format_version FROM edufusion_lecture_transcripts LIMIT 0');
  if ((process.env.DB_SCHEMA_PROFILE || (process.env.NODE_ENV === 'production' ? 'production' : 'compatible')) === 'production') await assertProductionSchema(readQuery,{integrity:true});
};
module.exports = { assertDatabaseReady };
