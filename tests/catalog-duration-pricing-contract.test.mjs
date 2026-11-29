import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = (p) => readFile(new URL(p, root), 'utf8');

test('duration pricing variants are tenant-scoped, independently priced catalogue records', async () => {
  const sql = await read('supabase/migrations/20261129160000_product_service_duration_pricing_variants.sql');
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.product_service_price_variants/);
  assert.match(sql, /duration_value integer NOT NULL CHECK \(duration_value > 0\)/);
  assert.match(sql, /sales_price numeric\(14,2\) NOT NULL CHECK \(sales_price >= 0\)/);
  assert.match(sql, /guard_product_service_price_variant_tenant/);
  assert.match(sql, /ps\.business_id = NEW\.business_id/);
  assert.match(sql, /inventory\.manage/);
  assert.match(sql, /sales\.create/);

  const catalogue = await read('app/next-workspace/items/page.tsx');
  assert.match(catalogue, /Duration \/ pricing variants/);
  assert.match(catalogue, /complete selling price/i);
  assert.match(catalogue, /product_service_price_variants/);
  assert.match(catalogue, /Deactivate/);
});

test('quotation duration selection changes the complete unit price, never quantity', async () => {
  const quote = await read('app/next-workspace/quotation/QuotationEditorCore.tsx');
  assert.match(quote, /Duration \/ pricing option/);
  assert.match(quote, /unit_price:variant\?Number\(variant\.sales_price\)/);
  assert.match(quote, /variant_label:variant\?\.label\|\|''/);
  assert.match(quote, /Plan duration:/);
  assert.match(quote, /Select a duration \/ pricing option for every item that has variants/);
  assert.match(quote, /const base=Number\(l\.quantity\|\|0\)\*Number\(l\.unit_price\|\|0\)/);
  assert.match(quote, /convert_quotation_to_invoice/);
});

test('invoice and Cash Bill duration selection preserves quantity and carries the price snapshot', async () => {
  const invoice = await read('app/next-workspace/invoices/InvoiceEditorCore.tsx');
  assert.match(invoice, /Duration \/ pricing option/);
  assert.match(invoice, /unit_price:variant\?Number\(variant\.sales_price\)/);
  assert.match(invoice, /Plan duration:/);
  assert.match(invoice, /Select a duration \/ pricing option for every item that has variants/);
  assert.match(invoice, /create_cash_bill/);
  assert.match(invoice, /update_cash_bill_any_state/);
  assert.match(invoice, /const base=Number\(line\.quantity\|\|0\)\*Number\(line\.unit_price\|\|0\)/);

  const conversion = await read('supabase/migrations/20260819150001_module_4_quotation_invoice_conversion.sql');
  assert.match(conversion, /'description',qi\.description/);
  assert.match(conversion, /'quantity',qi\.quantity/);
  assert.match(conversion, /'unit_price',qi\.unit_price/);
});

test('receipt renderer retains the invoice line description containing the selected duration', async () => {
  const receipt = await read('lib/server/receipt-pdf.ts');\n  const posPage = await read('app/next-workspace/cash-bill/page.tsx');\n  assert.match(posPage, /l\.variant_label\?' - '\+l\.variant_label/);
  assert.match(receipt, /item\.description/);
  assert.match(receipt, /const detail = plain\(item\.description \|\| ''\)/);
  assert.match(receipt, /const itemAmount = money\(Number\(item\.line_total \|\| 0\), currency\)/);
});
