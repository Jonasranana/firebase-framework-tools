import { google } from "googleapis";
import fs from "node:fs";
const sa = JSON.parse(fs.readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS, "utf8"));
console.log("COMPTE_WORKFLOW", sa.client_email);
const auth = new google.auth.GoogleAuth({ scopes: ["https://www.googleapis.com/auth/spreadsheets.readonly"] });
try {
  const r = await google.sheets({ version: "v4", auth }).spreadsheets.values.get({ spreadsheetId: "14YxdZjK4mJ9FW9YBWFul87PxPY1YTVCmMd7XxuyMwR0", range: "alexipacia!A1:A3" });
  console.log("LECTURE OK", (r.data.values ?? []).length, "lignes");
} catch (e) {
  console.log("ERREUR", e.code, String(e.message).slice(0, 200));
}
