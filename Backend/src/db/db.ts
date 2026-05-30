import { Pool } from "pg";

export const pool = new Pool({
  user: "postgres",
  host: "localhost",
  database: "observability",
 password: "hari@123",
  port: 5432,
});