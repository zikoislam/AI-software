/**
 * migrate.ts — MSSQL migration runner
 *
 * Runs SQL migration files in lexical order from apps/api/src/database/migrations.
 * Usage: npm run migrate (from apps/api) or workspace script
 */

import fs from "fs";
import path from "path";
import sql from "mssql";
import dotenv from "dotenv";
import { logger } from "../core/utils/logger";

type EnvConfig = {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
};

function loadEnv(): void {
  const candidates = [
    path.resolve(__dirname, "../../../../.env"),
    path.resolve(__dirname, "../../../.env"),
    path.resolve(process.cwd(), ".env"),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      dotenv.config({ path: p });
      return;
    }
  }
  dotenv.config();
}

function getEnvConfig(): EnvConfig {
  const host = process.env.DATABASE_HOST || "localhost";
  const port = Number(process.env.DATABASE_PORT || 1433);
  const user = process.env.DATABASE_USER || "sa";
  const password = process.env.DATABASE_SA_PASSWORD || "";
  const database = process.env.DATABASE_NAME || "FCommerceDB";

  if (!password) {
    throw new Error("DATABASE_SA_PASSWORD is required to run migrations");
  }

  return { host, port, user, password, database };
}

async function ensureDatabaseExists(cfg: EnvConfig): Promise<void> {
  const masterPool = await new sql.ConnectionPool({
    user: cfg.user,
    password: cfg.password,
    server: cfg.host,
    port: cfg.port,
    database: "master",
    options: { encrypt: false, trustServerCertificate: true, enableArithAbort: true },
  }).connect();

  try {
    const dbName = cfg.database.replace(/]/g, "]]");
    await masterPool.request().query(`
      IF DB_ID(N'${dbName}') IS NULL
      BEGIN
        EXEC(N'CREATE DATABASE [${dbName}]');
      END
    `);
    logger.info("Database ensured", { database: cfg.database });
  } finally {
    await masterPool.close();
  }
}

function splitBatches(sqlText: string): string[] {
  // Split on GO batch separators (line containing only GO, case-insensitive)
  return sqlText
    .split(/^\s*GO\s*$/gim)
    .map((s) => s.trim())
    .filter(Boolean);
}

async function ensureMigrationsTable(pool: sql.ConnectionPool): Promise<void> {
  await pool.request().batch(`
    IF OBJECT_ID(N'dbo.__Migrations', N'U') IS NULL
    BEGIN
      CREATE TABLE dbo.__Migrations (
        Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        FileName NVARCHAR(260) NOT NULL UNIQUE,
        AppliedAt DATETIMEOFFSET NOT NULL CONSTRAINT DF___Migrations_AppliedAt DEFAULT SYSUTCDATETIME()
      );
    END
  `);
}

async function getAppliedMigrations(pool: sql.ConnectionPool): Promise<Set<string>> {
  const res = await pool.request().query("SELECT FileName FROM dbo.__Migrations");
  return new Set((res.recordset || []).map((r: any) => String(r.FileName)));
}

async function run(): Promise<void> {
  loadEnv();
  const cfg = getEnvConfig();
  const migrationsDir = path.resolve(__dirname, "migrations");

  if (!fs.existsSync(migrationsDir)) {
    throw new Error(`Migrations directory not found: ${migrationsDir}`);
  }

  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort((a, b) => a.localeCompare(b));

  if (files.length === 0) {
    logger.warn("No .sql migration files found", { migrationsDir });
    return;
  }

  await ensureDatabaseExists(cfg);

  const pool = await new sql.ConnectionPool({
    user: cfg.user,
    password: cfg.password,
    server: cfg.host,
    port: cfg.port,
    database: cfg.database,
    options: { encrypt: false, trustServerCertificate: true, enableArithAbort: true },
    pool: { max: 5, min: 0, idleTimeoutMillis: 30000 },
  }).connect();

  logger.info("Connected to SQL Server for migrations", { database: cfg.database, files });

  try {
    await ensureMigrationsTable(pool);
    const applied = await getAppliedMigrations(pool);

    for (const file of files) {
      if (applied.has(file)) {
        logger.info(`Skipping already-applied migration: ${file}`);
        continue;
      }

      const fullPath = path.join(migrationsDir, file);
      const raw = fs.readFileSync(fullPath, "utf8");
      const batches = splitBatches(raw);

      logger.info(`Applying migration: ${file}`, { batches: batches.length });
      const tx = new sql.Transaction(pool);
      await tx.begin();
      try {
        for (let i = 0; i < batches.length; i++) {
          const batch = batches[i];
          await new sql.Request(tx).batch(batch);
        }
        await new sql.Request(tx)
          .input("FileName", sql.NVarChar(260), file)
          .query("INSERT INTO dbo.__Migrations (FileName) VALUES (@FileName)");
        await tx.commit();
        logger.info(`Applied migration: ${file}`);
      } catch (err: any) {
        try {
          await tx.rollback();
        } catch {
          // ignore rollback errors
        }
        logger.error(`Migration failed: ${file}`, {
          error: err?.message,
          number: err?.number,
        });
        throw err;
      }
    }

    logger.info("All pending migrations applied successfully");
  } finally {
    await pool.close();
  }
}

run().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});