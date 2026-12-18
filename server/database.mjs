import pg from 'pg';import {databaseAdapter} from '../netlify/lib/storage.mjs';
export function postgresPool(connectionString,{schema='edu',ca}={}){
 if(!connectionString)throw Error('Configure DATABASE_URL no servidor.');
 if(!/^[a-z_][a-z0-9_]*$/.test(schema))throw Error('Esquema inválido.');
 let url;try{url=new URL(connectionString);if(!['postgres:','postgresql:'].includes(url.protocol))throw Error();}catch{throw Error('DATABASE_URL inválida.');}
 for(const key of ['sslmode','sslcert','sslkey','sslrootcert'])url.searchParams.delete(key);
 return new pg.Pool({connectionString:url.toString(),max:5,idleTimeoutMillis:30000,connectionTimeoutMillis:15000,options:'-c search_path='+schema+',pg_catalog',ssl:{rejectUnauthorized:true,...(ca?{ca}: {})}});
}
export function postgresAdapter(pool){return databaseAdapter({sql:{unsafe:async(sql,args)=>(await pool.query(sql,args)).rows},pool});}
