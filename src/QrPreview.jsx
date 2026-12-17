import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { Printer, QrCode } from "lucide-react";
import { buildTableUrls } from "./qrUtils.js";

function getBaseUrl() {
  return new URLSearchParams(window.location.search).get("base") ?? "";
}

function QrPreview() {
  const [baseUrl] = useState(getBaseUrl);
  const [codes, setCodes] = useState([]);
  const [error, setError] = useState("");

  const parsedUrls = useMemo(() => {
    try {
      return { tableUrls: buildTableUrls(baseUrl, 12), error: "" };
    } catch (urlError) {
      return {
        tableUrls: [],
        error: urlError.message || "Enter a valid base URL.",
      };
    }
  }, [baseUrl]);

  useEffect(() => {
    let active = true;
    setError(parsedUrls.error);

    if (!parsedUrls.tableUrls.length) return undefined;

    Promise.all(
      parsedUrls.tableUrls.map(async ({ table, url }) => ({
        table,
        url,
        image: await QRCode.toDataURL(url, {
          errorCorrectionLevel: "H",
          margin: 4,
          width: 800,
          color: {
            dark: "#20251f",
            light: "#ffffff",
          },
        }),
      })),
    )
      .then((nextCodes) => {
        if (active) setCodes(nextCodes);
      })
      .catch((qrError) => {
        if (active) setError(qrError.message || "Could not generate QR codes.");
      });

    return () => {
      active = false;
    };
  }, [parsedUrls]);

  function printCodes() {
    window.print();
  }

  return (
    <main className="qr-preview">
      <section className="qr-preview__toolbar">
        <div>
          <span className="qr-preview__eyebrow"><QrCode size={14} /> DEVELOPMENT PREVIEW</span>
          <h1>Table QR preview</h1>
          <p>Public preview — remove or protect this route before go-live.</p>
        </div>
        <button
          className="qr-preview__print"
          onClick={printCodes}
          disabled={!codes.length}
        >
          <Printer size={16} /> Print
        </button>
      </section>

      {error && (
        <div className="qr-preview__error" role="alert">
          {error}
          <span>Example: /qr-preview?base=https://mycafe.vercel.app</span>
        </div>
      )}

      {!error && !codes.length && (
        <div className="qr-preview__loading">Generating table codes...</div>
      )}

      {codes.length > 0 && (
        <section className="qr-preview__grid" aria-label="Table QR codes">
          {codes.map(({ table, url, image }) => (
            <article className="qr-preview__card" key={table}>
              <img src={image} alt={`QR code for table ${table}`} />
              <h2>Table {table}</h2>
              <code>{url}</code>
            </article>
          ))}
        </section>
      )}
    </main>
  );
}

export default QrPreview;
