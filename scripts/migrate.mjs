// Use the direct Neon connection only for schema changes, never expose it to Vite.
const direct=process.env.DATABASE_URL_UNPOOLED||process.env.DATABASE_DIRECT_URL;
if(!direct)throw new Error('Defina DATABASE_URL_UNPOOLED para migrar.');
process.env.DATABASE_URL=direct;
const {migrate,pool}=await import('../server/db.js');
try{await migrate();console.log('Migrações concluídas.');}
catch(error){console.error('Migração falhou:',error.code||error.name);process.exitCode=1;}
finally{await pool.end();}
