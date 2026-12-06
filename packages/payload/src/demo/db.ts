import pg from 'pg';
import { readDatabaseUrl } from '../env.ts';

let pool: pg.Pool | undefined;
export const demoDb = () => (pool ??= new pg.Pool({ connectionString: readDatabaseUrl(process.env), max: 3 }));
