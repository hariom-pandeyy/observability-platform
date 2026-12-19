const lastChecked: Record<number, number> = {};
import axios from "axios";
import { pool } from "../db/db";
import { sendDownAlertEmail, sendRecoveryEmail } from "../../utils/email";
import dotenv from "dotenv";
//import { getIO } from "../socket";
dotenv.config();

async function checkWebsites() {
  try {

    // get all monitors
    const result = await pool.query(`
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

        const axiosRes = await axios.get(monitor.url, {
  timeout: 15000,
  validateStatus: () => true,
});

        const responseTime =
          Date.now() - start;

        // save UP log
        await pool.query(
          `INSERT INTO monitor_logs
           (monitor_id, status, response_time, status_code, error_message)
           VALUES ($1, $2, $3, $4, $5)`,
          [
            monitor.id,
            "UP",
            responseTime,
            axiosRes.status,
            axiosRes.status >= 400 ? `HTTP ${axiosRes.status}` : null,
          ]
        );
        const openIncident = await pool.query(
  `SELECT * FROM incidents
   WHERE monitor_id = $1
   AND status = 'OPEN'`,
  [monitor.id]
);

if (openIncident.rows.length > 0) {
  await pool.query(
    `UPDATE incidents
     SET status = 'RESOLVED',
         resolved_at = NOW()
     WHERE monitor_id = $1
     AND status = 'OPEN'`,
    [monitor.id]
  );
  await sendRecoveryEmail(
    monitor.email,
    monitor.url
  );


  console.log(
    `Incident resolved for ${monitor.url}`
  );
  console.log(`Recovery email sent for ${monitor.url}`
    
  );
}
        

        console.log(
          `${monitor.url} is UP | ${responseTime}ms`
        );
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

      } catch (error) {
  const errObj = error as { code?: string; message?: string };
  const errDetail = errObj?.code
    ? `${errObj.code}: ${errObj.message || "Request failed"}`
    : errObj?.message || "Unknown network error";
  console.log("AXIOS ERROR:", errDetail);

  // save DOWN log
  await pool.query(
    `INSERT INTO monitor_logs
     (monitor_id, status, response_time, status_code, error_message)
     VALUES ($1, $2, $3, $4, $5)`,
    [
      monitor.id,
      "DOWN",
      null,
      null,
      errDetail,
    ]
  );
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

  const existingIncident = await pool.query(
    `SELECT * FROM incidents
     WHERE monitor_id = $1
     AND status = 'OPEN'`,
    [monitor.id]
  );
  console.log("Existing new incident.....",
    existingIncident.rows.length);

 if (existingIncident.rows.length === 0) {

  console.log("creating new incident.....");
  await pool.query(
    `INSERT INTO incidents
     (monitor_id, status)
     VALUES ($1, $2)`,
    [monitor.id, "OPEN"]
  );

  await sendDownAlertEmail(
    monitor.email,
    monitor.url
  );

  console.log(
    `Incident opened for ${monitor.url}`
  );

  console.log(
    `Down alert email sent for ${monitor.url}`
  );
}
  console.log(
    `${monitor.url} is DOWN`
  );
}
    }

  } catch (error) {
    console.log(error);
  }
}

// run every 10 seconds
checkWebsites();

setInterval(checkWebsites, 10000);

console.log("Worker started...");