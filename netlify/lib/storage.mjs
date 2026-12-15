export function postgresSQL(sql){
  let index=0;
  if(sql.startsWith('INSERT INTO ai_usage'))sql=sql.replace('count=count+1 WHERE count<20','count=ai_usage.count+1 WHERE ai_usage.count<20');
  const ignore=/^INSERT OR IGNORE INTO /.test(sql);
  sql=sql.replace(/^INSERT OR IGNORE INTO /,'INSERT INTO ').replace(/length\(cast\(([^)]+) AS BLOB\)\)/gi,'octet_length($1)').replace(/\?/g,()=>'$'+(++index));
  if(ignore)sql+=' ON CONFLICT DO NOTHING';
  return sql;
}
export function databaseAdapter(client){
  function prepare(sql){return {sql,args:[],bind(...args){return {...this,args};},async first(){const rows=await client.sql.unsafe(postgresSQL(this.sql),this.args);return normalize(rows[0]||null);},async all(){return {results:(await client.sql.unsafe(postgresSQL(this.sql),this.args)).map(normalize)};},async run(){await client.sql.unsafe(postgresSQL(this.sql),this.args);return {success:true};}};}
  return {prepare,async batch(statements){const connection=await client.pool.connect();try{await connection.query('BEGIN');for(const s of statements)await connection.query(postgresSQL(s.sql),s.args);await connection.query('COMMIT');return statements.map(()=>({success:true}));}catch(e){await connection.query('ROLLBACK');throw e;}finally{connection.release();}}};
}
function normalize(row){if(row&&'n' in row)row.n=Number(row.n);return row;}
export function bucketAdapter(store){return {put:(key,bytes)=>store.set(key,bytes),delete:key=>store.delete(key),async get(key){const bytes=await store.get(key,{type:'arrayBuffer'});return bytes===null?null:{arrayBuffer:async()=>bytes};}};}
