import { useState } from "react";
import JSZip from "jszip";
import QRCode from "qrcode";
import {
  Download,
  Printer,
  QrCode,
  RefreshCw,
} from "lucide-react";
import { buildTableUrls } from "./qrUtils.js";

const qrOptions = {
  errorCorrectionLevel: "H",
  margin: 4,
  width: 1200,
  color: {
    dark: "#20251f",
    light: "#ffffff",
  },
};

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function downloadBlob(blob, filename) {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

function AdminQr({ restaurantName }) {
  const [tableCount, setTableCount] = useState("12");
  const [siteUrl, setSiteUrl] = useState(window.location.origin);
  const [codes, setCodes] = useState([]);
  const [generating, setGenerating] = useState(false);
  const [downloadingAll, setDownloadingAll] = useState(false);
  const [error, setError] = useState("");

  async function generateCodes(event) {
    event.preventDefault();
    setGenerating(true);
    setError("");

    try {
      const tableUrls = buildTableUrls(siteUrl, tableCount);
      const nextCodes = await Promise.all(
        tableUrls.map(async ({ table, url }) => ({
          table,
          url,
          image: await QRCode.toDataURL(url, qrOptions),
        })),
      );
      setCodes(nextCodes);
    } catch (generationError) {
      setError(generationError.message || "Could not generate these QR codes.");
    } finally {
      setGenerating(false);
    }
  }

  async function downloadAll() {
    if (!codes.length) return;
    setDownloadingAll(true);
    setError("");
    try {
      const zip = new JSZip();
      codes.forEach(({ table, image }) => {
        zip.file(`table-${table}.png`, image.split(",")[1], { base64: true });
      });
      const archive = await zip.generateAsync({ type: "blob" });
      downloadBlob(archive, "table-qr-codes.zip");
    } catch (downloadError) {
      setError(downloadError.message || "Could not create the QR code ZIP.");
    } finally {
      setDownloadingAll(false);
    }
  }

  function printAll() {
    if (!codes.length) return;
    const safeRestaurantName = escapeHtml(restaurantName);
    const pages = [];
    for (let index = 0; index < codes.length; index += 6) {
      const pageCodes = codes.slice(index, index + 6);
      const cards = pageCodes.map(({ table, image }) => `
        <article class="print-card">
          <h2>Table ${table}</h2>
          <img src="${image}" alt="QR code for table ${table}">
          <strong>${safeRestaurantName}</strong>
          <p>Scan to view menu and order</p>
        </article>
      `).join("");
      pages.push(`<section class="print-page">${cards}</section>`);
    }

    const printDocument = `<!doctype html>
      <html lang="en">
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <title>${safeRestaurantName} table QR codes</title>
          <style>
            @page { size: A4 portrait; margin: 8mm; }
            * { box-sizing: border-box; }
            body { margin: 0; color: #20251f; font-family: Arial, sans-serif; }
            .print-page {
              width: 194mm; height: 281mm; display: grid;
              grid-template-columns: repeat(2, 1fr);
              grid-template-rows: repeat(3, 1fr);
              page-break-after: always; break-after: page;
            }
            .print-page:last-child { page-break-after: auto; break-after: auto; }
            .print-card {
              display: flex; flex-direction: column; align-items: center;
              justify-content: center; border: 1px dashed #92968c;
              text-align: center; padding: 5mm;
            }
            .print-card h2 { margin: 0 0 3mm; font-size: 22pt; }
            .print-card img { width: 46mm; height: 46mm; image-rendering: pixelated; }
            .print-card strong { margin-top: 3mm; font-size: 13pt; }
            .print-card p { margin: 2mm 0 0; font-size: 9pt; }
          </style>
        </head>
        <body>${pages.join("")}</body>
      </html>`;

    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      setError("Your browser blocked the print window. Allow pop-ups and try again.");
      return;
    }

    printWindow.opener = null;
    printWindow.document.open();
    printWindow.document.write(printDocument);
    printWindow.document.close();
    printWindow.focus();
    window.setTimeout(() => printWindow.print(), 400);
  }

  return (
    <main className="admin-content admin-qr-content">
      <div className="admin-heading">
        <div>
          <span className="admin-eyebrow">READY FOR THE TABLE</span>
          <h1>Table QR codes</h1>
          <p>Make a unique menu link for every table in your restaurant.</p>
        </div>
        <span className="admin-qr-heading-icon"><QrCode size={25} /></span>
      </div>

      <form className="admin-qr-form" onSubmit={generateCodes}>
        <label className="admin-field">
          Number of tables
          <input
            type="number"
            min="1"
            max="500"
            step="1"
            required
            value={tableCount}
            onChange={(event) => setTableCount(event.target.value)}
          />
          <small>Generate between 1 and 500 table codes.</small>
        </label>
        <label className="admin-field admin-qr-url-field">
          Live site URL
          <input
            type="url"
            required
            placeholder="https://mycafe.vercel.app"
            value={siteUrl}
            onChange={(event) => setSiteUrl(event.target.value)}
          />
          <small>Use your deployed website address, without a page path.</small>
        </label>
        <button className="admin-primary-button" type="submit" disabled={generating}>
          <RefreshCw size={15} className={generating ? "admin-spin-icon" : ""} />
          {generating ? "Generating..." : "Generate QR codes"}
        </button>
      </form>

      {error && <div className="admin-error-banner" role="alert">{error}</div>}

      {codes.length > 0 && (
        <>
          <div className="admin-qr-actions">
            <span>{codes.length} codes · {codes[0].url.replace(/\/menu\?table=\d+$/, "")}</span>
            <div>
              <button
                className="admin-secondary-button"
                onClick={downloadAll}
                disabled={downloadingAll}
              >
                <Download size={15} />
                {downloadingAll ? "Preparing ZIP..." : "Download all"}
              </button>
              <button className="admin-primary-button" onClick={printAll}>
                <Printer size={15} /> Print all
              </button>
            </div>
          </div>
          <div className="admin-qr-grid">
            {codes.map(({ table, url, image }) => (
              <article className="admin-qr-card" key={table}>
                <h2>Table {table}</h2>
                <img src={image} alt={`QR code for table ${table}`} />
                <strong>{restaurantName}</strong>
                <p>Scan to view menu and order</p>
                <code>{url}</code>
                <a
                  className="admin-secondary-button"
                  href={image}
                  download={`table-${table}.png`}
                >
                  <Download size={14} /> Download
                </a>
              </article>
            ))}
          </div>
        </>
      )}
    </main>
  );
}

export default AdminQr;
