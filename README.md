# Panchalli

A static browser prototype for audit invoice vouching.

## Run

Open `index.html` in a browser.

## What Works Now

- Import invoice PDFs and images.
- Capture images through the device camera where supported.
- Run demo extraction into the audit fields.
- Edit extracted values in the table.
- Mark invoices as vouched.
- Export a valid `.xlsx` vouching register.

## AI Extraction Endpoint

For real Gemini, ChatGPT, or Copilot-style extraction, set the endpoint field to a backend proxy you control. The app sends:

```json
{
  "provider": "chatgpt",
  "document": {
    "name": "invoice.pdf",
    "mimeType": "application/pdf",
    "dataBase64": "..."
  },
  "schema": {
    "vendorName": "Vendor or supplier name",
    "invoiceNumber": "Invoice identifier",
    "date": "Invoice date in YYYY-MM-DD format when possible",
    "poReference": "Purchase order reference",
    "description": "Description of goods or services",
    "subtotal": "Subtotal before tax",
    "tax": "Tax or VAT amount",
    "total": "Final invoice total"
  },
  "instructions": "Extract the invoice evidence into JSON. Use empty strings for unavailable fields and return only the requested fields."
}
```

Return either the fields directly or inside a `fields` object.
