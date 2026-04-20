(function () {
  "use strict";

  const FIELD_KEYS = [
    "vendorName",
    "invoiceNumber",
    "date",
    "poReference",
    "description",
    "subtotal",
    "tax",
    "total",
  ];

  const FIELD_ALIASES = {
    vendorName: ["vendorName", "vendor_name", "vendor", "supplier", "supplierName"],
    invoiceNumber: ["invoiceNumber", "invoice_number", "invoiceNo", "invoice_no", "number"],
    date: ["date", "invoiceDate", "invoice_date"],
    poReference: ["poReference", "po_reference", "po", "poNumber", "purchaseOrder"],
    description: ["description", "descriptionOfGoods", "goodsDescription", "lineDescription"],
    subtotal: ["subtotal", "subTotal", "sub_total", "netAmount", "net_amount"],
    tax: ["tax", "taxAmount", "vat", "vatAmount"],
    total: ["total", "totalAmount", "grossAmount", "amountDue"],
  };

  const PROVIDER_LABELS = {
    demo: "Demo AI",
    gemini: "Gemini",
    chatgpt: "ChatGPT",
    copilot: "Copilot Air",
  };

  const $ = (selector) => document.querySelector(selector);
  const state = {
    invoices: [],
    filter: "all",
    provider: "demo",
    endpoint: "",
    token: "",
    isBusy: false,
  };

  const els = {
    runStatus: $("#runStatus"),
    providerSelect: $("#providerSelect"),
    endpointInput: $("#endpointInput"),
    tokenInput: $("#tokenInput"),
    uploadButton: $("#uploadButton"),
    cameraButton: $("#cameraButton"),
    sampleButton: $("#sampleButton"),
    fileInput: $("#fileInput"),
    cameraInput: $("#cameraInput"),
    dropZone: $("#dropZone"),
    documentCount: $("#documentCount"),
    documentList: $("#documentList"),
    invoiceTableBody: $("#invoiceTableBody"),
    extractAllButton: $("#extractAllButton"),
    markAllButton: $("#markAllButton"),
    exportButton: $("#exportButton"),
    filterAll: $("#filterAll"),
    filterOpen: $("#filterOpen"),
    filterVouched: $("#filterVouched"),
    statInvoices: $("#statInvoices"),
    statVouched: $("#statVouched"),
    statOpen: $("#statOpen"),
    statTotal: $("#statTotal"),
    toastRegion: $("#toastRegion"),
  };

  function init() {
    bindEvents();
    render();
  }

  function bindEvents() {
    els.uploadButton.addEventListener("click", () => els.fileInput.click());
    els.cameraButton.addEventListener("click", () => els.cameraInput.click());
    els.sampleButton.addEventListener("click", addSampleInvoices);

    els.fileInput.addEventListener("change", (event) => {
      addFiles(event.target.files);
      event.target.value = "";
    });

    els.cameraInput.addEventListener("change", (event) => {
      addFiles(event.target.files, "camera");
      event.target.value = "";
    });

    els.dropZone.addEventListener("dragover", (event) => {
      event.preventDefault();
      els.dropZone.classList.add("dragging");
    });

    els.dropZone.addEventListener("dragleave", () => {
      els.dropZone.classList.remove("dragging");
    });

    els.dropZone.addEventListener("drop", (event) => {
      event.preventDefault();
      els.dropZone.classList.remove("dragging");
      addFiles(event.dataTransfer.files);
    });

    els.dropZone.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        els.fileInput.click();
      }
    });

    els.providerSelect.addEventListener("change", (event) => {
      state.provider = event.target.value;
      setRunStatus(`${PROVIDER_LABELS[state.provider]} selected`);
    });

    els.endpointInput.addEventListener("input", (event) => {
      state.endpoint = event.target.value.trim();
    });

    els.tokenInput.addEventListener("input", (event) => {
      state.token = event.target.value.trim();
    });

    els.documentList.addEventListener("click", (event) => {
      const button = event.target.closest("[data-delete-id]");
      if (!button) return;
      removeInvoice(button.dataset.deleteId);
    });

    els.invoiceTableBody.addEventListener("input", (event) => {
      const input = event.target.closest("[data-field]");
      if (!input) return;
      const invoice = findInvoice(input.closest("tr").dataset.id);
      if (!invoice) return;
      invoice.fields[input.dataset.field] = input.value;
      invoice.statusMessage = invoice.status === "error" ? invoice.statusMessage : "Edited";
      renderStats();
    });

    els.invoiceTableBody.addEventListener("change", (event) => {
      const checkbox = event.target.closest("[data-vouched]");
      if (!checkbox) return;
      const invoice = findInvoice(checkbox.closest("tr").dataset.id);
      if (!invoice) return;
      invoice.vouched = checkbox.checked;
      invoice.statusMessage = checkbox.checked ? "Vouched" : "Open";
      render();
    });

    els.extractAllButton.addEventListener("click", extractAllInvoices);
    els.markAllButton.addEventListener("click", markAllVouched);
    els.exportButton.addEventListener("click", exportWorkbook);

    els.filterAll.addEventListener("click", () => setFilter("all"));
    els.filterOpen.addEventListener("click", () => setFilter("open"));
    els.filterVouched.addEventListener("click", () => setFilter("vouched"));
  }

  function blankFields() {
    return FIELD_KEYS.reduce((fields, key) => {
      fields[key] = "";
      return fields;
    }, {});
  }

  function createInvoice(file, source) {
    const mimeType = file.type || inferMimeType(file.name);
    return {
      id: createId(),
      file,
      fileName: file.name || "Captured invoice",
      mimeType,
      size: file.size || 0,
      previewUrl: mimeType.startsWith("image/") ? URL.createObjectURL(file) : "",
      source,
      importedAt: new Date().toISOString(),
      fields: blankFields(),
      vouched: false,
      status: "ready",
      statusMessage: "Ready",
    };
  }

  function addFiles(fileList, source = "upload") {
    const files = Array.from(fileList || []);
    const accepted = files.filter(isAcceptedEvidence);

    if (!accepted.length) {
      toast("No supported invoice files found.");
      return;
    }

    accepted.forEach((file) => state.invoices.push(createInvoice(file, source)));
    toast(`${accepted.length} invoice file${accepted.length === 1 ? "" : "s"} imported.`);
    render();
  }

  function addSampleInvoices() {
    const samples = [
      {
        fileName: "Beacon-Metals_INV-1048.pdf",
        fields: {
          vendorName: "Beacon Metals",
          invoiceNumber: "INV-1048",
          date: "2026-04-07",
          poReference: "PO-31084",
          description: "Galvanized brackets and fasteners",
          subtotal: "3820.00",
          tax: "534.80",
          total: "4354.80",
        },
        size: 482173,
      },
      {
        fileName: "Northstar_Office_7712.jpg",
        fields: {
          vendorName: "Northstar Office Supply",
          invoiceNumber: "7712",
          date: "2026-03-28",
          poReference: "PO-30941",
          description: "Printer toner and stationery",
          subtotal: "1186.40",
          tax: "166.10",
          total: "1352.50",
        },
        size: 197306,
      },
      {
        fileName: "Harbor-Logistics-April.png",
        fields: {
          vendorName: "Harbor Logistics",
          invoiceNumber: "HL-62590",
          date: "2026-04-12",
          poReference: "PO-31120",
          description: "Inbound freight service",
          subtotal: "2490.00",
          tax: "348.60",
          total: "2838.60",
        },
        size: 236804,
      },
    ];

    samples.forEach((sample) => {
      state.invoices.push({
        id: createId(),
        file: null,
        fileName: sample.fileName,
        mimeType: inferMimeType(sample.fileName),
        size: sample.size,
        previewUrl: "",
        source: "sample",
        importedAt: new Date().toISOString(),
        fields: { ...blankFields(), ...sample.fields },
        vouched: false,
        status: "complete",
        statusMessage: "Sample",
      });
    });

    toast("Sample invoices added.");
    render();
  }

  function removeInvoice(id) {
    const index = state.invoices.findIndex((invoice) => invoice.id === id);
    if (index === -1) return;
    const [invoice] = state.invoices.splice(index, 1);
    if (invoice.previewUrl) URL.revokeObjectURL(invoice.previewUrl);
    render();
  }

  async function extractAllInvoices() {
    if (!state.invoices.length) {
      toast("Import invoice evidence first.");
      return;
    }

    setBusy(true);
    setRunStatus(`Extracting with ${PROVIDER_LABELS[state.provider]}`);

    let completed = 0;
    for (const invoice of state.invoices) {
      await extractInvoice(invoice);
      completed += invoice.status === "complete" ? 1 : 0;
      render();
    }

    setBusy(false);
    setRunStatus(`${completed} of ${state.invoices.length} invoices extracted`);
    toast(`Extraction finished: ${completed}/${state.invoices.length} complete.`);
  }

  async function extractInvoice(invoice) {
    invoice.status = "extracting";
    invoice.statusMessage = `Sending to ${PROVIDER_LABELS[state.provider]}`;
    render();

    try {
      const extraction =
        state.provider === "demo" ? await runDemoExtraction(invoice) : await callExtractionEndpoint(invoice);

      invoice.fields = {
        ...invoice.fields,
        ...normalizeExtraction(extraction),
      };
      invoice.status = "complete";
      invoice.statusMessage = `Extracted via ${PROVIDER_LABELS[state.provider]}`;
    } catch (error) {
      invoice.status = "error";
      invoice.statusMessage = error.message || "Extraction failed";
    }
  }

  async function callExtractionEndpoint(invoice) {
    if (!state.endpoint) {
      throw new Error("Endpoint required");
    }

    if (!invoice.file) {
      throw new Error("Original file required");
    }

    const payload = {
      provider: state.provider,
      document: {
        name: invoice.fileName,
        mimeType: invoice.mimeType,
        dataBase64: await fileToBase64(invoice.file),
      },
      schema: {
        vendorName: "Vendor or supplier name",
        invoiceNumber: "Invoice identifier",
        date: "Invoice date in YYYY-MM-DD format when possible",
        poReference: "Purchase order reference",
        description: "Description of goods or services",
        subtotal: "Subtotal before tax",
        tax: "Tax or VAT amount",
        total: "Final invoice total",
      },
      instructions:
        "Extract the invoice evidence into JSON. Use empty strings for unavailable fields and return only the requested fields.",
    };

    const headers = { "Content-Type": "application/json" };
    if (state.token) headers.Authorization = `Bearer ${state.token}`;

    const response = await fetch(state.endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`Endpoint ${response.status}`);
    }

    const result = await response.json();
    return result.fields || result.extraction || result;
  }

  async function runDemoExtraction(invoice) {
    await sleep(360 + (hashString(invoice.fileName) % 500));
    const seed = hashString(invoice.fileName);
    const vendors = [
      "Aster Procurement",
      "Beacon Metals",
      "Cedar Works",
      "Harbor Logistics",
      "Northstar Office Supply",
      "Prairie Foods",
      "Summit Equipment",
      "Vertex Maintenance",
    ];
    const descriptions = [
      "Office supplies and consumables",
      "Maintenance parts and service kit",
      "Inbound freight service",
      "Packaging material and labels",
      "Electrical components",
      "Safety equipment",
      "Consulting services",
      "Warehouse fixtures",
    ];

    const subtotal = roundMoney(240 + (seed % 760000) / 100);
    const taxRate = [0, 0.05, 0.1, 0.14][seed % 4];
    const tax = roundMoney(subtotal * taxRate);
    const invoiceMatch = invoice.fileName.match(/(?:inv|invoice)[-_ ]?([a-z0-9-]+)/i);

    return {
      vendorName: vendorFromFileName(invoice.fileName) || vendors[seed % vendors.length],
      invoiceNumber: invoiceMatch ? cleanInvoiceNumber(invoiceMatch[1]) : `INV-${10000 + (seed % 89999)}`,
      date: seededDate(seed),
      poReference: `PO-${30000 + (seed % 9500)}`,
      description: descriptions[(seed >> 3) % descriptions.length],
      subtotal: subtotal.toFixed(2),
      tax: tax.toFixed(2),
      total: roundMoney(subtotal + tax).toFixed(2),
    };
  }

  function normalizeExtraction(raw) {
    const source = raw && typeof raw === "object" ? raw : {};
    return FIELD_KEYS.reduce((normalized, key) => {
      const value = pickValue(source, FIELD_ALIASES[key]);
      normalized[key] = key === "date" ? normalizeDate(value) : normalizeScalar(value);
      if (["subtotal", "tax", "total"].includes(key)) {
        normalized[key] = normalizeMoney(value);
      }
      return normalized;
    }, {});
  }

  function pickValue(source, aliases) {
    for (const alias of aliases) {
      if (source[alias] !== undefined && source[alias] !== null) return source[alias];
    }
    return "";
  }

  function normalizeScalar(value) {
    if (Array.isArray(value)) return value.filter(Boolean).join("; ");
    if (value === undefined || value === null) return "";
    return String(value).trim();
  }

  function normalizeMoney(value) {
    const number = parseMoney(value);
    return Number.isFinite(number) ? number.toFixed(2) : normalizeScalar(value);
  }

  function normalizeDate(value) {
    const scalar = normalizeScalar(value);
    if (!scalar) return "";
    const parsed = new Date(scalar);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().slice(0, 10);
    }
    return scalar;
  }

  function markAllVouched() {
    if (!state.invoices.length) {
      toast("Import invoice evidence first.");
      return;
    }
    state.invoices.forEach((invoice) => {
      invoice.vouched = true;
      invoice.statusMessage = "Vouched";
    });
    render();
    toast("All invoices marked vouched.");
  }

  function setFilter(filter) {
    state.filter = filter;
    [els.filterAll, els.filterOpen, els.filterVouched].forEach((button) => button.classList.remove("active"));
    if (filter === "all") els.filterAll.classList.add("active");
    if (filter === "open") els.filterOpen.classList.add("active");
    if (filter === "vouched") els.filterVouched.classList.add("active");
    renderTable();
  }

  function render() {
    renderDocuments();
    renderTable();
    renderStats();
    els.extractAllButton.disabled = state.isBusy || !state.invoices.length;
    els.markAllButton.disabled = state.isBusy || !state.invoices.length;
    els.exportButton.disabled = state.isBusy || !state.invoices.length;
    els.uploadButton.disabled = state.isBusy;
    els.cameraButton.disabled = state.isBusy;
    els.sampleButton.disabled = state.isBusy;
  }

  function renderDocuments() {
    els.documentCount.textContent = `${state.invoices.length} file${state.invoices.length === 1 ? "" : "s"}`;

    if (!state.invoices.length) {
      els.documentList.innerHTML = "";
      return;
    }

    els.documentList.innerHTML = state.invoices
      .map((invoice) => {
        const thumb = invoice.previewUrl
          ? `<img src="${escapeAttr(invoice.previewUrl)}" alt="">`
          : `<span>${escapeHtml(fileBadge(invoice))}</span>`;
        return `
          <article class="document-item">
            <div class="document-thumb">${thumb}</div>
            <div class="document-title">
              <strong title="${escapeAttr(invoice.fileName)}">${escapeHtml(invoice.fileName)}</strong>
              <span>${escapeHtml(formatFileSize(invoice.size))} / ${escapeHtml(invoice.statusMessage)}</span>
            </div>
            <button class="mini-delete" type="button" title="Remove" data-delete-id="${escapeAttr(invoice.id)}">
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path d="m7 7 10 10M17 7 7 17" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2.2" />
              </svg>
            </button>
          </article>
        `;
      })
      .join("");
  }

  function renderTable() {
    const invoices = filteredInvoices();

    if (!invoices.length) {
      els.invoiceTableBody.innerHTML = `
        <tr class="empty-row">
          <td colspan="10">${state.invoices.length ? "No invoices match this filter." : "Import evidence to start vouching."}</td>
        </tr>
      `;
      return;
    }

    els.invoiceTableBody.innerHTML = invoices
      .map((invoice) => {
        const fields = invoice.fields;
        const rowClass = [
          invoice.vouched ? "is-vouched" : "",
          invoice.status === "error" ? "is-error" : "",
        ]
          .filter(Boolean)
          .join(" ");

        return `
          <tr class="${rowClass}" data-id="${escapeAttr(invoice.id)}">
            <td>
              <div class="file-cell">
                <strong title="${escapeAttr(invoice.fileName)}">${escapeHtml(invoice.fileName)}</strong>
                <span>${escapeHtml(PROVIDER_LABELS[state.provider])} / ${escapeHtml(fileBadge(invoice))}</span>
              </div>
            </td>
            ${textCell("vendorName", fields.vendorName)}
            ${textCell("invoiceNumber", fields.invoiceNumber)}
            ${dateCell(fields.date)}
            ${textCell("poReference", fields.poReference)}
            ${textCell("description", fields.description, "description")}
            ${moneyCell("subtotal", fields.subtotal)}
            ${moneyCell("tax", fields.tax)}
            ${moneyCell("total", fields.total)}
            <td class="status-cell">
              <label class="voucher-toggle">
                <input type="checkbox" data-vouched="true" ${invoice.vouched ? "checked" : ""}>
                <span>${invoice.vouched ? "Vouched" : "Open"}</span>
              </label>
              <span class="row-status ${invoice.status === "error" ? "error" : ""}">
                ${escapeHtml(invoice.statusMessage)}
              </span>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  function renderStats() {
    const total = state.invoices.reduce((sum, invoice) => sum + (parseMoney(invoice.fields.total) || 0), 0);
    const vouched = state.invoices.filter((invoice) => invoice.vouched).length;
    els.statInvoices.textContent = state.invoices.length.toString();
    els.statVouched.textContent = vouched.toString();
    els.statOpen.textContent = Math.max(0, state.invoices.length - vouched).toString();
    els.statTotal.textContent = formatCurrency(total);
  }

  function filteredInvoices() {
    if (state.filter === "open") return state.invoices.filter((invoice) => !invoice.vouched);
    if (state.filter === "vouched") return state.invoices.filter((invoice) => invoice.vouched);
    return state.invoices;
  }

  function textCell(field, value, extraClass = "") {
    return `
      <td>
        <input class="cell-input ${extraClass}" data-field="${field}" type="text" value="${escapeAttr(value)}">
      </td>
    `;
  }

  function dateCell(value) {
    return `
      <td>
        <input class="cell-input" data-field="date" type="date" value="${escapeAttr(value)}">
      </td>
    `;
  }

  function moneyCell(field, value) {
    return `
      <td>
        <input class="cell-input money" data-field="${field}" type="text" inputmode="decimal" value="${escapeAttr(value)}">
      </td>
    `;
  }

  function exportWorkbook() {
    if (!state.invoices.length) {
      toast("Import invoice evidence first.");
      return;
    }

    const rows = [
      [
        "File",
        "Vendor Name",
        "Invoice Number",
        "Date",
        "PO Reference",
        "Description of Goods",
        "Subtotal",
        "Tax",
        "Total",
        "Vouched",
        "Imported At",
        "Extraction Status",
      ],
    ];

    state.invoices.forEach((invoice) => {
      rows.push([
        invoice.fileName,
        invoice.fields.vendorName,
        invoice.fields.invoiceNumber,
        invoice.fields.date,
        invoice.fields.poReference,
        invoice.fields.description,
        numberOrBlank(invoice.fields.subtotal),
        numberOrBlank(invoice.fields.tax),
        numberOrBlank(invoice.fields.total),
        invoice.vouched ? "Yes" : "No",
        invoice.importedAt,
        invoice.statusMessage,
      ]);
    });

    const blob = createXlsxBlob(rows);
    const stamp = new Date().toISOString().slice(0, 10);
    downloadBlob(blob, `panchalli-register-${stamp}.xlsx`);
    toast("Excel workbook exported.");
  }

  function createXlsxBlob(rows) {
    const files = {
      "[Content_Types].xml": contentTypesXml(),
      "_rels/.rels": rootRelsXml(),
      "docProps/app.xml": appPropsXml(),
      "docProps/core.xml": corePropsXml(),
      "xl/workbook.xml": workbookXml(),
      "xl/_rels/workbook.xml.rels": workbookRelsXml(),
      "xl/styles.xml": stylesXml(),
      "xl/worksheets/sheet1.xml": worksheetXml(rows),
    };

    return new Blob([zipStore(files)], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
  }

  function worksheetXml(rows) {
    const columns = [24, 26, 18, 14, 16, 42, 14, 14, 14, 12, 24, 28];
    const lastRef = `L${Math.max(rows.length, 1)}`;
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
  <cols>${columns
    .map((width, index) => `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`)
    .join("")}</cols>
  <sheetData>${rows.map((row, index) => rowXml(row, index + 1)).join("")}</sheetData>
  <autoFilter ref="A1:${lastRef}"/>
</worksheet>`;
  }

  function rowXml(row, rowNumber) {
    return `<row r="${rowNumber}">${row
      .map((value, index) => cellXml(value, columnName(index + 1), rowNumber, index + 1))
      .join("")}</row>`;
  }

  function cellXml(value, column, rowNumber, columnNumber) {
    const ref = `${column}${rowNumber}`;
    const style = rowNumber === 1 ? 1 : [7, 8, 9].includes(columnNumber) ? 2 : 0;

    if (value === "" || value === null || value === undefined) {
      return `<c r="${ref}"${style ? ` s="${style}"` : ""}/>`;
    }

    if (typeof value === "number" && Number.isFinite(value)) {
      return `<c r="${ref}"${style ? ` s="${style}"` : ""}><v>${value}</v></c>`;
    }

    return `<c r="${ref}" t="inlineStr"${style ? ` s="${style}"` : ""}><is><t>${escapeXml(
      String(value),
    )}</t></is></c>`;
  }

  function contentTypesXml() {
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`;
  }

  function rootRelsXml() {
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`;
  }

  function workbookXml() {
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Panchalli Register" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`;
  }

  function workbookRelsXml() {
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;
  }

  function stylesXml() {
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00"/></numFmts>
  <fonts count="2">
    <font><sz val="11"/><color rgb="FF1E1F24"/><name val="Aptos"/></font>
    <font><b/><sz val="11"/><color rgb="FF1E1F24"/><name val="Aptos"/></font>
  </fonts>
  <fills count="2">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF4EFE4"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="3">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="1" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
  </cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;
  }

  function corePropsXml() {
    const now = new Date().toISOString();
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:title>Panchalli Register</dc:title>
  <dc:creator>Panchalli</dc:creator>
  <cp:lastModifiedBy>Panchalli</cp:lastModifiedBy>
  <dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created>
  <dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified>
</cp:coreProperties>`;
  }

  function appPropsXml() {
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">
  <Application>Panchalli</Application>
  <DocSecurity>0</DocSecurity>
  <ScaleCrop>false</ScaleCrop>
  <HeadingPairs>
    <vt:vector size="2" baseType="variant"><vt:variant><vt:lpstr>Worksheets</vt:lpstr></vt:variant><vt:variant><vt:i4>1</vt:i4></vt:variant></vt:vector>
  </HeadingPairs>
  <TitlesOfParts><vt:vector size="1" baseType="lpstr"><vt:lpstr>Panchalli Register</vt:lpstr></vt:vector></TitlesOfParts>
</Properties>`;
  }

  function zipStore(files) {
    const encoder = new TextEncoder();
    const chunks = [];
    const records = [];
    let offset = 0;
    const dateTime = dosDateTime(new Date());

    Object.entries(files).forEach(([name, content]) => {
      const nameBytes = encoder.encode(name);
      const data = typeof content === "string" ? encoder.encode(content) : content;
      const crc = crc32(data);
      const localHeader = new Uint8Array(30 + nameBytes.length);
      const view = new DataView(localHeader.buffer);

      view.setUint32(0, 0x04034b50, true);
      view.setUint16(4, 20, true);
      view.setUint16(6, 0, true);
      view.setUint16(8, 0, true);
      view.setUint16(10, dateTime.time, true);
      view.setUint16(12, dateTime.date, true);
      view.setUint32(14, crc, true);
      view.setUint32(18, data.length, true);
      view.setUint32(22, data.length, true);
      view.setUint16(26, nameBytes.length, true);
      view.setUint16(28, 0, true);
      localHeader.set(nameBytes, 30);

      chunks.push(localHeader, data);
      records.push({ nameBytes, crc, size: data.length, offset, dateTime });
      offset += localHeader.length + data.length;
    });

    const centralOffset = offset;
    const centralChunks = records.map((record) => {
      const header = new Uint8Array(46 + record.nameBytes.length);
      const view = new DataView(header.buffer);

      view.setUint32(0, 0x02014b50, true);
      view.setUint16(4, 20, true);
      view.setUint16(6, 20, true);
      view.setUint16(8, 0, true);
      view.setUint16(10, 0, true);
      view.setUint16(12, record.dateTime.time, true);
      view.setUint16(14, record.dateTime.date, true);
      view.setUint32(16, record.crc, true);
      view.setUint32(20, record.size, true);
      view.setUint32(24, record.size, true);
      view.setUint16(28, record.nameBytes.length, true);
      view.setUint16(30, 0, true);
      view.setUint16(32, 0, true);
      view.setUint16(34, 0, true);
      view.setUint16(36, 0, true);
      view.setUint32(38, 0, true);
      view.setUint32(42, record.offset, true);
      header.set(record.nameBytes, 46);
      return header;
    });

    const centralSize = centralChunks.reduce((sum, chunk) => sum + chunk.length, 0);
    const end = new Uint8Array(22);
    const endView = new DataView(end.buffer);
    endView.setUint32(0, 0x06054b50, true);
    endView.setUint16(4, 0, true);
    endView.setUint16(6, 0, true);
    endView.setUint16(8, records.length, true);
    endView.setUint16(10, records.length, true);
    endView.setUint32(12, centralSize, true);
    endView.setUint32(16, centralOffset, true);
    endView.setUint16(20, 0, true);

    return concatUint8([...chunks, ...centralChunks, end]);
  }

  function crc32(data) {
    let crc = 0xffffffff;
    for (let index = 0; index < data.length; index += 1) {
      crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ data[index]) & 0xff];
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n += 1) {
      let c = n;
      for (let k = 0; k < 8; k += 1) {
        c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      }
      table[n] = c >>> 0;
    }
    return table;
  })();

  function concatUint8(chunks) {
    const totalLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
    const output = new Uint8Array(totalLength);
    let offset = 0;
    chunks.forEach((chunk) => {
      output.set(chunk, offset);
      offset += chunk.length;
    });
    return output;
  }

  function dosDateTime(date) {
    const year = Math.max(1980, date.getFullYear());
    return {
      time: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2),
      date: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
    };
  }

  function columnName(number) {
    let name = "";
    let value = number;
    while (value > 0) {
      const mod = (value - 1) % 26;
      name = String.fromCharCode(65 + mod) + name;
      value = Math.floor((value - mod) / 26);
    }
    return name;
  }

  function downloadBlob(blob, fileName) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || "");
        resolve(result.includes(",") ? result.split(",").pop() : result);
      };
      reader.onerror = () => reject(new Error("File read failed"));
      reader.readAsDataURL(file);
    });
  }

  function setBusy(isBusy) {
    state.isBusy = isBusy;
    els.extractAllButton.disabled = isBusy || !state.invoices.length;
    els.markAllButton.disabled = isBusy || !state.invoices.length;
    els.exportButton.disabled = isBusy || !state.invoices.length;
    els.uploadButton.disabled = isBusy;
    els.cameraButton.disabled = isBusy;
    els.sampleButton.disabled = isBusy;
  }

  function setRunStatus(message) {
    els.runStatus.textContent = message;
  }

  function findInvoice(id) {
    return state.invoices.find((invoice) => invoice.id === id);
  }

  function isAcceptedEvidence(file) {
    const type = file.type || inferMimeType(file.name);
    return type === "application/pdf" || type.startsWith("image/");
  }

  function inferMimeType(name) {
    const lower = String(name || "").toLowerCase();
    if (lower.endsWith(".pdf")) return "application/pdf";
    if (lower.endsWith(".png")) return "image/png";
    if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
    if (lower.endsWith(".heic") || lower.endsWith(".heif")) return "image/heic";
    return "application/octet-stream";
  }

  function fileBadge(invoice) {
    if (invoice.mimeType === "application/pdf") return "PDF";
    if (invoice.mimeType.startsWith("image/")) return "IMG";
    return "FILE";
  }

  function formatFileSize(bytes) {
    if (!bytes) return "sample";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function parseMoney(value) {
    if (typeof value === "number") return value;
    const cleaned = String(value || "").replace(/[^0-9.-]/g, "");
    if (!cleaned || cleaned === "." || cleaned === "-" || cleaned === "-.") return NaN;
    return Number(cleaned);
  }

  function numberOrBlank(value) {
    const number = parseMoney(value);
    return Number.isFinite(number) ? number : "";
  }

  function formatCurrency(value) {
    return new Intl.NumberFormat("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value || 0);
  }

  function createId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return `invoice-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  function hashString(value) {
    let hash = 2166136261;
    for (let index = 0; index < value.length; index += 1) {
      hash ^= value.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }

  function vendorFromFileName(name) {
    const base = name.replace(/\.[^.]+$/, "").replace(/(?:inv|invoice|po)[-_ ]?[a-z0-9-]*/gi, "");
    const words = base
      .split(/[-_\s]+/)
      .filter((word) => word.length > 2 && !/^\d+$/.test(word))
      .slice(0, 3);
    if (!words.length) return "";
    return words.map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()).join(" ");
  }

  function cleanInvoiceNumber(value) {
    return value.replace(/[^a-z0-9-]/gi, "").toUpperCase().slice(0, 18);
  }

  function seededDate(seed) {
    const month = (seed % 12) + 1;
    const day = ((seed >> 5) % 25) + 1;
    return `2026-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  function roundMoney(value) {
    return Math.round(value * 100) / 100;
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function toast(message) {
    const node = document.createElement("div");
    node.className = "toast";
    node.textContent = message;
    els.toastRegion.appendChild(node);
    setTimeout(() => {
      node.style.opacity = "0";
      node.style.transform = "translateY(6px)";
    }, 2600);
    setTimeout(() => node.remove(), 3200);
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function escapeAttr(value) {
    return escapeHtml(value);
  }

  function escapeXml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  init();
})();
