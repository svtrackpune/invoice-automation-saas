import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = (p) => readFile(new URL(p, root), 'utf8');

test('duration pricing variants are tenant-scoped, independently priced catalogue records', async () => {
  const sql = await read('supabase/migrations/20261129103550_product_service_duration_pricing_variants.sql');
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.product_service_price_variants/);
  assert.match(sql, /duration_value integer NOT NULL CHECK \(duration_value > 0\)/);
  assert.match(sql, /sales_price numeric\(14,2\) NOT NULL CHECK \(sales_price >= 0\)/);
  assert.match(sql, /product_service_price_variants_product_tenant_fk/);
  assert.match(sql, /FOREIGN KEY \(business_id, product_service_id\)/);
  assert.match(sql, /lower\(label\)/);
  assert.match(sql, /public\.set_updated_at\(\)/);
  assert.match(sql, /inventory\.manage/);
  assert.match(sql, /sales\.create/);
  assert.match(sql, /REVOKE ALL ON TABLE public\.product_service_price_variants FROM anon, public, authenticated/);
  assert.match(sql, /GRANT SELECT, INSERT, UPDATE ON TABLE public\.product_service_price_variants TO authenticated/);

  const catalogue = await read('app/next-workspace/items/page.tsx');
  assert.match(catalogue, /Duration \/ pricing variants/);
  assert.match(catalogue, /complete selling price/i);
  assert.match(catalogue, /product_service_price_variants/);
  assert.match(catalogue, /Deactivate/);
  const exportSource = await read('lib/business-data-export.ts');
  assert.match(exportSource, /\"product_service_price_variants\"/);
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
  const quoteSelector = quote.slice(quote.indexOf('const selectVariant'), quote.indexOf('const totals'));
  assert.doesNotMatch(quoteSelector, /quantity\s*:/);
});

test('invoice duration selection changes price without changing quantity', async () => {
  const invoice = await read('app/next-workspace/invoices/InvoiceEditorCore.tsx');
  assert.match(invoice, /Duration \/ pricing option/);
  assert.match(invoice, /unit_price:variant\?Number\(variant\.sales_price\)/);
  assert.match(invoice, /Plan duration:/);
  assert.match(invoice, /Select a duration \/ pricing option for every item that has variants/);
  assert.match(invoice, /const base=Number\(line\.quantity\|\|0\)\*Number\(line\.unit_price\|\|0\)/);
  const invoiceSelector = invoice.slice(invoice.indexOf('const selectVariant'), invoice.indexOf('const onItemCreated'));
  assert.doesNotMatch(invoiceSelector, /quantity\s*:/);
});

test('Cash Bill POS stores the duration price and prints the selected option', async () => {
  const cashBill = await read('app/next-workspace/cash-bill/page.tsx');
  const pos = await read('app/next-workspace/cash-bill/CashBillControlled.tsx');
  assert.match(cashBill, /product_service_price_variants/);
  assert.match(cashBill, /create_cash_bill/);
  assert.match(cashBill, /Plan duration:/);
  assert.match(cashBill, /variant_label/);
  const posVariantHandler = cashBill.slice(cashBill.indexOf("if(k==='variant_label')"), cashBill.indexOf("if(k==='product_service_id')", cashBill.indexOf("if(k==='variant_label')")));
  assert.doesNotMatch(posVariantHandler, /quantity\s*:/);
  assert.match(cashBill, /l\.variant_label\?' - '\+l\.variant_label/);
  assert.match(pos, /Duration \/ pricing option/);
  assert.match(pos, /priceVariants/);
});

test('quotation conversion and receipt rendering preserve the selected duration and saved line amount', async () => {
  const conversion = await read('supabase/migrations/20260819150001_module_4_quotation_invoice_conversion.sql');
  assert.match(conversion, /'description',qi\.description/);
  assert.match(conversion, /'quantity',qi\.quantity/);
  assert.match(conversion, /'unit_price',qi\.unit_price/);

  const receipt = await read('lib/server/receipt-pdf.ts');
  assert.match(receipt, /item\.description/);
  assert.match(receipt, /const detail = plain\(item\.description \|\| ''\)/);
  assert.match(receipt, /const itemAmount = money\(Number\(item\.line_total \|\| 0\), currency\)/);
});
