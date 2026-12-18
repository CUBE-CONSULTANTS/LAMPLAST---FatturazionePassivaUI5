sap.ui.define([
  "./formatter"
], function (formatter) {
  "use strict";
  const propertyToRemoveBody = ["Company", "Supplier", "PurchOrd", "DdtNumber", "DdtDate"]

  return {
    getInvoiceData: function (headerInfo = {}, supplierInfo = {}, rows = [], from_xml = true) {
      const body = this.bodyStruct(headerInfo, rows)
      const payload = this.headerStruct(headerInfo, supplierInfo, from_xml, body)
      console.info(payload)
      return payload
    },
    headerStruct: function (headerInfo, supplierInfo, from_xml, body) {
      return (({ __metadata, SelectedSupplierCode, ...rest }) => ({
        ...rest,
        SupplierCode: headerInfo?.SupplierCode || supplierInfo?.SupplierCode,
        SupplierName: !!headerInfo?.SupplierCode ? headerInfo?.SupplierName : supplierInfo.SupplierName,
        from_xml,
        to_children: body || []
      }))(headerInfo);
    },
    bodyStruct: function (headerInfo, rows) {

      return rows.map(({ __metadata, Parameters, ...x }) => {
        return {
          Id: headerInfo.Id,
          ...Object.fromEntries(
            Object.entries(x).filter(([key]) => !propertyToRemoveBody.includes(key))
          )
        }
      })
    },
    _insertRegistrationDataIntoStructure: function (headerInfo, rows, datiRegistrazione) {
      const { DocumentType, PostingDate, TaxCode } = datiRegistrazione
      //DocumentType 
      headerInfo['DocumentType'] = DocumentType
      //add postingDate
      headerInfo['PostingDate'] = formatter._toEdmDate(PostingDate)
      //add taxcode per tutte le righe
      rows.forEach(element => {
        element['TaxCode'] = TaxCode
      })
      return { headerInfo, rows }

    }
  };
});
