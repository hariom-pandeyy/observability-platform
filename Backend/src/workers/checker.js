"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const lastChecked = {};
const axios_1 = __importDefault(require("axios"));
const db_1 = require("../db/db");
const email_1 = require("../../utils/email");
const dotenv_1 = __importDefault(require("dotenv"));
//import { getIO } from "../socket";
dotenv_1.default.config();
async function checkWebsites() {
    try {
        // get all monitors
        const result = await db_1.pool.query(`
  SELECT
    monitors.*,
    users.email
  FROM monitors
  JOIN users
    ON monitors.user_id = users.id
`);
        const monitors = result.rows;
        console.log("MONITORS:", monitors);
        // loop through monitors
        for (const monitor of monitors) {
            const now = Date.now();
            const last = lastChecked[monitor.id] || 0;
            const intervalMs = monitor.interval_seconds * 1000;
            if (now - last < intervalMs) {
                continue;
            }
            lastChecked[monitor.id] = now;
            const start = Date.now();
            try {
                const axiosRes = await axios_1.default.get(monitor.url, {
                    timeout: 15000,
                    validateStatus: () => true,
                });
                const responseTime = Date.now() - start;
                // save UP log
                await db_1.pool.query(`INSERT INTO monitor_logs
           (monitor_id, status, response_time, status_code, error_message)
           VALUES ($1, $2, $3, $4, $5)`, [
                    monitor.id,
                    "UP",
                    responseTime,
                    axiosRes.status,
                    axiosRes.status >= 400 ? `HTTP ${axiosRes.status}` : null,
                ]);
                const openIncident = await db_1.pool.query(`SELECT * FROM incidents
   WHERE monitor_id = $1
   AND status = 'OPEN'`, [monitor.id]);
                if (openIncident.rows.length > 0) {
                    await db_1.pool.query(`UPDATE incidents
     SET status = 'RESOLVED',
         resolved_at = NOW()
     WHERE monitor_id = $1
     AND status = 'OPEN'`, [monitor.id]);
                    await (0, email_1.sendRecoveryEmail)(monitor.email, monitor.url);
                    console.log(`Incident resolved for ${monitor.url}`);
                    console.log(`Recovery email sent for ${monitor.url}`);
                }
                console.log(`${monitor.url} is UP | ${responseTime}ms`);
                //try {
                //getIO().emit("monitor:update", {
                //   monitorId: monitor.id,
                //url: monitor.url,
                //status: "UP",
                // responseTime,
                //});
                //} catch (err) {
                //console.log("Socket emit skipped:", (err as any).message);
                //}
            }
            catch (error) {
                const errObj = error;
                const errDetail = errObj?.code
                    ? `${errObj.code}: ${errObj.message || "Request failed"}`
                    : errObj?.message || "Unknown network error";
                console.log("AXIOS ERROR:", errDetail);
                // save DOWN log
                await db_1.pool.query(`INSERT INTO monitor_logs
     (monitor_id, status, response_time, status_code, error_message)
     VALUES ($1, $2, $3, $4, $5)`, [
                    monitor.id,
                    "DOWN",
                    null,
                    null,
                    errDetail,
                ]);
                //try {
                // getIO().emit("monitor:update", {
                // monitorId: monitor.id,
                //url: monitor.url,
                //status: "DOWN",
                //responseTime: null,
                //});
                //} catch (err) {
                //console.log("Socket emit skipped:", (err as any).message);
                //}
                const existingIncident = await db_1.pool.query(`SELECT * FROM incidents
     WHERE monitor_id = $1
     AND status = 'OPEN'`, [monitor.id]);
                console.log("Existing new incident.....", existingIncident.rows.length);
                if (existingIncident.rows.length === 0) {
                    console.log("creating new incident.....");
                    await db_1.pool.query(`INSERT INTO incidents
     (monitor_id, status)
     VALUES ($1, $2)`, [monitor.id, "OPEN"]);
                    await (0, email_1.sendDownAlertEmail)(monitor.email, monitor.url);
                    console.log(`Incident opened for ${monitor.url}`);
                    console.log(`Down alert email sent for ${monitor.url}`);
                }
                console.log(`${monitor.url} is DOWN`);
            }
        }
    }
    catch (error) {
        console.log(error);
    }
}
// run every 10 seconds
checkWebsites();
setInterval(checkWebsites, 10000);
console.log("Worker started...");
//# sourceMappingURL=checker.js.map