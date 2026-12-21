export interface XeroLineItem {
  Description: string;
  Quantity: number;
  UnitAmount: number;
  AccountCode: string;
  TaxType: string;
}

export interface XeroInvoicePayload {
  Type: 'ACCREC';
  InvoiceNumber: string;
  Contact: {
    Name: string;
    EmailAddress: string;
  };
  Date: string;
  DueDate: string;
  Status: 'AUTHORISED';
  LineAmountTypes: 'Exclusive';
  CurrencyCode: string;
  LineItems: XeroLineItem[];
}

export function buildXeroInvoicePayload(params: {
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  currency: string;
  items: Array<{
    productName: string;
    widthMm: number;
    heightMm: number;
    materialName: string;
    quantity: number;
    unitPriceNet: number;
  }>;
}): XeroInvoicePayload {
  const today = new Date().toISOString().slice(0, 10);
  return {
    Type: 'ACCREC',
    InvoiceNumber: params.orderNumber,
    Contact: {
      Name: params.customerName,
      EmailAddress: params.customerEmail,
    },
    Date: today,
    DueDate: today,
    Status: 'AUTHORISED',
    LineAmountTypes: 'Exclusive',
    CurrencyCode: params.currency || 'GBP',
    LineItems: params.items.map((item) => ({
      Description: `${item.productName} (${item.widthMm}x${item.heightMm}mm, ${item.materialName})`,
      Quantity: item.quantity,
      UnitAmount: Number(item.unitPriceNet.toFixed(4)),
      AccountCode: '200',
      TaxType: 'OUTPUT2',
    })),
  };
}

